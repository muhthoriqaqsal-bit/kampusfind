# KampusFind — Prototipe yang bisa dijalankan

Buka **`index.html`** langsung di browser (Chrome / Edge / Firefox). Tidak perlu install apa pun. Aplikasi tetap jalan tanpa internet memakai `localStorage`; kalau Supabase sudah diisi, data laporan/foto/notifikasi tersinkron lewat internet.

## Cara pakai singkat
1. Di halaman **Masuk**, isi **Nama Lengkap**, **NIM/NIDN**, dan **Kata Sandi** (minimal 6 karakter) — ketiganya **wajib**. Login baru diproses kalau semuanya terisi. Halaman login **selalu tampil saat aplikasi dibuka** (sesi tidak disimpan otomatis), jadi tidak akan langsung masuk ke Beranda sebelum data diisi. NIM pertama kali yang belum terdaftar otomatis dibuatkan akun; NIM yang sudah terdaftar langsung masuk setelah kata sandinya benar. Nama & NIM yang diketik disimpan ke tabel `profil` di Supabase, jadi sapaan dan data akun mengikuti. Tiap NIM punya halaman, sapaan, dan riwayat sendiri. Tombol **Keluar** ada di kanan atas Beranda.
2. Dari **Beranda**, klik kartu barang atau banner **Smart Match** untuk membuka detail, lalu **Kirim Pengajuan Klaim**.
3. Tombol **+ Lapor**, **Riwayat**, dan **Feedback** di navigasi bawah semuanya berfungsi.
4. Di halaman pencarian, ketik nama barang atau pilih chip kategori untuk memfilter hasil.
5. Di form **Buat Laporan**, kotak merah **Cek Duplikat** hanya muncul jika nama barang mirip dengan laporan yang sudah ada (misal mengetik `charger`, `dompet`, atau `ktm`). Gunakan nama lain untuk bisa menekan **Kirim Laporan**.
6. Foto yang diunggah langsung terlihat sebagai pratinjau di kotak upload, lalu dipakai sebagai gambar laporan di **Beranda**, **Riwayat**, dan halaman **Detail**. Foto dikompres otomatis (maks. 720 px, JPEG) agar muat di penyimpanan browser; tanpa foto, tetap memakai ikon sesuai kategori.
7. Setelah **Kirim Laporan**, aplikasi otomatis membuka **Riwayat → Laporan Saya** dan laporan baru tampil paling atas (status Hilang/Ditemukan, kategori, lokasi, waktu).
8. Laporan baru juga langsung muncul di **Beranda** → **Laporan Terbaru Kampus**. Klik kartunya untuk membuka detail; tombol **Saya Menemukan Barang Ini** mengubah status jadi `DITEMUKAN`.
9. Ikon lonceng di Beranda menampilkan notifikasi. Tiap notifikasi punya tombol **WhatsApp** (pesan siap kirim via `wa.me`) dan **Email** (`mailto:`). Buka panel untuk menandai notifikasi sudah dibaca.
10. Di **Riwayat → Laporan Saya**, tombol **Hapus** pada kartu (atau **Hapus Laporan Ini** di detail) menghapus laporan beserta notifikasinya.
11. Laporan dan notifikasi tersimpan di Supabase (atau `localStorage` jika Supabase belum aktif), jadi tetap muncul setelah refresh dan bisa dilihat dari perangkat lain. **Riwayat → Laporan Saya** hanya menampilkan laporan milik akun yang sedang login (tidak pernah laporan user lain); jika belum ada laporan, yang terbuka adalah tampilan kosong. Sapaan di Beranda memakai nama & NIM akun yang login.
12. Form **Kirim Feedback** menyimpan rating bintang + kritik/saran ke tabel `feedback` (atau `localStorage` jika Supabase belum aktif), lalu menampilkan popup konfirmasi. Pengajuan klaim juga menampilkan popup.

## Mengubah nama
Buka `index.html`, lalu lihat blok **PENGATURAN CEPAT** di dalam `<head>`:

- `appName` / `appShort` / `tagline` / `footer` — nama aplikasi, inisial logo, subtitle, dan catatan kaki.
- `nav` — nama tombol pada navigasi bawah (`home`, `lapor`, `riwayat`, `feedback`).

Perubahan di blok itu otomatis mengubah `<title>`, meta, teks ber-`data-text`, dan label ber-`data-nav-label`. Favicon diubah lewat baris `<link rel="icon" href="...">` di `<head>`.

