\set ON_ERROR_STOP on
-- Run with psql -d mindcore_homework_review_test -f tests/homework-review-state.test.sql
-- on a disposable PostgreSQL cluster. The concurrency tests use local dblink sessions.
do $$
begin
  if current_database() <> 'mindcore_homework_review_test' then
    raise exception 'Use a disposable mindcore_homework_review_test database';
  end if;
end;
$$;

create role anon;
create role authenticated;
create role service_role bypassrls;
create schema mindcore_private;
revoke all on schema mindcore_private from public, anon, authenticated, service_role;
alter default privileges in schema mindcore_private
  grant all on tables to anon, authenticated, service_role;

create table public.courses (
  course_id text primary key,
  account_id bigint not null
);
create table public.lessons (
  id bigint primary key,
  course_id text not null references public.courses
);
create table public.product_users (
  id uuid primary key,
  course_id text not null references public.courses
);
create table public.lesson_homeworks (
  id uuid primary key,
  lesson_id bigint not null references public.lessons,
  is_enabled boolean not null default true,
  allowed_response_types text[] not null default array['text', 'file']
);
create table public.homework_submissions (
  id uuid primary key default gen_random_uuid(),
  homework_id uuid not null references public.lesson_homeworks on delete cascade,
  product_user_id uuid not null references public.product_users,
  status text not null check (status in ('pending_review', 'revision_requested', 'accepted')),
  unique (homework_id, product_user_id)
);
create table public.homework_attempts (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.homework_submissions on delete cascade,
  attempt_number integer not null,
  student_text text,
  status text not null check (status in ('pending_review', 'revision_requested', 'accepted')),
  review_comment text,
  reviewed_at timestamptz,
  unique (submission_id, attempt_number)
);
create table public.homework_attachments (
  attempt_id uuid not null references public.homework_attempts on delete cascade,
  storage_path text not null unique,
  attachment_type text not null,
  original_name text not null,
  mime_type text not null,
  size_bytes bigint not null
);

alter table public.lesson_homeworks enable row level security;
alter table public.homework_submissions enable row level security;
alter table public.homework_attempts enable row level security;
alter table public.homework_attachments enable row level security;

\ir ../migrations/20260826120000_add_homework_business_operations.sql
\ir ../migrations/20260916120000_fix_submit_homework_attachment_coalesce.sql

\set student '10000000-0000-4000-8000-000000000001'
\set other_student '10000000-0000-4000-8000-000000000002'
\set legacy_homework '20000000-0000-4000-8000-000000000001'
\set accept_homework '20000000-0000-4000-8000-000000000002'
\set revision_homework '20000000-0000-4000-8000-000000000003'
insert into courses values ('course_a', 42), ('course_b', 84);
insert into lessons values (1, 'course_a'), (2, 'course_a'), (3, 'course_a'), (4, 'course_b');
insert into product_users values (:'student', 'course_a'), (:'other_student', 'course_a');
insert into lesson_homeworks (id, lesson_id)
  values (:'legacy_homework', 1), (:'accept_homework', 2), (:'revision_homework', 3);

select submission_id as legacy_id from submit_homework_attempt(:'legacy_homework', :'student', 'Legacy answer') \gset
select * from review_homework_submission(:'legacy_id', 'accept', null, 42);
select proowner as review_owner, proacl::text as review_acl
  from pg_proc where oid = 'public.review_homework_submission(uuid,text,text,bigint)'::regprocedure \gset

\ir ../migrations/20261213110000_add_homework_review_state.sql

create function pg_temp.assert_true(condition boolean, label text)
returns void language plpgsql as $$
begin
  if condition is distinct from true then
    raise exception 'Assertion failed: %', label;
  end if;
end;
$$;

create function pg_temp.expect_error(statement text, expected_message text, expected_state text default 'P0001')
returns void language plpgsql as $$
begin
  execute statement;
  raise exception 'Expected error: %', expected_message;
exception when others then
  if sqlstate <> expected_state or position(expected_message in sqlerrm) = 0 then raise; end if;
end;
$$;

select pg_temp.assert_true(not exists (select from mindcore_private.homework_review_state), 'no legacy backfill');
select pg_temp.assert_true((select (review_version, seen_review_version) = (0::bigint, 0::bigint)
  from mark_homework_review_seen(:'legacy_id', :'student', 'course_a', 0)), 'legacy submission reads as 0/0');
