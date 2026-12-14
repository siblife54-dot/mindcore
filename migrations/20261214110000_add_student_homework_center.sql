begin;

create function public.student_homework_center(
  p_action text,
  p_product_user_id uuid,
  p_course_id text,
  p_submission_id uuid default null,
  p_seen_review_version bigint default null,
  p_limit integer default 20,
  p_cursor jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_enabled boolean;
  v_result jsonb;
begin
  if p_action is null or p_action not in ('summary', 'list', 'detail', 'mark_read')
    or (p_action = 'list' and (p_limit is null or p_limit not between 1 and 50))
    or (p_action in ('detail', 'mark_read') and p_submission_id is null) then
    raise exception using errcode = 'P0001', message = 'invalid_request';
  end if;

  if not exists (
    select from public.product_users as student
     where student.id = p_product_user_id and student.course_id = p_course_id
  ) then
    raise exception using errcode = 'P0001', message = 'course_access_denied';
  end if;

  select exists (
    select from public.lessons as lesson
    join public.lesson_homeworks as homework on homework.lesson_id = lesson.id
    where lesson.course_id = p_course_id and homework.is_enabled is true
  ) into v_enabled;

  if not v_enabled then
    case p_action
      when 'summary' then return jsonb_build_object('homework_enabled', false, 'unread_count', 0);
      when 'list' then return jsonb_build_object(
        'homework_enabled', false, 'submissions', jsonb_build_array(), 'next_cursor', null,
        'counts', jsonb_build_object('total', 0, 'pending_review', 0, 'accepted', 0, 'revision_requested', 0, 'unread', 0)
      );
      else raise exception using errcode = 'P0001', message = 'submission_not_found';
    end case;
  end if;

  if p_action = 'mark_read' then
    select jsonb_build_object(
      'submission_id', state.submission_id,
      'review_version', state.review_version::text,
      'seen_review_version', state.seen_review_version::text,
      'has_unread', state.review_version > state.seen_review_version
    ) into v_result
    from public.mark_homework_review_seen(p_submission_id, p_product_user_id, p_course_id, p_seen_review_version) as state;
    return v_result;
  end if;

  if p_action = 'detail' then
    -- One statement gives the history and its review version the same MVCC snapshot.
    select jsonb_build_object(
      'submission_id', submission.id,
      'status', submission.status,
      'lesson', jsonb_build_object('id', lesson.id, 'slug', lesson.lesson_id, 'title', lesson.title),
      'homework', jsonb_build_object('id', homework.id, 'title', homework.title, 'is_enabled', homework.is_enabled),
      'can_resubmit', homework.is_enabled is true and submission.status = 'revision_requested',
      'review_version', coalesce(state.review_version, 0)::text,
      'seen_review_version', coalesce(state.seen_review_version, 0)::text,
      'has_unread', coalesce(state.review_version > state.seen_review_version, false),
      'attempts', coalesce(history.attempts, '[]'::jsonb)
    ) into v_result
    from public.homework_submissions as submission
    join public.lesson_homeworks as homework on homework.id = submission.homework_id
    join public.lessons as lesson on lesson.id = homework.lesson_id
    join public.product_users as student on student.id = submission.product_user_id and student.course_id = lesson.course_id
    left join mindcore_private.homework_review_state as state on state.submission_id = submission.id
    cross join lateral (
      select jsonb_agg(jsonb_build_object(
        'id', attempt.id,
        'attempt_number', attempt.attempt_number,
        'status', attempt.status,
        'student_text', attempt.student_text,
        'submitted_at', attempt.submitted_at,
        'reviewed_at', attempt.reviewed_at,
        'review_comment', attempt.review_comment,
        'attachments', coalesce(files.attachments, '[]'::jsonb)
      ) order by attempt.attempt_number) as attempts
      from public.homework_attempts as attempt
      cross join lateral (
        select jsonb_agg(jsonb_build_object(
          'id', attachment.id,
          'attachment_type', attachment.attachment_type,
          'original_name', attachment.original_name,
          'mime_type', attachment.mime_type,
          'size_bytes', attachment.size_bytes
        ) order by attachment.created_at, attachment.id) as attachments
        from public.homework_attachments as attachment
        where attachment.attempt_id = attempt.id
      ) as files
      where attempt.submission_id = submission.id
    ) as history
    where submission.id = p_submission_id
      and submission.product_user_id = p_product_user_id
      and lesson.course_id = p_course_id;

    if not found then
      raise exception using errcode = 'P0001', message = 'submission_not_found';
    end if;
    return v_result;
  end if;

  if p_action = 'summary' then
    select jsonb_build_object('homework_enabled', true, 'unread_count', count(*)) into v_result
    from public.homework_submissions as submission
    join public.lesson_homeworks as homework on homework.id = submission.homework_id
    join public.lessons as lesson on lesson.id = homework.lesson_id
    join public.product_users as student on student.id = submission.product_user_id and student.course_id = lesson.course_id
    join mindcore_private.homework_review_state as state on state.submission_id = submission.id
    where submission.product_user_id = p_product_user_id and lesson.course_id = p_course_id
      and state.review_version > state.seen_review_version;
    return v_result;
  end if;

  with scoped as materialized (
    select submission.id as submission_id, submission.status, submission.created_at, submission.updated_at,
           homework.id as homework_id, homework.title as homework_title, homework.is_enabled,
           lesson.id as lesson_id, lesson.lesson_id as lesson_slug, lesson.title as lesson_title,
           state.review_updated_at, coalesce(state.review_version > state.seen_review_version, false) as has_unread
    from public.homework_submissions as submission
    join public.lesson_homeworks as homework on homework.id = submission.homework_id
    join public.lessons as lesson on lesson.id = homework.lesson_id
    join public.product_users as student on student.id = submission.product_user_id and student.course_id = lesson.course_id
    left join mindcore_private.homework_review_state as state on state.submission_id = submission.id
    where submission.product_user_id = p_product_user_id and lesson.course_id = p_course_id
  ), counts as (
    select jsonb_build_object(
      'total', count(*), 'pending_review', count(*) filter (where status = 'pending_review'),
      'accepted', count(*) filter (where status = 'accepted'),
      'revision_requested', count(*) filter (where status = 'revision_requested'),
      'unread', count(*) filter (where has_unread)
    ) as value from scoped
  ), cards as (
    select s.submission_id, s.homework_id, s.homework_title, s.lesson_id, s.lesson_slug, s.lesson_title, s.status,
           latest.attempt_number as latest_attempt_number, latest.submitted_at,
           reviewed.reviewed_at,
           greatest(s.updated_at, s.created_at, latest.submitted_at, reviewed.reviewed_at, s.review_updated_at) as last_activity_at,
           coalesce(btrim(reviewed.review_comment) <> '', false) as has_expert_comment, s.has_unread,
           s.is_enabled is true and s.status = 'revision_requested' as can_resubmit,
           s.is_enabled is not true as homework_disabled
    from scoped as s
    left join lateral (
      select attempt.attempt_number, attempt.submitted_at
      from public.homework_attempts as attempt where attempt.submission_id = s.submission_id
      order by attempt.attempt_number desc limit 1
    ) as latest on true
    left join lateral (
      select attempt.reviewed_at, attempt.review_comment
      from public.homework_attempts as attempt
      where attempt.submission_id = s.submission_id and attempt.reviewed_at is not null
      order by attempt.attempt_number desc limit 1
    ) as reviewed on true
  ), candidates as materialized (
    select card.* from cards as card
    where p_cursor is null or (card.has_unread, card.last_activity_at, card.submission_id) <
      ((p_cursor->>'has_unread')::boolean, (p_cursor->>'last_activity_at')::timestamptz, (p_cursor->>'submission_id')::uuid)
    order by card.has_unread desc, card.last_activity_at desc, card.submission_id desc
    limit p_limit + 1
  ), page as (
    select candidate.* from candidates as candidate
    order by candidate.has_unread desc, candidate.last_activity_at desc, candidate.submission_id desc
    limit p_limit
  )
  select jsonb_build_object(
    'homework_enabled', true,
    'counts', counts.value,
    'submissions', coalesce((
      select jsonb_agg(to_jsonb(page) order by page.has_unread desc, page.last_activity_at desc, page.submission_id desc) from page
    ), '[]'::jsonb),
    'next_cursor', case when (select count(*) from candidates) > p_limit then (
      select jsonb_build_object('has_unread', page.has_unread, 'last_activity_at', page.last_activity_at, 'submission_id', page.submission_id)
      from page order by page.has_unread, page.last_activity_at, page.submission_id limit 1
    ) end
  ) into v_result from counts;

  return v_result;
end;
$function$;

revoke all on function public.student_homework_center(text, uuid, text, uuid, bigint, integer, jsonb)
  from public, anon, authenticated;
grant execute on function public.student_homework_center(text, uuid, text, uuid, bigint, integer, jsonb)
  to service_role;

commit;
