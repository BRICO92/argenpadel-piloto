-- ARGENPADEL: la galería pública solo necesita lectura.
-- La UI actual no ofrece carga de fotos; no permitir escrituras anónimas.
drop policy if exists gallery_public_insert on public.gallery_photos;
drop policy if exists gallery_storage_insert on storage.objects;

alter table public.gallery_photos enable row level security;

drop policy if exists gallery_public_read on public.gallery_photos;
create policy gallery_public_read on public.gallery_photos
for select to anon, authenticated
using (active = true);

drop policy if exists gallery_storage_read on storage.objects;
create policy gallery_storage_read on storage.objects
for select to anon, authenticated
using (bucket_id = 'argenpadel-gallery');
