-- Run in Supabase SQL Editor or via CLI: supabase db push
create table if not exists public.upload_records (
  id text primary key,
  original_filename text not null,
  stored_filename text not null,
  size bigint not null,
  type text not null,
  url text not null,
  created_at timestamptz not null default now()
);

alter table public.upload_records enable row level security;

-- Allow anon read/write for local dev. Tighten policies before production.
create policy "Allow anon read upload_records"
  on public.upload_records for select
  to anon
  using (true);

create policy "Allow anon insert upload_records"
  on public.upload_records for insert
  to anon
  with check (true);
