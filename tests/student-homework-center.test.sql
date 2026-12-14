-- Run on a disposable PostgreSQL cluster with the same database name as the stage 2 test.
\ir homework-review-state.test.sql

-- Add the columns used by the center to the stage 2 fixture.
alter table lessons add column lesson_id text, add column title text;
alter table lesson_homeworks add column title text;
alter table homework_submissions
  add column created_at timestamptz not null default now(),
  add column updated_at timestamptz not null default now();
alter table homework_attempts add column submitted_at timestamptz not null default now();
alter table homework_attachments
  add column id uuid not null default gen_random_uuid(),
  add column created_at timestamptz not null default now();
update lessons set lesson_id = 'lesson-' || id, title = 'Lesson ' || id;
update lesson_homeworks set title = 'Homework ' || lesson_id;
insert into product_users values ('10000000-0000-4000-8000-000000000003', 'course_b');
\set course_b_student '10000000-0000-4000-8000-000000000003'
\set b_homework '20000000-0000-4000-8000-000000000004'
insert into lesson_homeworks(id, lesson_id, title, is_enabled) values (:'b_homework', 4, 'Course B', false);

\ir ../migrations/20261214110000_add_student_homework_center.sql

set role service_role;
select student_homework_center('summary', :'course_b_student', 'course_b') as disabled_summary \gset
select student_homework_center('summary', :'other_student', 'course_a') as empty_summary \gset
reset role;
select pg_temp.assert_true(:'disabled_summary'::jsonb = '{"homework_enabled":false,"unread_count":0}', 'disabled course');
select pg_temp.assert_true(:'empty_summary'::jsonb = '{"homework_enabled":true,"unread_count":0}', 'enabled course with no submissions');
update lesson_homeworks set is_enabled = true where id = :'b_homework';

update lesson_homeworks set allowed_response_types = array['text', 'video'] where id = :'revision_homework';
select submission_id as work_id from submit_homework_attempt_with_attachments(
  :'revision_homework', :'student', 'First with archive file',
  '[{"storage_path":"private/previous.mp4","original_name":"previous.mp4","attachment_type":"video","mime_type":"video/mp4","size_bytes":1024}]'
) \gset
select * from review_homework_submission(:'work_id', 'request_revision', 'More detail', 42);
select submission_id as other_id from submit_homework_attempt(:'legacy_homework', :'other_student', 'Other student') \gset
select pg_temp.assert_true((student_homework_center('detail', :'student', 'course_a', :'work_id') ->> 'can_resubmit')::boolean,
  'enabled revision allows resubmission');
update lesson_homeworks set is_enabled = false where id = :'revision_homework';
select pg_temp.assert_true(not (student_homework_center('detail', :'student', 'course_a', :'work_id') ->> 'can_resubmit')::boolean,
  'disabled historic homework is read-only');

-- Deliberately tie the two unread cards on activity time, to exercise the UUID tiebreaker.
update homework_submissions set created_at = '2026-01-01', updated_at = '2026-01-01'
where id in (:'accept_id', :'work_id');
update homework_attempts set submitted_at = '2026-01-01', reviewed_at = '2026-01-01'
where submission_id in (:'accept_id', :'work_id');
update mindcore_private.homework_review_state set review_updated_at = '2026-01-01'
where submission_id in (:'accept_id', :'work_id');

select student_homework_center('list', :'student', 'course_a', p_limit => 1) as first_page \gset
select student_homework_center('list', :'student', 'course_a', p_limit => 1,
  p_cursor => :'first_page'::jsonb -> 'next_cursor') as second_page \gset
select student_homework_center('list', :'student', 'course_a', p_limit => 1,
  p_cursor => :'second_page'::jsonb -> 'next_cursor') as third_page \gset
select pg_temp.assert_true(:'first_page'::jsonb -> 'counts' =
  '{"total":3,"pending_review":0,"accepted":2,"revision_requested":1,"unread":2}', 'counts span every page and exclude other student');
