-- Shana Investing schema. Every table is protected by Row Level Security: a user can reach only their own rows.

create table public.user_documents (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  constraint data_is_object check (jsonb_typeof(data) = 'object'),
  constraint data_size check (pg_column_size(data) <= 1048576)
);

-- Append-only record of consent decisions (no update or delete for users).
create table public.consent_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  purpose text not null check (purpose in ('core', 'ai')),
  granted boolean not null,
  notice_version text not null,
  created_at timestamptz not null default now()
);
create index consent_log_user_idx on public.consent_log (user_id);

alter table public.user_documents enable row level security;
alter table public.user_documents force row level security;
alter table public.consent_log enable row level security;
alter table public.consent_log force row level security;

revoke all on public.user_documents, public.consent_log from anon, authenticated;
grant select, insert, update, delete on public.user_documents to authenticated;
grant select, insert on public.consent_log to authenticated;

create policy "own document read" on public.user_documents for select to authenticated using (user_id = (select auth.uid()));
create policy "own document insert" on public.user_documents for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own document update" on public.user_documents for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own document delete" on public.user_documents for delete to authenticated using (user_id = (select auth.uid()));

create policy "own consent read" on public.consent_log for select to authenticated using (user_id = (select auth.uid()));
create policy "own consent insert" on public.consent_log for insert to authenticated with check (user_id = (select auth.uid()));

create function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger user_documents_touch before update on public.user_documents for each row execute function public.touch_updated_at();

-- Right to erasure: deletes the signed-in user's auth record; rows above cascade.
create function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
