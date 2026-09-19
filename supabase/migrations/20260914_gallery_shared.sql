-- ARGENPADEL: galería compartida entre dispositivos
create table if not exists public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('TORNEO','JUGADORES','PREDIO','PUBLICO','PATROCINADORES')),
  title text not null default 'Foto ARGENPADEL',
  storage_path text not null unique,
  public_url text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.gallery_photos enable row level security;

drop policy if exists gallery_public_read on public.gallery_photos;
create policy gallery_public_read on public.gallery_photos
for select using (active = true);

drop policy if exists gallery_public_insert on public.gallery_photos;
create policy gallery_public_insert on public.gallery_photos
for insert with check (true);

insert into storage.buckets (id,name,public)
values ('argenpadel-gallery','argenpadel-gallery',true)
on conflict (id) do update set public=true;

drop policy if exists gallery_storage_read on storage.objects;
create policy gallery_storage_read on storage.objects
for select using (bucket_id='argenpadel-gallery');

drop policy if exists gallery_storage_insert on storage.objects;
create policy gallery_storage_insert on storage.objects
for insert with check (bucket_id='argenpadel-gallery');
