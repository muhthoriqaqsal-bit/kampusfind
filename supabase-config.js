/* ============================================================
   SUPABASE CONFIG — KampusFind
   ------------------------------------------------------------
   CARA PAKAI:
   1. Buat project di https://supabase.com
   2. Isi 2 nilai di bawah:
        url     = Project Settings -> API -> Project URL
        anonKey = Project Settings -> API -> anon / public key
   3. Jalankan file supabase-schema.sql di SQL Editor Supabase.
   4. Di index.html, taruh BARIS INI sebelum <script src="script.js" defer></script>:
        <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"></script>
        <script src="supabase-config.js"></script>
   5. Setelah terisi, script.js bisa memakai: window.supabaseClient

   CATATAN:
   - anon key BOLEH ditaruh di frontend. JANGAN pernah memakai
     service_role key di sini / di file yang dikirim ke browser.
   - Selama nilai masih placeholder, aplikasi tetap memakai
     localStorage seperti sekarang (tidak error, tetap bisa dipakai offline).
   ============================================================ */

(function () {
  'use strict';

  var config = {
    url: 'https://YOUR_PROJECT.supabase.co',
    anonKey: 'YOUR_ANON_PUBLIC_KEY',

    // Nama bucket & tabel sesuai supabase-schema.sql
    bucketFoto: 'foto-barang',
    tabelLaporan: 'laporan',
    tabelNotifikasi: 'notifikasi'
  };

  var belumDiisi = /YOUR_PROJECT|YOUR_ANON/.test(config.url + config.anonKey);

  window.KAMPUSFIND_SUPABASE = config;
  window.supabaseClient = null;

  if (belumDiisi) {
    console.info('[KampusFind] Supabase belum diisi — memakai localStorage.');
    return;
  }

  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    console.warn('[KampusFind] SDK Supabase belum dimuat. Cek urutan <script> di index.html.');
    return;
  }

  window.supabaseClient = window.supabase.createClient(config.url, config.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });

  console.info('[KampusFind] Supabase tersambung:', config.url);
})();
