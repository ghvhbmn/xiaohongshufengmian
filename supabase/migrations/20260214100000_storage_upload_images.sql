-- Public bucket for user uploads (images). Run in Supabase SQL Editor if not using CLI.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'upload-images',
  'upload-images',
  true,
  5242880,
  array['image/png', 'image/jpeg']::text[]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Anyone can read objects in this bucket (public URL).
drop policy if exists "Public read upload-images" on storage.objects;
create policy "Public read upload-images"
on storage.objects for select
using (bucket_id = 'upload-images');

-- Allow anonymous uploads (anon key from server / browser).
drop policy if exists "Anon insert upload-images" on storage.objects;
create policy "Anon insert upload-images"
on storage.objects for insert
to anon
with check (bucket_id = 'upload-images');