## Koneksi Supabase (database + foto bersama)
1. Buat project di https://supabase.com.
2. Aktifkan **Authentication → Sign In / Providers → Email** dan **matikan Confirm email** (Email → Confirm email = OFF). Aplikasi membuat email sintetis dari NIM (`<nim>@kampusfind.app`) dan memakai Supabase Auth untuk kata sandi, jadi `auth.uid()` selalu ada setelah login.
3. Buka **SQL Editor → New query**, tempel isi `supabase-schema.sql`, klik **Run**. SQL ini membuat tabel `laporan` + `notifikasi` (ada kolom `user_id`), Realtime, RLS `auth.uid() = user_id`, trigger pembatas ubah laporan, **dan bucket `foto-barang`**. Aman dijalankan ulang.
4. Buka `supabase-config.js`. Isi `window.SUPABASE_URL` dan `window.SUPABASE_ANON_KEY` dari **Project Settings → API** (publishable key aman di frontend; **jangan** pakai `service_role`).
5. `index.html` sudah memuat SDK Supabase, lalu `supabase-config.js`, lalu `script.js` — **urutan ini jangan diubah**.
6. Setelah aktif: laporan + notifikasi tersimpan di tabel, foto di-upload ke `foto-barang/<user_id>/...`, dan perubahan user lain muncul otomatis (Realtime). Semua user boleh baca feed Beranda, tapi hanya pemilik yang bisa hapus laporan/foto dan melihat notifikasinya.
7. Kalau key belum diisi (SDK tidak bisa membuat client), aplikasi otomatis memakai `localStorage` dan foto jadi data URL — tidak error. Di mode lokal, akun juga dipisah per NIM memakai hash kata sandi di browser.

## Database user & feedback (Kritik & Saran)
Jalankan `supabase-user-feedback.sql` di **SQL Editor** **setelah** `supabase-schema.sql` berhasil. File ini membuat:

- `public.profil` — `id` = `auth.users.id`, `nim`, `nama`, `role`, `avatar_url`. Profil dibuat otomatis lewat trigger saat akun baru dibuat, lalu nama & NIM yang diisi di form login ikut diperbarui ke tabel ini setiap kali masuk. **NIM dibuat unik** supaya satu NIM = satu akun. Kata sandi tetap diurus Supabase Auth, **tidak** disimpan di tabel ini.
- `public.feedback` — `id`, `user_id`, `rating` (1–5 bintang), `isi` (kritik/saran), `dibaca`, `created_at`. Sesuai dengan form **Kritik & Saran Layanan**.
- RLS: tiap user hanya bisa membaca/mengubah profilnya sendiri. Fungsi `nim_terdaftar()` mengecek NIM saat login tanpa membocorkan data profil (hanya `true/false`). Feedback hanya bisa dilihat/diubah/dihapus oleh pemiliknya; admin melihat semua lewat Table Editor.
- Realtime aktif untuk kedua tabel.

Form feedback di aplikasi sudah disambungkan: tombol **Kirim Feedback** menyimpan rating + isi ke tabel `feedback` (atau `localStorage` kalau Supabase belum aktif). Nama tabel ada di `supabase-config.js` sebagai `tabelProfil` dan `tabelFeedback`.

## Kalau muncul "Email rate limit exceeded"
Pesan ini datang dari Supabase, bukan dari aplikasi. Artinya Supabase masih mencoba mengirim email konfirmasi saat pendaftaran dan batas kirim email per jam sudah habis.

1. Buka **Authentication → Sign In / Providers → Email**, lalu **matikan Confirm email** (OFF). Kalau Confirm email mati, pendaftaran tidak mengirim email sehingga batas ini tidak terpakai.
2. Kalau perlu, buka **Authentication → Rate Limits** dan naikkan **Email sends per hour** (atau tunggu ±1 jam sampai batasnya reset).
3. Cek **Authentication → Users**. Akun yang dibuat saat Confirm email masih ON bisa berstatus belum terkonfirmasi — konfirmasi manual user tersebut atau hapus lalu daftar ulang setelah Confirm email dimatikan.
4. Pastikan `supabase-user-feedback.sql` sudah dijalankan, supaya fungsi `nim_terdaftar()` ada dan aplikasi tidak salah mengira NIM lama sebagai akun baru.

Aplikasi sekarang juga mencoba masuk dulu dengan kata sandi yang diisi ketika pendaftaran gagal, jadi akun yang sudah ada tetap bisa dipakai walau batas email sedang penuh.

## Deploy ke Vercel (supaya dapat link https)
Alamat `file:///C:/.../index.html` hanya berlaku di komputer sendiri. Supaya bisa dibuka orang lain, publish ke Vercel:

