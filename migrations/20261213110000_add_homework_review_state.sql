begin;

create table mindcore_private.homework_review_state (
  submission_id uuid primary key references public.homework_submissions(id) on delete cascade,
  review_version bigint not null default 0,
  seen_review_version bigint not null default 0,
  review_updated_at timestamptz,
  seen_at timestamptz,
  constraint homework_review_state_versions_check
    check (review_version >= 0 and seen_review_version between 0 and review_version)
);

alter table mindcore_private.homework_review_state enable row level security;
revoke all on table mindcore_private.homework_review_state
  from public, anon, authenticated, service_role;

-- CREATE OR REPLACE retains the review function's existing owner and grants.
create or replace function public.review_homework_submission(
  p_submission_id uuid,
  p_action text,
  p_review_comment text,
  p_account_id bigint
)
returns table (
  submission_id uuid,
  attempt_id uuid,
  status text,
  reviewed_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_submission public.homework_submissions%rowtype;
  v_attempt public.homework_attempts%rowtype;
  v_review_comment text;
  v_new_status text;
  v_reviewed_at timestamptz := pg_catalog.now();
  v_course_id text;
begin
  if p_action is null or p_action not in ('accept', 'request_revision') then
    raise exception using errcode = 'P0001', message = 'invalid_review_action';
  end if;

  v_review_comment := nullif(pg_catalog.btrim(p_review_comment), '');
  if p_action = 'request_revision' and v_review_comment is null then
    raise exception using errcode = 'P0001', message = 'review_comment_required';
  end if;

  select submission.*
    into v_submission
    from public.homework_submissions as submission
   where submission.id = p_submission_id
   for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'submission_not_found';
  end if;

  select lesson.course_id
    into v_course_id
    from public.lesson_homeworks as homework
    join public.lessons as lesson on lesson.id = homework.lesson_id
   where homework.id = v_submission.homework_id;
  if not found or v_course_id is null then
    raise exception using errcode = 'P0001', message = 'homework_invariant_error';
  end if;

  if p_account_id is null or not exists (
    select 1
      from public.courses as course
     where course.course_id = v_course_id
       and course.account_id = p_account_id
  ) then
    raise exception using errcode = 'P0001', message = 'course_forbidden';
  end if;

  if v_submission.status <> 'pending_review' then
    raise exception using errcode = 'P0001', message = 'submission_not_pending';
  end if;

  select attempt.*
    into v_attempt
    from public.homework_attempts as attempt
   where attempt.submission_id = v_submission.id
   order by attempt.attempt_number desc
   limit 1
   for update;
  if not found or v_attempt.status <> 'pending_review' then
    raise exception using errcode = 'P0001', message = 'homework_invariant_error';
  end if;

  v_new_status := case p_action
    when 'accept' then 'accepted'
    else 'revision_requested'
  end;

  update public.homework_attempts as attempt
     set status = v_new_status,
         review_comment = v_review_comment,
         reviewed_at = v_reviewed_at
   where attempt.id = v_attempt.id;

  update public.homework_submissions as submission
     set status = v_new_status
   where submission.id = v_submission.id;

  insert into mindcore_private.homework_review_state as review_state (
    submission_id, review_version, review_updated_at
  ) values (v_submission.id, 1, v_reviewed_at)
  on conflict on constraint homework_review_state_pkey do update
     set review_version = review_state.review_version + 1,
         review_updated_at = excluded.review_updated_at;

  return query select
    v_submission.id,
    v_attempt.id,
    v_new_status,
    v_reviewed_at;
end;
$function$;

create function public.mark_homework_review_seen(
  p_submission_id uuid,
  p_product_user_id uuid,
  p_course_id text,
  p_seen_review_version bigint
)
returns table (
  submission_id uuid,
  review_version bigint,
  seen_review_version bigint
)
language plpgsql
security definer
set search_path = pg_catalog
as $function$
declare
  v_review_version bigint;
  v_seen_review_version bigint;
begin
  if p_seen_review_version is null or p_seen_review_version < 0 then
    raise exception using errcode = 'P0001', message = 'invalid_review_version';
  end if;

  -- Use the same submission lock as review, even before a state row exists.
  perform 1
    from public.homework_submissions as submission
    join public.lesson_homeworks as homework on homework.id = submission.homework_id
    join public.lessons as lesson on lesson.id = homework.lesson_id
    join public.product_users as student on student.id = submission.product_user_id
   where submission.id = p_submission_id
     and student.id = p_product_user_id
     and student.course_id = p_course_id
     and lesson.course_id = p_course_id
   for update of submission;

  if not found then
    raise exception using errcode = 'P0001', message = 'submission_not_found';
  end if;

  select review_state.review_version, review_state.seen_review_version
    into v_review_version, v_seen_review_version
    from mindcore_private.homework_review_state as review_state
   where review_state.submission_id = p_submission_id;

  -- Legacy submissions read as 0/0 without creating a row.
  v_review_version := coalesce(v_review_version, 0);
  v_seen_review_version := coalesce(v_seen_review_version, 0);

  if p_seen_review_version > v_review_version then
    raise exception using errcode = 'P0001', message = 'invalid_review_version';
  end if;

  if p_seen_review_version > v_seen_review_version then
    update mindcore_private.homework_review_state as review_state
       set seen_review_version = greatest(review_state.seen_review_version, p_seen_review_version),
           seen_at = pg_catalog.clock_timestamp()
     where review_state.submission_id = p_submission_id
     returning review_state.seen_review_version into v_seen_review_version;
  end if;

  return query select p_submission_id, v_review_version, v_seen_review_version;
end;
$function$;

revoke all on function public.mark_homework_review_seen(uuid, uuid, text, bigint)
  from public, anon, authenticated;
grant execute on function public.mark_homework_review_seen(uuid, uuid, text, bigint)
  to service_role;

commit;
