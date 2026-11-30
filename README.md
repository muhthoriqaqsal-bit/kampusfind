# KampusFind — Prototipe yang bisa dijalankan

Buka **`index.html`** langsung di browser (Chrome / Edge / Firefox). Tidak perlu install apa pun dan tidak perlu koneksi internet.

## Cara pakai singkat
1. Di halaman **Masuk**, isi NIM/NIDN bebas (sudah terisi `2025150065`) dan kata sandi minimal 4 karakter (sudah terisi `rahasia123`), lalu klik **Masuk Sekarang**.
2. Dari **Beranda**, klik kartu barang atau banner **Smart Match** untuk membuka detail, lalu **Kirim Pengajuan Klaim**.
3. Tombol **+ Lapor**, **Riwayat**, dan **Feedback** di navigasi bawah semuanya berfungsi.
4. Di halaman pencarian, ketik nama barang atau pilih chip kategori untuk memfilter hasil.
5. Di form **Buat Laporan**, kotak merah **Cek Duplikat** hanya muncul jika nama barang mirip dengan laporan yang sudah ada (misal mengetik `charger`, `dompet`, atau `ktm`). Gunakan nama lain untuk bisa menekan **Kirim Laporan**.
6. Foto yang diunggah langsung terlihat sebagai pratinjau di kotak upload, lalu dipakai sebagai gambar laporan di **Beranda**, **Riwayat**, dan halaman **Detail**. Foto dikompres otomatis (maks. 720 px, JPEG) agar muat di penyimpanan browser; tanpa foto, tetap memakai ikon sesuai kategori.
7. Setelah **Kirim Laporan**, aplikasi otomatis membuka **Riwayat → Laporan Saya** dan laporan baru tampil paling atas (status Hilang/Ditemukan, kategori, lokasi, waktu).
8. Laporan baru juga langsung muncul di **Beranda** → **Laporan Terbaru Kampus**. Klik kartunya untuk membuka detail; tombol **Saya Menemukan Barang Ini** mengubah status jadi `DITEMUKAN`.
9. Ikon lonceng di Beranda menampilkan notifikasi. Tiap notifikasi punya tombol **WhatsApp** (pesan siap kirim via `wa.me`) dan **Email** (`mailto:`). Buka panel untuk menandai notifikasi sudah dibaca.
10. Di **Riwayat → Laporan Saya**, tombol **Hapus** pada kartu (atau **Hapus Laporan Ini** di detail) menghapus laporan beserta notifikasinya.
11. Laporan dan notifikasi disimpan di `localStorage` browser, jadi tetap muncul setelah halaman di-refresh. Tombol **Riwayat → Laporan Saya** otomatis membuka daftar berisi laporan jika sudah ada; jika belum ada, membuka tampilan kosong.
12. Form **Kirim Feedback** dan pengajuan klaim juga menampilkan popup konfirmasi.

## Mengubah nama
Buka `index.html`, lalu lihat blok **PENGATURAN CEPAT** di dalam `<head>`:

- `appName` / `appShort` / `tagline` / `footer` — nama aplikasi, inisial logo, subtitle, dan catatan kaki.
- `nav` — nama tombol pada navigasi bawah (`home`, `lapor`, `riwayat`, `feedback`).

Perubahan di blok itu otomatis mengubah `<title>`, meta, teks ber-`data-text`, dan label ber-`data-nav-label`. Favicon diubah lewat baris `<link rel="icon" href="...">` di `<head>`.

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
1. Buat repo GitHub, lalu upload `index.html`, `styles.css`, `script.js` (dan `design-reference.html` jika mau).
2. Di https://vercel.com/new → **Add New → Project** → pilih repo tersebut → **Deploy**.
3. Salin URL `https://...vercel.app` yang muncul, lalu bagikan ke user.

Catatan: `design-reference.html` hanya cadangan desain Figma dan tidak dipakai aplikasi; boleh tidak di-upload.

## File
- `index.html` — halaman aplikasi (struktur semantik: `.screen`, form, tombol navigasi, blok pengaturan di `<head>`).
- `styles.css` — seluruh gaya tampilan.
- `script.js` — logika pindah halaman, login, kompres & simpan foto, tampilkan laporan di Beranda & Riwayat, klaim "ditemukan", notifikasi WA/email, hapus laporan, filter pencarian, rating, dan popup.
- `design-reference.html` — cadangan file hasil export Figma asli (desain statis, tidak dijalankan).

## Catatan
Data bawaan masih **contoh/static** (disimpan di HTML), bukan database. Laporan dan notifikasi yang dibuat user disimpan sementara di browser (`localStorage`) — bukan server, jadi tidak sinkron antar-user/perangkat.

Foto disimpan sebagai data URL di `localStorage` (sudah dikompres ke maks. 720 px/JPEG kualitas 0,7). Penyimpanan browser biasanya hanya beberapa MB, jadi batasi jumlah laporan berfoto jika diuji banyak.

Tombol **WhatsApp** dan **Email** hanya membuka aplikasi dengan pesan/subjek yang sudah terisi; pengguna masih harus menekan **Kirim** sendiri. Prototipe ini **tidak bisa mengirim notifikasi otomatis**. Untuk notifikasi sungguhan (WA/email otomatis) dan laporan yang bersama antar-user, diperlukan backend + database + layanan seperti WhatsApp Business API / SMTP.

 Struktur `index.html` sudah divalidasi dan tidak ada error HTML yang ditandai merah di editor.
