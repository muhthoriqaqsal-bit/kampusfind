-- ============================================================
-- SUPABASE SCHEMA — KampusFind (dengan user_id + auth.uid())
-- Cara: Supabase Dashboard -> SQL Editor -> New query -> paste -> Run
-- File ini AMAN dijalankan ulang (idempotent).
--
-- PENTING: aplikasi login dengan email/password (email dibuat otomatis dari NIM,
-- mis. 2025150065@kampusfind.app). Di Supabase:
--   Authentication -> Sign In / Providers -> Email = ON
--   Authentication -> Sign In / Providers -> Email -> Confirm email = OFF
-- supaya akun baru bisa langsung masuk tanpa verifikasi email.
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

-- 3. Kolom kepemilikan (user_id = auth.users.id)
alter table public.laporan   add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.notifikasi add column if not exists user_id uuid references auth.users(id) on delete cascade;
create index if not exists laporan_user_id_idx   on public.laporan(user_id);
create index if not exists notifikasi_user_id_idx on public.notifikasi(user_id);

-- 4. Realtime: perubahan langsung muncul di aplikasi tanpa refresh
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

-- 5. Row Level Security
--    - laporan: semua user login boleh BACA (feed Beranda), tapi hanya pemilik
--      yang boleh INSERT/DELETE. UPDATE dibuka supaya finder bisa klaim
--      "ditemukan", dan dibatasi trigger di bawah.
--    - notifikasi: hanya pemilik yang melihat/mengubah. Notifikasi "ditemukan"
--      boleh dibuat untuk pemilik laporan oleh finder.
alter table public.laporan enable row level security;
alter table public.notifikasi enable row level security;

-- Hapus policy lama (termasuk policy demo using(true)) supaya tidak mengalahkan policy baru
drop policy if exists "demo_read_laporan"   on public.laporan;
drop policy if exists "demo_insert_laporan" on public.laporan;
drop policy if exists "demo_update_laporan" on public.laporan;
drop policy if exists "demo_delete_laporan" on public.laporan;
drop policy if exists "demo_read_notifikasi"   on public.notifikasi;
drop policy if exists "demo_insert_notifikasi" on public.notifikasi;
drop policy if exists "demo_update_notifikasi" on public.notifikasi;
drop policy if exists "demo_delete_notifikasi" on public.notifikasi;
drop policy if exists "laporan_read"   on public.laporan;
drop policy if exists "laporan_insert" on public.laporan;
drop policy if exists "laporan_update" on public.laporan;
drop policy if exists "laporan_delete" on public.laporan;
drop policy if exists "notif_read"   on public.notifikasi;
drop policy if exists "notif_insert" on public.notifikasi;
drop policy if exists "notif_update" on public.notifikasi;
drop policy if exists "notif_delete" on public.notifikasi;

create policy "laporan_read" on public.laporan
  for select to authenticated using (true);

create policy "laporan_insert" on public.laporan
  for insert to authenticated with check (auth.uid() = user_id);

create policy "laporan_update" on public.laporan
  for update to authenticated using (true) with check (true);

create policy "laporan_delete" on public.laporan
  for delete to authenticated using (auth.uid() = user_id);

create policy "notif_read" on public.notifikasi
  for select to authenticated using (auth.uid() = user_id);

create policy "notif_insert" on public.notifikasi
  for insert to authenticated with check (
    auth.uid() = user_id
    or exists (
      select 1 from public.laporan l
      where l.id = report_id and l.user_id = user_id
    )
  );

create policy "notif_update" on public.notifikasi
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "notif_delete" on public.notifikasi
  for delete to authenticated using (auth.uid() = user_id);

-- 6. Finder boleh mengubah status/penemu, tapi tidak boleh mengubah data inti
--    milik pemilik laporan.
create or replace function public.jaga_laporan_asing()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is distinct from old.user_id then
    if new.nama is distinct from old.nama
       or new.kategori is distinct from old.kategori
       or new.lokasi is distinct from old.lokasi
       or new.ciri is distinct from old.ciri
       or new.foto_url is distinct from old.foto_url
       or new.user_id is distinct from old.user_id then
      raise exception 'Hanya pemilik laporan yang boleh mengubah data ini';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists jaga_laporan_asing on public.laporan;
create trigger jaga_laporan_asing
before update on public.laporan
for each row execute function public.jaga_laporan_asing();

-- 7. Storage bucket untuk foto barang (dibuat otomatis, tidak perlu klik manual)
insert into storage.buckets (id, name, public)
values ('foto-barang', 'foto-barang', true)
on conflict (id) do update set public = true;

-- Foto boleh dilihat publik (supaya gambar tampil di feed), tapi hanya pemilik
-- yang bisa upload/hapus. script.js menyimpan path: <user_id>/<nama_file>.
drop policy if exists "foto_barang_public_read" on storage.objects;
drop policy if exists "foto_barang_anon_upload" on storage.objects;
drop policy if exists "foto_barang_anon_delete" on storage.objects;
drop policy if exists "foto_barang_user_upload" on storage.objects;
drop policy if exists "foto_barang_user_delete" on storage.objects;

create policy "foto_barang_public_read" on storage.objects
  for select using (bucket_id = 'foto-barang');

create policy "foto_barang_user_upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'foto-barang' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "foto_barang_user_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'foto-barang' and auth.uid()::text = (storage.foldername(name))[1]);
