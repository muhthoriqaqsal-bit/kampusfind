-- ============================================================
-- SUPABASE — DATABASE USER & PESAN — KampusFind
-- Cara: Supabase Dashboard -> SQL Editor -> New query -> paste -> Run
--
-- PENTING:
--   1. Jalankan supabase-schema.sql LEBIH DULU (tabel laporan harus ada).
--   2. Aktifkan Authentication -> Sign In / Providers -> Anonymous Sign-Ins.
-- File ini AMAN dijalankan ulang (idempotent).
-- ============================================================

-- ------------------------------------------------------------
-- 1. Tabel profil user (1 baris = 1 auth.users)
--    Password TIDAK disimpan di sini; diurus Supabase Auth.
-- ------------------------------------------------------------
create table if not exists public.profil (
  id uuid primary key references auth.users(id) on delete cascade,
  nim text,
  nama text not null default 'Pengguna KampusFind',
  role text not null default 'mahasiswa' check (role in ('mahasiswa', 'dosen', 'admin')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profil_nim_idx on public.profil(nim);

-- ------------------------------------------------------------
-- 2. Tabel pesan (chat antara pelapor dan finder)
-- ------------------------------------------------------------
create table if not exists public.pesan (
  id uuid primary key default gen_random_uuid(),
  laporan_id text not null references public.laporan(id) on delete cascade,
  pengirim_id uuid not null references auth.users(id) on delete cascade,
  penerima_id uuid not null references auth.users(id) on delete cascade,
  isi text not null check (char_length(isi) between 1 and 2000),
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists pesan_laporan_idx  on public.pesan(laporan_id);
create index if not exists pesan_pengirim_idx on public.pesan(pengirim_id);
create index if not exists pesan_penerima_idx on public.pesan(penerima_id);

-- ------------------------------------------------------------
-- 3. Realtime: pesan baru langsung muncul tanpa refresh
-- ------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pesan'
  ) then
    alter publication supabase_realtime add table public.pesan;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profil'
  ) then
    alter publication supabase_realtime add table public.profil;
  end if;
end $$;

-- ------------------------------------------------------------
-- 4. Row Level Security
--    - profil: semua user login boleh baca (nama/nim ditampilkan di chat),
--      tapi hanya pemilik yang bisa mengubah profilnya.
--    - pesan: hanya pengirim & penerima yang melihat; pengirim boleh hapus;
--      penerima boleh menandai sudah dibaca.
-- ------------------------------------------------------------
alter table public.profil enable row level security;
alter table public.pesan  enable row level security;

drop policy if exists "profil_read"   on public.profil;
drop policy if exists "profil_insert" on public.profil;
drop policy if exists "profil_update" on public.profil;
drop policy if exists "profil_delete" on public.profil;
drop policy if exists "pesan_read"   on public.pesan;
drop policy if exists "pesan_insert" on public.pesan;
drop policy if exists "pesan_update" on public.pesan;
drop policy if exists "pesan_delete" on public.pesan;

create policy "profil_read" on public.profil
  for select to authenticated using (true);

create policy "profil_insert" on public.profil
  for insert to authenticated with check (auth.uid() = id);

create policy "profil_update" on public.profil
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "profil_delete" on public.profil
  for delete to authenticated using (auth.uid() = id);

create policy "pesan_read" on public.pesan
  for select to authenticated
  using (auth.uid() = pengirim_id or auth.uid() = penerima_id);

create policy "pesan_insert" on public.pesan
  for insert to authenticated with check (auth.uid() = pengirim_id);

create policy "pesan_update" on public.pesan
  for update to authenticated
  using (auth.uid() = penerima_id) with check (auth.uid() = penerima_id);

create policy "pesan_delete" on public.pesan
  for delete to authenticated using (auth.uid() = pengirim_id);

-- ------------------------------------------------------------
-- 5. Buat profil otomatis setiap kali user login/anonymously sign-in
-- ------------------------------------------------------------
create or replace function public.buat_profil_dari_auth()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profil (id, nama, nim)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nama', 'Pengguna KampusFind'),
    coalesce(new.raw_user_meta_data ->> 'nim', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists buat_profil_dari_auth on auth.users;
create trigger buat_profil_dari_auth
after insert on auth.users
for each row execute function public.buat_profil_dari_auth();

-- Isi profil untuk user yang sudah dibuat sebelum trigger ini dipasang
insert into public.profil (id, nama, nim)
select
  id,
  coalesce(raw_user_meta_data ->> 'nama', 'Pengguna KampusFind'),
  coalesce(raw_user_meta_data ->> 'nim', '')
from auth.users
on conflict (id) do nothing;
