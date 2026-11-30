-- ============================================================
-- SUPABASE SCHEMA — KampusFind
-- Cara: Supabase Dashboard -> SQL Editor -> New query -> paste -> Run
-- File ini AMAN dijalankan ulang (idempotent).
-- ============================================================

-- 1. Tabel laporan barang
create table if not exists public.laporan (
  id text primary key,
  created_at timestamptz not null default now(),
  nama text not null,
  kategori text not null default 'Lainnya',
  status text not null default 'hilang' check (status in ('hilang', 'ditemukan')),
  lokasi text,
  ciri text,
  foto_url text,
  penemu text,
  ditemukan_waktu text,
  waktu text
);

-- 2. Tabel notifikasi
create table if not exists public.notifikasi (
  id text primary key,
  created_at timestamptz not null default now(),
  jenis text not null check (jenis in ('hilang', 'ditemukan')),
  judul text not null,
  isi text not null,
  wa text,
  email_subject text,
  email_body text,
  report_id text references public.laporan(id) on delete cascade,
  read boolean not null default false,
  waktu text
);

-- 3. Realtime: perubahan langsung muncul di aplikasi tanpa refresh
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'laporan'
  ) then
    alter publication supabase_realtime add table public.laporan;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifikasi'
  ) then
    alter publication supabase_realtime add table public.notifikasi;
  end if;
end $$;

-- 4. Row Level Security (RLS) untuk DEMO
-- Policy using(true) hanya untuk prototype tanpa login.
-- Untuk production: tambah kolom user_id uuid references auth.users
-- lalu ganti policy menjadi auth.uid() = user_id.
alter table public.laporan enable row level security;
alter table public.notifikasi enable row level security;

drop policy if exists "demo_read_laporan"   on public.laporan;
drop policy if exists "demo_insert_laporan" on public.laporan;
drop policy if exists "demo_update_laporan" on public.laporan;
drop policy if exists "demo_delete_laporan" on public.laporan;
create policy "demo_read_laporan"   on public.laporan   for select using (true);
create policy "demo_insert_laporan" on public.laporan   for insert with check (true);
create policy "demo_update_laporan" on public.laporan   for update using (true);
create policy "demo_delete_laporan" on public.laporan   for delete using (true);

drop policy if exists "demo_read_notifikasi"   on public.notifikasi;
drop policy if exists "demo_insert_notifikasi" on public.notifikasi;
drop policy if exists "demo_update_notifikasi" on public.notifikasi;
drop policy if exists "demo_delete_notifikasi" on public.notifikasi;
create policy "demo_read_notifikasi"   on public.notifikasi for select using (true);
create policy "demo_insert_notifikasi" on public.notifikasi for insert with check (true);
create policy "demo_update_notifikasi" on public.notifikasi for update using (true);
create policy "demo_delete_notifikasi" on public.notifikasi for delete using (true);

-- 5. Storage bucket untuk foto barang (dibuat otomatis, tidak perlu klik manual)
insert into storage.buckets (id, name, public)
values ('foto-barang', 'foto-barang', true)
on conflict (id) do update set public = true;

drop policy if exists "foto_barang_public_read"   on storage.objects;
drop policy if exists "foto_barang_anon_upload"   on storage.objects;
drop policy if exists "foto_barang_anon_delete"   on storage.objects;
create policy "foto_barang_public_read" on storage.objects
  for select using (bucket_id = 'foto-barang');
create policy "foto_barang_anon_upload" on storage.objects
  for insert with check (bucket_id = 'foto-barang');
create policy "foto_barang_anon_delete" on storage.objects
  for delete using (bucket_id = 'foto-barang');
