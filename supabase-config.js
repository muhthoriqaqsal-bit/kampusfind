// Isi dengan kredensial Supabase proyek Anda (Settings -> API)
window.SUPABASE_URL = 'https://finfzsrewsbyuiobxslm.supabase.co';
window.SUPABASE_ANON_KEY = 'sb_publishable_yz5je4nP_bNVqsRJd-rEFw_Ux1Hosx3';

// Nama tabel & bucket sesuai supabase-schema.sql
window.KAMPUSFIND_SUPABASE = {
  bucketFoto: 'foto-barang',
  tabelLaporan: 'laporan',
  tabelNotifikasi: 'notifikasi',
  tabelProfil: 'profil',
  tabelFeedback: 'feedback'
};

// Client dipakai script.js. SDK Supabase harus dimuat lebih dulu (lihat index.html).
window.supabaseClient = null;
if (window.supabase && typeof window.supabase.createClient === 'function') {
  window.supabaseClient = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_ANON_KEY,
    // Session TIDAK disimpan supaya setiap buka aplikasi selalu mulai dari
    // halaman login (nama, NIM, dan kata sandi wajib diisi dulu).
    { auth: { persistSession: false, autoRefreshToken: true, detectSessionInUrl: false } }
  );
} else {
  console.warn('[KampusFind] SDK Supabase belum dimuat — aplikasi memakai localStorage.');
}