select pg_temp.assert_true(not exists (select from mindcore_private.homework_review_state), 'marking version 0 creates no state');

select submission_id as accept_id from submit_homework_attempt(:'accept_homework', :'student', 'New answer') \gset
select pg_temp.assert_true(not exists (select from mindcore_private.homework_review_state), 'first submission creates no state');
select pg_temp.expect_error(format(
  'select review_homework_submission(%L, %L, %L, 42)', :'accept_id', 'request_revision', '  '), 'review_comment_required');
select pg_temp.expect_error(format(
  'select review_homework_submission(%L, %L, null, 84)', :'accept_id', 'accept'), 'course_forbidden');
select pg_temp.assert_true(not exists (select from mindcore_private.homework_review_state), 'failed reviews do not create state');

begin;
alter table mindcore_private.homework_review_state add constraint test_reject_review check (review_version = 0);
select pg_temp.expect_error(format(
  'select review_homework_submission(%L, %L, %L, 42)', :'accept_id', 'accept', 'Must roll back'),
  'test_reject_review', '23514');
select pg_temp.assert_true((select status = 'pending_review' from homework_submissions
  where id = :'accept_id'), 'failed version write rolls back the submission status');
select pg_temp.assert_true((select status = 'pending_review' and review_comment is null and reviewed_at is null
  from homework_attempts where submission_id = :'accept_id'), 'failed version write rolls back the attempt review');
select pg_temp.assert_true(not exists (select from mindcore_private.homework_review_state), 'failed version write leaves no state');
rollback;

set role service_role;
select attempt_id as accept_attempt_id, reviewed_at as first_reviewed_at
  from review_homework_submission(:'accept_id', 'accept', null, 42) where status = 'accepted' \gset
reset role;
select pg_temp.assert_true((select review_comment is null and status = 'accepted' from homework_attempts
  where id = :'accept_attempt_id'), 'accept without comment');
select pg_temp.assert_true((select review_version = 1 and seen_review_version = 0 and review_updated_at = :'first_reviewed_at'
  from mindcore_private.homework_review_state where submission_id = :'accept_id'), 'first review is unread');
select pg_temp.expect_error(format(
  'select review_homework_submission(%L, %L, null, 42)', :'accept_id', 'accept'), 'submission_not_pending');
select pg_temp.assert_true((select review_version = 1 from mindcore_private.homework_review_state
  where submission_id = :'accept_id'), 'duplicate review does not increment');

select submission_id as revision_id from submit_homework_attempt(:'revision_homework', :'student', 'Needs revision') \gset
select attempt_id as old_attempt_id from review_homework_submission(:'revision_id', 'request_revision', 'Improve answer', 42)
  where status = 'revision_requested' \gset
select pg_temp.assert_true((select review_version = 1 and seen_review_version = 0
  from mindcore_private.homework_review_state where submission_id = :'revision_id'), 'request revision increments');
select attempt_id as revision_attempt_id from submit_homework_attempt_with_attachments(
  :'revision_homework', :'student', 'Improved answer',
  '[{"storage_path":"test/answer.pdf","attachment_type":"file","original_name":"answer.pdf","mime_type":"application/pdf","size_bytes":128}]'
) where submission_id = :'revision_id' and attempt_number = 2 and status = 'pending_review' \gset
select pg_temp.assert_true((select review_version = 1 and seen_review_version = 0
  from mindcore_private.homework_review_state where submission_id = :'revision_id'), 'resubmission does not increment');

-- Hold review version 2 uncommitted, then try to acknowledge version 1 from a second session.
create extension dblink;
select dblink_connect('reader', 'dbname=' || current_database() || ' application_name=homework_review_reader');
select dblink_exec('reader', 'set statement_timeout = ''15s''');
create function pg_temp.wait_for_reader_lock()
returns void language plpgsql as $$
declare
  deadline timestamptz := clock_timestamp() + interval '5 seconds';
begin
  loop
    perform pg_stat_clear_snapshot();
    exit when exists (
      select from pg_stat_activity
       where application_name = 'homework_review_reader' and wait_event_type = 'Lock'
    );
    if clock_timestamp() >= deadline then raise exception 'Reader never waited for the submission lock'; end if;
    perform pg_sleep(0.01);
  end loop;
end;
$$;

begin;
select * from review_homework_submission(:'revision_id', 'accept', 'Good work', 42);
select dblink_send_query('reader', format(
  'select * from mark_homework_review_seen(%L, %L, %L, 1)', :'revision_id', :'student', 'course_a'));
