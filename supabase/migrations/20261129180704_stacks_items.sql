-- Draft migration: review and test against an isolated Supabase project before use.
-- Application integration and import of existing browser data are not implemented.
create table public.stacks_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lifecycle text not null default 'inbox' check (lifecycle in ('inbox', 'library')),
  processing_status text not null default 'saved' check (processing_status in ('saved','processing','ready','failed')),
  url text,
  title text not null default '',
  description text not null default '',
  summary text not null default '',
  document text not null default '',
  category_path text not null default 'uncategorized',
  tags text[] not null default '{}',
  personal_note text not null default '',
  image_url text,
  favicon_url text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index stacks_items_owner_url on public.stacks_items(user_id,url) where url is not null;
create index stacks_items_owner_lifecycle_created on public.stacks_items(user_id,lifecycle,created_at desc);
alter table public.stacks_items enable row level security;
revoke all on public.stacks_items from anon, authenticated;
grant select,insert,update,delete on public.stacks_items to authenticated;
create policy "Read own items" on public.stacks_items for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own items" on public.stacks_items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own items" on public.stacks_items for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own items" on public.stacks_items for delete to authenticated using ((select auth.uid()) = user_id);
