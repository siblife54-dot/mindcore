-- Additive migration. No course is enrolled and the legacy Vault RPCs stay intact.
begin;

create schema mindcore_private;
revoke all on schema mindcore_private from public, anon, authenticated, service_role;

create table mindcore_private.course_telegram_bot_settings (
  course_id text primary key references public.course_settings(course_id) on delete cascade,
  enabled boolean not null default false
);

create table mindcore_private.course_telegram_bots (
  course_id text not null references mindcore_private.course_telegram_bot_settings(course_id) on delete cascade,
  telegram_bot_id bigint not null check (telegram_bot_id > 0),
  vault_secret_id uuid not null references vault.secrets(id),
  active boolean not null default true,
  primary key (course_id, telegram_bot_id),
  unique (course_id, vault_secret_id)
);

create table mindcore_private.course_telegram_channel_bots (
  course_id text not null,
  chat_id text not null check (chat_id <> '' and chat_id = btrim(chat_id)),
  telegram_bot_id bigint not null,
  primary key (course_id, chat_id),
  foreign key (course_id, telegram_bot_id)
    references mindcore_private.course_telegram_bots(course_id, telegram_bot_id) on delete cascade
);

revoke all on all tables in schema mindcore_private from public, anon, authenticated, service_role;
alter table mindcore_private.course_telegram_bot_settings enable row level security;
alter table mindcore_private.course_telegram_bots enable row level security;
alter table mindcore_private.course_telegram_channel_bots enable row level security;

create function public.get_course_telegram_bot_config(p_course_id text)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog
as $function$
  select case
    when not exists (
      select 1
      from mindcore_private.course_telegram_bot_settings s
      where s.course_id = p_course_id and s.enabled
    ) then jsonb_build_object('mode', 'legacy')
    else jsonb_build_object(
      'mode', 'multi',
      'bots', coalesce((
        select jsonb_agg(jsonb_build_object('id', b.telegram_bot_id::text, 'token', v.decrypted_secret)
          order by b.telegram_bot_id)
        from mindcore_private.course_telegram_bots b
        left join vault.decrypted_secrets v on v.id = b.vault_secret_id
        where b.course_id = p_course_id and b.active
      ), '[]'::jsonb),
      'channels', coalesce((
        select jsonb_agg(jsonb_build_object('chat_id', c.chat_id, 'bot_id', c.telegram_bot_id::text)
          order by c.chat_id)
        from mindcore_private.course_telegram_channel_bots c
        join mindcore_private.course_telegram_bots b
          on (b.course_id, b.telegram_bot_id) = (c.course_id, c.telegram_bot_id)
        where c.course_id = p_course_id and b.active
      ), '[]'::jsonb)
    )
  end;
$function$;

revoke all on function public.get_course_telegram_bot_config(text) from public, anon, authenticated;
grant execute on function public.get_course_telegram_bot_config(text) to service_role;

commit;