select pg_temp.wait_for_reader_lock();
commit;
select pg_temp.assert_true((select (review_version, seen_review_version) = (2::bigint, 1::bigint)
  from dblink_get_result('reader') as result(submission_id uuid, review_version bigint, seen_review_version bigint)),
  'marking the older version leaves the concurrent review unread');
select * from dblink_get_result('reader') as result(submission_id uuid, review_version bigint, seen_review_version bigint);

select pg_temp.assert_true((select status = 'accepted' and review_comment = 'Good work'
  from homework_attempts where id = :'revision_attempt_id'), 'accept with a comment');
select pg_temp.assert_true((select status = 'revision_requested' and review_comment = 'Improve answer'
  from homework_attempts where id = :'old_attempt_id'), 'previous attempt history is unchanged');
select pg_temp.assert_true(exists (select from homework_attachments
  where attempt_id = :'revision_attempt_id'), 'attachment remains tied to its attempt');

begin;
set local role service_role;
select (review_version = seen_review_version) as marked_read
  from mark_homework_review_seen(:'revision_id', :'student', 'course_a', 2) \gset
reset role;
select dblink_send_query('reader', format(
  'select * from mark_homework_review_seen(%L, %L, %L, 1)', :'revision_id', :'student', 'course_a'));
select pg_temp.wait_for_reader_lock();
commit;
select pg_temp.assert_true(:'marked_read'::boolean, 'successful acknowledgement clears unread state');
select pg_temp.assert_true((select (review_version, seen_review_version) = (2::bigint, 2::bigint)
  from dblink_get_result('reader') as result(submission_id uuid, review_version bigint, seen_review_version bigint)),
  'a stale concurrent acknowledgement cannot lower the seen version');
select dblink_disconnect('reader');

select seen_at as first_seen_at from mindcore_private.homework_review_state where submission_id = :'revision_id' \gset
select * from mark_homework_review_seen(:'revision_id', :'student', 'course_a', 2);
select pg_temp.assert_true((select seen_at = :'first_seen_at' and seen_review_version = 2
  from mindcore_private.homework_review_state where submission_id = :'revision_id'), 'repeated acknowledgement is idempotent');
select pg_temp.expect_error(format(
  'select mark_homework_review_seen(%L, %L, %L, 3)', :'revision_id', :'student', 'course_a'), 'invalid_review_version');
select pg_temp.expect_error(format(
  'select mark_homework_review_seen(%L, %L, %L, -1)', :'revision_id', :'student', 'course_a'), 'invalid_review_version');
select pg_temp.expect_error(format(
  'select mark_homework_review_seen(%L, %L, %L, null)', :'revision_id', :'student', 'course_a'), 'invalid_review_version');
select pg_temp.expect_error(format(
  'select mark_homework_review_seen(%L, %L, %L, 1)', :'revision_id', :'other_student', 'course_a'), 'submission_not_found');
select pg_temp.expect_error(format(
  'select mark_homework_review_seen(%L, %L, %L, 1)', :'revision_id', :'student', 'course_b'), 'submission_not_found');

select pg_temp.assert_true((select relrowsecurity from pg_class
  where oid = 'mindcore_private.homework_review_state'::regclass), 'RLS enabled');
select pg_temp.assert_true(not exists (select from pg_policies
  where schemaname = 'mindcore_private' and tablename = 'homework_review_state'), 'no permissive policies');
select pg_temp.assert_true(not exists (
  select from pg_class c, lateral aclexplode(c.relacl) acl
  where c.oid = 'mindcore_private.homework_review_state'::regclass
    and acl.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid, 'service_role'::regrole::oid)
), 'no direct table grants');
select pg_temp.assert_true(not exists (
  select from pg_proc p, lateral aclexplode(p.proacl) acl
  where p.oid = 'public.mark_homework_review_seen(uuid,uuid,text,bigint)'::regprocedure
    and acl.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid)
), 'no client execute grants');
select pg_temp.assert_true((select proowner = :'review_owner'::oid and proacl::text = :'review_acl'
  from pg_proc where oid = 'public.review_homework_submission(uuid,text,text,bigint)'::regprocedure),
  'existing review owner and grants preserved');

delete from homework_submissions where id = :'revision_id';
select pg_temp.assert_true(not exists (select from mindcore_private.homework_review_state where submission_id = :'revision_id'),
  'submission deletion cascades to review state');
\echo Homework review state integration tests passed