### Cara cepat pakai Vercel CLI
1. Buka terminal di folder ini, lalu jalankan:
   ```bash
   npx vercel
   ```
2. Saat pertama kali, ikuti prompt login lewat browser.
3. Tekan **Enter** saja untuk pertanyaan setup sampai selesai.
4. Setelah selesai akan muncul URL seperti `https://nama-project.vercel.app`.
5. Untuk URL produksi final, jalankan:
   ```bash
   npx vercel --prod
   ```

### Cara lewat GitHub
1. Buat repo GitHub, lalu upload `index.html`, `styles.css`, `script.js`, `supabase-config.js` (dan `supabase-schema.sql` / `design-reference.html` jika mau).
2. Di https://vercel.com/new → **Add New → Project** → pilih repo tersebut → **Deploy**.
3. Salin URL `https://...vercel.app` yang muncul, lalu bagikan ke user.

Catatan: `design-reference.html` hanya cadangan desain Figma dan tidak dipakai aplikasi; boleh tidak di-upload.

## File
- `index.html` — halaman aplikasi (struktur semantik: `.screen`, form, tombol navigasi, blok pengaturan di `<head>`).
- `styles.css` — seluruh gaya tampilan.
- `script.js` — logika pindah halaman, login, kompres & upload foto, sinkron Supabase/Realtime (fallback `localStorage`), tampilkan laporan di Beranda & Riwayat, klaim "ditemukan", notifikasi WA/email, hapus laporan, filter pencarian, rating, dan popup.
- `supabase-config.js` — URL project + publishable key + nama tabel/bucket, sekaligus membuat `window.supabaseClient`.
- `supabase-schema.sql` — SQL siap jalankan di Supabase: tabel + `user_id`, Realtime, RLS `auth.uid()`, trigger, dan bucket `foto-barang`.
- `supabase-user-feedback.sql` — SQL untuk tabel `profil` dan `feedback` (Kritik & Saran), trigger profil otomatis, RLS, dan Realtime.
- `design-reference.html` — cadangan file hasil export Figma asli (desain statis, tidak dijalankan).

## Catatan
Data bawaan di Beranda masih **contoh/static** (disimpan di HTML). Laporan buatan user disimpan di Supabase (tabel `laporan` + `notifikasi`) dan foto di bucket `foto-barang`. Jika Supabase belum dikonfigurasi, aplikasi memakai `localStorage` browser.

RLS memakai `user_id uuid references auth.users` + `auth.uid()`:
- **Baca feed laporan**: semua user yang login (supaya kartu barang tampil untuk semua).
- **Tambah/hapus laporan & foto**: hanya pemilik (`auth.uid() = user_id`).
- **Klaim "ditemukan"**: finder boleh mengubah status/penemu/waktu, tapi trigger `jaga_laporan_asing` melarang mengubah nama, kategori, lokasi, ciri, foto, atau `user_id` milik pemilik.
- **Notifikasi**: hanya pemilik yang melihat/menandai dibaca/menghapus; notifikasi "ditemukan" untuk pemilik boleh dibuat oleh finder.

Identitas memakai **Supabase Auth email/password** dengan email sintetis `<nim>@kampusfind.app`. Satu NIM = satu akun, jadi data (riwayat, klaim, notifikasi) tetap milik akun itu meskipun login dari perangkat lain. Sapaan Beranda dan isi Riwayat selalu mengikuti akun yang sedang login. Di mode `localStorage`, akun disimpan per NIM beserta hash kata sandi di browser tersebut.

Catatan migrasi: laporan lama dari versi **Anonymous Sign-In** tidak otomatis terhubung ke akun NIM baru (UID anonymous berbeda). Setelah login dengan NIM, buat laporan baru; laporan lama tetap tampil di feed Beranda sebagai data publik.

Foto dikompres ke maks. 720 px/JPEG kualitas 0,7 sebelum di-upload. Kalau bucket belum ada, foto jatuh ke data URL di database/localStorage — ukurannya lebih besar, jadi sebaiknya jalankan SQL schema agar bucket tersedia.

Tombol **WhatsApp** dan **Email** hanya membuka aplikasi dengan pesan/subjek yang sudah terisi; pengguna masih harus menekan **Kirim** sendiri. Prototipe ini **tidak bisa mengirim notifikasi otomatis**. Untuk notifikasi sungguhan (WA/email otomatis) dan laporan yang bersama antar-user, diperlukan backend + database + layanan seperti WhatsApp Business API / SMTP.

Struktur `index.html` sudah divalidasi dan tidak ada error HTML yang ditandai merah di editor.
