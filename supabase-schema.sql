-- ============================================================
-- SUPABASE SCHEMA — KampusFind
-- Cara: Supabase Dashboard -> SQL Editor -> New query -> paste -> Run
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
-- Kalau error "already member", abaikan saja.
alter publication supabase_realtime add table public.laporan;
alter publication supabase_realtime add table public.notifikasi;

-- 4. Row Level Security (RLS) untuk DEMO
-- Policy using(true) hanya untuk prototype tanpa login.
-- Untuk production: tambah kolom user_id uuid references auth.users
-- lalu ganti policy menjadi auth.uid() = user_id.
alter table public.laporan enable row level security;
alter table public.notifikasi enable row level security;

create policy "demo_read_laporan"   on public.laporan   for select using (true);
create policy "demo_insert_laporan" on public.laporan   for insert with check (true);
create policy "demo_update_laporan" on public.laporan   for update using (true);
create policy "demo_delete_laporan" on public.laporan   for delete using (true);

create policy "demo_read_notifikasi"   on public.notifikasi for select using (true);
create policy "demo_insert_notifikasi" on public.notifikasi for insert with check (true);
create policy "demo_update_notifikasi" on public.notifikasi for update using (true);
create policy "demo_delete_notifikasi" on public.notifikasi for delete using (true);

-- 5. Storage bucket untuk foto barang
-- Buat dulu bucket di Dashboard -> Storage -> New bucket:
--   Nama: foto-barang
--   Centang: Public bucket
-- Lalu jalankan policy ini di SQL Editor:
create policy "foto_barang_public_read" on storage.objects
  for select using (bucket_id = 'foto-barang');
create policy "foto_barang_anon_upload" on storage.objects
  for insert with check (bucket_id = 'foto-barang');
create policy "foto_barang_anon_delete" on storage.objects
  for delete using (bucket_id = 'foto-barang');