select pg_temp.assert_true(:'second_page'::jsonb -> 'counts' = :'first_page'::jsonb -> 'counts', 'same counts on second page');
select pg_temp.assert_true((:'first_page'::jsonb #>> '{submissions,0,has_unread}')::boolean
  and (:'second_page'::jsonb #>> '{submissions,0,has_unread}')::boolean
  and :'first_page'::jsonb #>> '{submissions,0,submission_id}' > :'second_page'::jsonb #>> '{submissions,0,submission_id}'
  and :'first_page'::jsonb #>> '{submissions,0,last_activity_at}' = :'second_page'::jsonb #>> '{submissions,0,last_activity_at}',
  'unread first and stable cursor across tied dates');
select pg_temp.assert_true(:'third_page'::jsonb #>> '{submissions,0,submission_id}' = :'legacy_id'
  and :'third_page'::jsonb -> 'next_cursor' = 'null'::jsonb, 'legacy read card follows even when newer');
select pg_temp.assert_true((student_homework_center('summary', :'student', 'course_a')->>'unread_count')::int = 2,
  'summary counts unread submissions once each including disabled homework');

select student_homework_center('detail', :'student', 'course_a', :'legacy_id') as legacy_detail \gset
select pg_temp.assert_true(:'legacy_detail'::jsonb @> '{"review_version":"0","seen_review_version":"0","has_unread":false}',
  'legacy work without state');
select pg_temp.expect_error(format('select student_homework_center(%L,%L,%L,%L)',
  'detail', :'student', 'course_a', :'other_id'), 'submission_not_found');
select pg_temp.expect_error(format('select student_homework_center(%L,%L,%L,%L)',
  'detail', :'student', 'course_b', :'work_id'), 'course_access_denied');
select pg_temp.expect_error(format('select student_homework_center(%L,%L,%L,%L)',
  'detail', :'course_b_student', 'course_b', :'work_id'), 'submission_not_found');
select pg_temp.expect_error(format('select student_homework_center(%L,%L,%L,%L,1)',
  'mark_read', :'other_student', 'course_a', :'work_id'), 'submission_not_found');
select pg_temp.assert_true(not has_function_privilege('anon',
  'public.student_homework_center(text,uuid,text,uuid,bigint,integer,jsonb)', 'EXECUTE')
  and not has_function_privilege('authenticated',
  'public.student_homework_center(text,uuid,text,uuid,bigint,integer,jsonb)', 'EXECUTE'), 'client RPC access denied');

update lesson_homeworks set is_enabled = true where id = :'revision_homework';
select * from submit_homework_attempt(:'revision_homework', :'student', 'Second response');
select pg_temp.assert_true((student_homework_center('list', :'student', 'course_a') #>> '{counts,pending_review}')::int = 1,
  'resubmission counts as pending');
select pg_temp.assert_true(exists (
  select from jsonb_array_elements(student_homework_center('list', :'student', 'course_a')->'submissions') as card
  where card->>'submission_id' = :'work_id' and card->>'latest_attempt_number' = '2'
    and card->>'reviewed_at' is not null and (card->>'has_expert_comment')::boolean and not card ? 'attempts'
), 'list retains last review metadata and omits history');

select dblink_connect('reviewer', 'dbname=' || current_database());
select dblink_exec('reviewer', 'begin');
select * from dblink('reviewer', format('select status from review_homework_submission(%L,%L,%L,42)',
  :'work_id', 'accept', 'Accepted comment')) as remote(status text);
select student_homework_center('detail', :'student', 'course_a', :'work_id') as before_commit \gset
select pg_temp.assert_true(:'before_commit'::jsonb @> '{"review_version":"1","status":"pending_review","has_unread":true}'
  and :'before_commit'::jsonb #>> '{attempts,1,review_comment}' is null, 'detail sees history and version before concurrent commit');
select dblink_exec('reviewer', 'commit');
select dblink_disconnect('reviewer');
select student_homework_center('detail', :'student', 'course_a', :'work_id') as after_commit \gset
select pg_temp.assert_true(:'after_commit'::jsonb @> '{"review_version":"2","seen_review_version":"0","status":"accepted","has_unread":true}'
  and :'after_commit'::jsonb #>> '{attempts,0,review_comment}' = 'More detail'
  and :'after_commit'::jsonb #>> '{attempts,1,review_comment}' = 'Accepted comment'
  and :'after_commit'::jsonb #>> '{attempts,0,attachments,0,original_name}' = 'previous.mp4'
  and :'after_commit'::jsonb #>> '{attempts,0,attachments,0,size_bytes}' = '1024'
  and :'after_commit'::jsonb #>> '{attempts,0,attachments,0,id}' is not null
  and :'after_commit' not like '%storage_path%' and :'after_commit' not like '%private/previous.mp4%',
  'complete history, both comments and public attachment metadata with coherent version');
select pg_temp.assert_true(student_homework_center('mark_read', :'student', 'course_a', :'work_id', 1)
  @> '{"review_version":"2","seen_review_version":"1","has_unread":true}', 'late mark preserves new unread review');
select pg_temp.assert_true(student_homework_center('mark_read', :'student', 'course_a', :'work_id', 2)
  @> '{"review_version":"2","seen_review_version":"2","has_unread":false}', 'mark shown review');
update lesson_homeworks set is_enabled = false;
select pg_temp.assert_true(student_homework_center('list', :'student', 'course_a') @>
  '{"homework_enabled":false,"submissions":[],"next_cursor":null,"counts":{"total":0,"unread":0}}',
  'all disabled hides history');
select pg_temp.expect_error(format('select student_homework_center(%L,%L,%L,%L)',
  'detail', :'student', 'course_a', :'work_id'), 'submission_not_found');
\echo Student homework center integration tests passed
