-- Development-only item identity, optimistic concurrency, and user-owned tasks.
alter table public.stacks_items add column client_key text;
alter table public.stacks_items add column payload jsonb not null default '{}'::jsonb;
alter table public.stacks_items add column revision bigint not null default 1;
create unique index stacks_items_owner_client_key on public.stacks_items(user_id,client_key) where client_key is not null;
create function public.stacks_bump_revision() returns trigger language plpgsql security invoker set search_path = '' as $$
begin new.revision := old.revision+1; new.updated_at := pg_catalog.now(); return new; end $$;
revoke all on function public.stacks_bump_revision() from public,anon,authenticated;
create trigger stacks_items_revision before update on public.stacks_items for each row execute function public.stacks_bump_revision();
create table public.stacks_tasks (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 client_key text not null,
 payload jsonb not null default '{}'::jsonb,
 revision bigint not null default 1,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(user_id,client_key)
);
alter table public.stacks_tasks enable row level security;
revoke all on public.stacks_tasks from anon, authenticated;
grant select,insert,update,delete on public.stacks_tasks to authenticated;
create policy "Read own tasks" on public.stacks_tasks for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own tasks" on public.stacks_tasks for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own tasks" on public.stacks_tasks for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own tasks" on public.stacks_tasks for delete to authenticated using ((select auth.uid()) = user_id);
create trigger stacks_tasks_revision before update on public.stacks_tasks for each row execute function public.stacks_bump_revision();
