# KampusFind — Prototipe yang bisa dijalankan

Buka **`index.html`** langsung di browser (Chrome / Edge / Firefox). Tidak perlu install apa pun dan tidak perlu koneksi internet.

## Cara pakai singkat
1. Di halaman **Masuk**, isi NIM/NIDN bebas (sudah terisi `2025150065`) dan kata sandi minimal 4 karakter (sudah terisi `rahasia123`), lalu klik **Masuk Sekarang**.
2. Dari **Beranda**, klik kartu barang atau banner **Smart Match** untuk membuka detail, lalu **Kirim Pengajuan Klaim**.
3. Tombol **+ Lapor**, **Riwayat**, dan **Feedback** di navigasi bawah semuanya berfungsi.
4. Di halaman pencarian, ketik nama barang atau pilih chip kategori untuk memfilter hasil.
5. Di form **Buat Laporan**, kotak merah **Cek Duplikat** hanya muncul jika nama barang mirip dengan laporan yang sudah ada (misal mengetik `charger`, `dompet`, atau `ktm`). Gunakan nama lain untuk bisa menekan **Kirim Laporan**.
6. Form **Kirim Laporan**, **Kirim Feedback**, dan pengajuan klaim akan menampilkan popup konfirmasi.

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
- `script.js` — logika pindah halaman, login, filter pencarian, rating, dan popup.
- `design-reference.html` — cadangan file hasil export Figma asli (desain statis, tidak dijalankan).

## Catatan
Data di aplikasi ini masih **contoh/static** (disimpan di HTML), bukan database. Cocok untuk prototype UI/UX.

 Struktur `index.html` sudah divalidasi dan tidak ada error HTML yang ditandai merah di editor.
