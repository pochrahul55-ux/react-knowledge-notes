-- Fieldnotes: one private notes table per authenticated user.
-- Run this once in the Supabase SQL Editor for your project.

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source_id text,
  title text not null,
  category text not null default 'Uncategorized',
  content text not null default '',
  is_imported boolean not null default false,
  is_favorite boolean not null default false,
  sort_order integer not null default 999999,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notes_user_source_unique unique (user_id, source_id)
);

create index if not exists notes_user_sort_idx
  on public.notes (user_id, sort_order);

create index if not exists notes_user_category_idx
  on public.notes (user_id, category);

alter table public.notes enable row level security;

-- Each signed-in user can only read and change rows that belong to them.
drop policy if exists "Users can read their own notes" on public.notes;
create policy "Users can read their own notes"
  on public.notes for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own notes" on public.notes;
create policy "Users can insert their own notes"
  on public.notes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own notes" on public.notes;
create policy "Users can update their own notes"
  on public.notes for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own notes" on public.notes;
create policy "Users can delete their own notes"
  on public.notes for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.notes to authenticated;

-- Enable live refresh in other open browser tabs/devices.
-- The exception keeps this script safe to re-run if the table is already published.
do $$
begin
  alter publication supabase_realtime add table public.notes;
exception
  when duplicate_object then null;
end $$;