-- ============================================================
-- SUPABASE — DATABASE USER & FEEDBACK — KampusFind
-- Cara: Supabase Dashboard -> SQL Editor -> New query -> paste -> Run
--
-- PENTING:
--   1. Jalankan supabase-schema.sql LEBIH DULU.
--   2. Aplikasi memakai login email/password (email otomatis dari NIM).
--      Aktifkan Authentication -> Sign In / Providers -> Email, dan
--      matikan "Confirm email" agar akun baru langsung bisa masuk.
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

-- NIM harus unik supaya satu NIM = satu akun.
-- Kalau sebelumnya sudah ada NIM ganda (mis. dari data lama), simpan yang terbaru
-- dan kosongkan NIM pada baris duplikat agar login tidak ambigu.
with duplikat as (
  select id, row_number() over (partition by nim order by created_at desc) as rn
  from public.profil
  where nim is not null and nim <> ''
)
update public.profil p
set nim = null
from duplikat d
where p.id = d.id and d.rn > 1;

create unique index if not exists profil_nim_unique
  on public.profil (nim)
  where nim is not null and nim <> '';

-- Cek NIM untuk halaman login. Fungsi ini bisa dipanggil tanpa login (anon),
-- tetapi hanya mengembalikan true/false — bukan data profil orang lain.
create or replace function public.nim_terdaftar(nim_input text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profil
    where nim = nim_input and nim is not null and nim <> ''
  );
$$;

grant execute on function public.nim_terdaftar(text) to anon, authenticated;

-- ------------------------------------------------------------
-- 2. Tabel feedback = isi form "Kritik & Saran Layanan"
--    Field sesuai form: rating bintang + tulisan kritik/saran.
-- ------------------------------------------------------------
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  isi text not null check (char_length(isi) between 1 and 2000),
  dibaca boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists feedback_user_idx on public.feedback(user_id);
create index if not exists feedback_waktu_idx on public.feedback(created_at desc);

-- ------------------------------------------------------------
-- 3. Realtime: feedback baru bisa langsung ditampilkan di dashboard/admin
-- ------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'feedback'
  ) then
    alter publication supabase_realtime add table public.feedback;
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
--    - profil: tiap user hanya bisa baca profilnya sendiri (nama/nim), hanya
--      pemilik yang bisa ubah. Pengecekan NIM saat login lewat fungsi
--      nim_terdaftar() yang hanya mengembalikan true/false.
--    - feedback: hanya pemilik yang bisa melihat/mengubah/menghapus.
--      Admin melihat semua lewat Table Editor (service role).
-- ------------------------------------------------------------
alter table public.profil  enable row level security;
alter table public.feedback enable row level security;

drop policy if exists "profil_read"   on public.profil;
drop policy if exists "profil_insert" on public.profil;
drop policy if exists "profil_update" on public.profil;
drop policy if exists "profil_delete" on public.profil;
drop policy if exists "feedback_read"   on public.feedback;
drop policy if exists "feedback_insert" on public.feedback;
drop policy if exists "feedback_update" on public.feedback;
drop policy if exists "feedback_delete" on public.feedback;

create policy "profil_read" on public.profil
  for select to authenticated using (auth.uid() = id);

create policy "profil_insert" on public.profil
  for insert to authenticated with check (auth.uid() = id);

create policy "profil_update" on public.profil
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "profil_delete" on public.profil
  for delete to authenticated using (auth.uid() = id);

create policy "feedback_read" on public.feedback
  for select to authenticated using (auth.uid() = user_id);

create policy "feedback_insert" on public.feedback
  for insert to authenticated with check (auth.uid() = user_id);

create policy "feedback_update" on public.feedback
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "feedback_delete" on public.feedback
  for delete to authenticated using (auth.uid() = user_id);

-- ------------------------------------------------------------
-- 5. Buat profil otomatis setiap kali akun baru dibuat (sign-up)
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

-- Isi profil untuk user yang sudah dibuat sebelum trigger ini dipasang.
-- NIM hanya dipakai kalau belum dipakai user lain, supaya index unik aman.
with kandidat as (
  select
    u.id,
    coalesce(u.raw_user_meta_data ->> 'nama', 'Pengguna KampusFind') as nama,
    nullif(u.raw_user_meta_data ->> 'nim', '') as nim
  from auth.users u
  where not exists (select 1 from public.profil p where p.id = u.id)
),
dinomori as (
  select id, nama, nim,
    row_number() over (partition by nim order by id) as rn
  from kandidat
),
aman as (
  select id, nama,
    case
      when nim is null then null
      when rn > 1 then null
      when exists (select 1 from public.profil p where p.nim = dinomori.nim) then null
      else nim
    end as nim
  from dinomori
)
insert into public.profil (id, nama, nim)
select id, nama, nim from aman
on conflict (id) do nothing;
