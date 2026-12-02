(() => {
  // ===== Nama & link diambil dari KAMPUSFIND_CONFIG di bagian <head> =====
  const cfg = window.KAMPUSFIND_CONFIG || {};

  // Semua elemen dengan data-text="..." mengikuti pengaturan (nama app, tagline, dll.)
  Object.keys(cfg).forEach(key => {
    if (typeof cfg[key] !== 'string') return;
    document.querySelectorAll('[data-text="' + key + '"]').forEach(el => {
      el.textContent = cfg[key];
    });
  });

  // Judul tab & meta ikut menimpa nilai awal di <head>
  function setMeta(attr, name, value) {
    if (!value) return;
    const el = document.querySelector('meta[' + attr + '="' + name + '"]');
    if (el) el.setAttribute('content', value);
  }
  if (cfg.ogTitle || cfg.appName) document.title = cfg.ogTitle || cfg.appName;
  setMeta('name', 'description', cfg.description);
  setMeta('name', 'theme-color', cfg.themeColor);
  setMeta('property', 'og:title', cfg.ogTitle || cfg.appName);
  setMeta('property', 'og:description', cfg.ogDescription || cfg.description);

  // Nama tombol navigasi bawah (data-nav-label) mengikuti cfg.nav
  Object.keys(cfg.nav || {}).forEach(key => {
    if (typeof cfg.nav[key] !== 'string') return;
    document.querySelectorAll('[data-nav-label="' + key + '"]').forEach(el => {
      el.textContent = cfg.nav[key];
    });
  });

  // ===== Sumber data: Supabase (auth per NIM) atau localStorage =====
  let db = window.supabaseClient || null;
  let userId = null;
  let profilSaya = null;
  const cfgDb = window.KAMPUSFIND_SUPABASE || {};
  const tabelLaporan = cfgDb.tabelLaporan || 'laporan';
  const tabelNotifikasi = cfgDb.tabelNotifikasi || 'notifikasi';
  const tabelProfil = cfgDb.tabelProfil || 'profil';
  const tabelFeedback = cfgDb.tabelFeedback || 'feedback';
  const bucketFoto = cfgDb.bucketFoto || 'foto-barang';

  // Email sintetis untuk Supabase Auth. Password tetap diurus Supabase Auth,
  // bukan disimpan di tabel profil.
  const EMAIL_DOMAIN = 'kampusfind.app';

  const STORAGE_KEY = 'kampusfind_laporan_saya';
  const NOTIF_KEY = 'kampusfind_notifikasi';
  const PROFIL_KEY = 'kampusfind_profil';
  const SESI_KEY = 'kampusfind_sesi_aktif';

  // semuaLaporan = feed Beranda (semua user), laporanSaya = riwayat milik user aktif
  let semuaLaporan = [];
  let laporanSaya = [];
  let semuaNotifikasi = [];
  let notifikasi = [];
  let channelRealtime = null;
  let lastScreen = 'screen-home';
  let currentScreen = 'screen-login';

  function bacaJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch (_) {
      return fallback;
    }
  }

  function tulisJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  }

  function muatLocalStorage() {
    if (db) return;
    let perluSimpanLaporan = false;
    let perluSimpanNotif = false;
    const savedLaporan = bacaJSON(STORAGE_KEY, []);
    if (Array.isArray(savedLaporan)) {
      // Laporan lama yang belum punya userId dianggap milik user yang sedang login.
      semuaLaporan = savedLaporan.map(item => {
        if (item.userId) return item;
        perluSimpanLaporan = true;
        return Object.assign({}, item, { userId: userId });
      });
    }
    const savedNotif = bacaJSON(NOTIF_KEY, []);
    if (Array.isArray(savedNotif)) {
      semuaNotifikasi = savedNotif.map(n => {
        if (n.userId) return n;
        perluSimpanNotif = true;
        return Object.assign({}, n, { userId: userId });
      });
    }
    laporanSaya = semuaLaporan.filter(item => item.userId === userId);
    notifikasi = semuaNotifikasi.filter(n => (n.userId || userId) === userId);
    if (perluSimpanLaporan) simpanLaporan();
    if (perluSimpanNotif) simpanNotifikasi();
  }

  function simpanLaporan() {
    if (db) return; // Supabase menyimpan lewat insert/update/delete per laporan
    tulisJSON(STORAGE_KEY, semuaLaporan);
  }

  function simpanNotifikasi() {
    if (db) return;
    tulisJSON(NOTIF_KEY, semuaNotifikasi);
  }

  function muatProfilLokal(nim) {
    const semuaProfil = bacaJSON(PROFIL_KEY, {});
    return semuaProfil && semuaProfil[nim] ? semuaProfil[nim] : null;
  }

  function simpanProfilLokal(profil) {
    const semuaProfil = bacaJSON(PROFIL_KEY, {});
    semuaProfil[profil.nim] = profil;
    tulisJSON(PROFIL_KEY, semuaProfil);
  }

  async function hashPassword(password) {
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      const data = new TextEncoder().encode(password);
      const digest = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    // Fallback sederhana untuk browser lama (mode lokal saja)
    let hash = 0;
    for (let i = 0; i < password.length; i++) {
      hash = ((hash << 5) - hash) + password.charCodeAt(i);
      hash |= 0;
    }
    return 'fallback-' + String(hash);
  }

  // ---- Helper Supabase ----
  function dariBarisLaporan(row) {
    return {
      id: row.id,
      nama: row.nama,
      kategori: row.kategori || 'Lainnya',
      status: row.status || 'hilang',
      lokasi: row.lokasi || '',
      ciri: row.ciri || '',
      foto: row.foto_url || '',
      penemu: row.penemu || '',
      ditemukanWaktu: row.ditemukan_waktu || '',
      userId: row.user_id || '',
      waktu: row.waktu || '',
      createdAt: row.created_at || ''
    };
  }

  function keBarisLaporan(item) {
    return {
      id: item.id,
      nama: item.nama,
      kategori: item.kategori,
      status: item.status,
      lokasi: item.lokasi,
      ciri: item.ciri,
      foto_url: item.foto || null,
      penemu: item.penemu || null,
      ditemukan_waktu: item.ditemukanWaktu || null,
      user_id: item.userId || userId || null,
      waktu: item.waktu
    };
  }

  function keBarisNotifikasi(n) {
    return {
      id: n.id,
      jenis: n.jenis,
      judul: n.judul,
      isi: n.isi,
      wa: n.wa,
      email_subject: n.emailSubject,
      email_body: n.emailBody,
      report_id: n.reportId,
      user_id: n.userId || userId || null,
      read: !!n.read,
      waktu: n.waktu
    };
  }

  function dariBarisNotifikasi(row) {
    return {
      id: row.id,
      jenis: row.jenis,
      judul: row.judul,
      isi: row.isi,
      wa: row.wa || '',
      emailSubject: row.email_subject || '',
      emailBody: row.email_body || '',
      reportId: row.report_id,
      userId: row.user_id || '',
      read: !!row.read,
      waktu: row.waktu || ''
    };
  }

  async function muatProfil() {
    if (!db || !userId) return;
    const { data, error } = await db.from(tabelProfil).select('*').eq('id', userId).limit(1);
    if (error) console.warn('[KampusFind] Gagal muat profil:', error.message);
    const row = data && data[0];
    if (row) {
      profilSaya = {
        id: row.id,
        nama: row.nama || 'Pengguna KampusFind',
        nim: row.nim || '',
        role: row.role || 'mahasiswa'
      };
    } else {
      const { data: authData } = await db.auth.getUser();
      const user = authData && authData.user;
      profilSaya = {
        id: userId,
        nama: (user && user.user_metadata && user.user_metadata.nama) || 'Pengguna KampusFind',
        nim: (user && user.user_metadata && user.user_metadata.nim) || '',
        role: 'mahasiswa'
      };
      const { error: insertError } = await db.from(tabelProfil).insert([{
        id: userId,
        nama: profilSaya.nama,
        nim: profilSaya.nim
      }]);
      if (insertError) console.warn('[KampusFind] Gagal buat profil:', insertError.message);
    }
    updateGreeting();
  }

  async function muatDariSupabase() {
    if (!db || !userId) return;
    const [semua, milikSaya, notif] = await Promise.all([
      db.from(tabelLaporan).select('*').order('created_at', { ascending: false }),
      db.from(tabelLaporan).select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      db.from(tabelNotifikasi).select('*').eq('user_id', userId).order('created_at', { ascending: false })
    ]);
    if (semua.error) console.warn('[KampusFind] Gagal muat semua laporan:', semua.error.message);
    if (milikSaya.error) console.warn('[KampusFind] Gagal muat laporan saya:', milikSaya.error.message);
    if (notif.error) console.warn('[KampusFind] Gagal muat notifikasi:', notif.error.message);
    semuaLaporan = (semua.data || []).map(dariBarisLaporan);
    laporanSaya = (milikSaya.data || []).map(dariBarisLaporan);
    notifikasi = (notif.data || []).map(dariBarisNotifikasi);
    renderBeranda();
    renderLaporanSaya();
    renderKlaimSaya();
    renderNotifikasi();
  }

  async function simpanLaporanKeSupabase(item) {
    if (!db) return;
    const { error } = await db.from(tabelLaporan).insert([keBarisLaporan(item)]);
    if (error) console.warn('[KampusFind] Gagal simpan laporan:', error.message);
  }

  async function updateLaporanDiSupabase(id, patch) {
    if (!db) return;
    const baris = {};
    if (patch.status) baris.status = patch.status;
    if (patch.penemu) baris.penemu = patch.penemu;
    if (patch.ditemukanWaktu) baris.ditemukan_waktu = patch.ditemukanWaktu;
    const { error } = await db.from(tabelLaporan).update(baris).eq('id', id);
    if (error) console.warn('[KampusFind] Gagal update laporan:', error.message);
  }

  async function hapusLaporanDiSupabase(id) {
    if (!db) return;
    const { error } = await db.from(tabelLaporan).delete().eq('id', id);
    if (error) console.warn('[KampusFind] Gagal hapus laporan:', error.message);
  }

  async function simpanNotifKeSupabase(n) {
    if (!db) return;
    const { error } = await db.from(tabelNotifikasi).insert([keBarisNotifikasi(n)]);
    if (error) console.warn('[KampusFind] Gagal simpan notifikasi:', error.message);
  }

  async function simpanFeedbackKeSupabase(fb) {
    if (!db) return;
    const { error } = await db.from(tabelFeedback).insert([{
      user_id: userId || null,
      rating: fb.rating,
      isi: fb.isi
    }]);
    if (error) console.warn('[KampusFind] Gagal simpan feedback:', error.message);
  }

  async function unggahFotoKeSupabase(file) {
    if (!db || !file) return '';
    const folder = userId || 'anon';
    const namaFile = folder + '/' + Date.now() + '-' + String(file.name || 'foto').replace(/[^a-zA-Z0-9._-]/g, '-');
    const { error } = await db.storage.from(bucketFoto).upload(namaFile, file, { upsert: true });
    if (error) {
      console.warn('[KampusFind] Gagal unggah foto:', error.message);
      return '';
    }
    return db.storage.from(bucketFoto).getPublicUrl(namaFile).data.publicUrl || '';
  }

  async function hapusFotoDiSupabase(urlFoto) {
    if (!db || !urlFoto || urlFoto.indexOf('data:') === 0) return;
    const penanda = '/object/public/' + bucketFoto + '/';
    const pos = urlFoto.indexOf(penanda);
    if (pos === -1) return;
    const namaFile = decodeURIComponent(urlFoto.slice(pos + penanda.length).split('?')[0]);
    const { error } = await db.storage.from(bucketFoto).remove([namaFile]);
    if (error) console.warn('[KampusFind] Gagal hapus foto:', error.message);
  }

  const thumbByKategori = {
    Charger: { cls: 'thumb-charger', icon: 'i-charger' },
    Dompet: { cls: 'thumb-wallet', icon: 'i-wallet' },
    KTM: { cls: 'thumb-ktm', ktm: true },
    Lainnya: { cls: 'thumb-charger', icon: 'i-plus' }
  };

  function waktuSingkat() {
    return new Date().toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function ikonHero(kategori) {
    if (kategori === 'Dompet') {
      return '<svg width="150" height="104" viewBox="0 0 150 104" aria-label="Ilustrasi dompet"><rect x="28" y="28" width="98" height="74" rx="7" fill="#78350F"/><rect x="28" y="37" width="98" height="65" rx="7" fill="none" stroke="#B45309" stroke-width="1.5"/><rect x="86" y="55" width="40" height="24" rx="4" fill="#92400E" stroke="#FDE68A"/><circle cx="118" cy="67" r="3" fill="#FDE68A"/></svg>';
    }
    if (kategori === 'KTM') {
      return '<span class="ktm-large"><span class="ktm-bar"></span><span class="ktm-photo"></span><span class="ktm-line"></span><span class="ktm-line short"></span></span><span class="blur-tag blur-tag-lg">BLUR</span>';
    }
    const icon = kategori === 'Lainnya' ? 'i-plus' : 'i-charger';
    return '<svg width="120" height="104" style="color:#1E293B"><use href="#' + icon + '"/></svg>';
  }

  // Foto hasil upload dipakai di thumbnail; tanpa foto tetap pakai ikon kategori
  function isiThumb(thumb, item, info) {
    if (item.foto) {
      const img = document.createElement('img');
      img.className = 'foto-barang';
      img.src = item.foto;
      img.alt = 'Foto ' + item.nama;
      thumb.appendChild(img);
      return;
    }
    if (info.ktm) {
      const mock = document.createElement('span');
      mock.className = 'ktm-mock';
      ['ktm-bar', 'ktm-photo', 'ktm-line', 'ktm-line short'].forEach(c => {
        const s = document.createElement('span');
        s.className = c;
        mock.appendChild(s);
      });
      const blur = document.createElement('span');
      blur.className = 'blur-tag';
      blur.textContent = 'BLUR';
      thumb.append(mock, blur);
    } else {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('width', '40');
      svg.setAttribute('height', '40');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#' + info.icon);
      svg.appendChild(use);
      thumb.appendChild(svg);
    }
  }

  function buatIsiNotif(jenis, item) {
    const ditemukan = jenis === 'ditemukan';
    const judul = ditemukan ? 'Barang ditemukan!' : 'Laporan barang hilang baru';
    const isi = ditemukan
      ? item.nama + ' sudah ditemukan oleh ' + (item.penemu || 'seorang mahasiswa') + '.'
      : item.nama + ' dilaporkan hilang di ' + (item.lokasi || 'lokasi belum diisi') + '.';
    const alamat = location.href.split('#')[0];
    const pesanWa = (ditemukan ? 'Barang sudah ditemukan: ' : 'Ada laporan barang hilang: ') + item.nama + ' — ' + isi + ' Cek detailnya di ' + alamat;
    return {
      judul, isi,
      wa: pesanWa,
      emailSubject: (ditemukan ? 'Barang ditemukan: ' : 'Laporan barang hilang: ') + item.nama,
      emailBody: isi + '\n\nDetail laporan: ' + alamat
    };
  }

  async function tambahNotif(jenis, item) {
    const isi = buatIsiNotif(jenis, item);
    // Notifikasi "ditemukan" ditujukan ke pemilik laporan (bisa beda user)
    const untukUserId = (jenis === 'ditemukan' && item.userId && item.userId !== userId)
      ? item.userId : userId;
    const n = Object.assign({
      id: 'notif-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      jenis, waktu: waktuSingkat(), reportId: item.id, userId: untukUserId, read: false
    }, isi);
    semuaNotifikasi.unshift(n);
    if (semuaNotifikasi.length > 60) semuaNotifikasi.length = 60;
    if (untukUserId === userId) {
      notifikasi.unshift(n);
      if (notifikasi.length > 30) notifikasi.length = 30;
    }
    renderNotifikasi();
    await simpanNotifKeSupabase(n);
    simpanNotifikasi();
  }

  function renderNotifikasi() {
    const list = document.getElementById('notif-list');
    const badge = document.getElementById('notif-badge');
    if (!list) return;
    const belumDibaca = notifikasi.filter(n => !n.read).length;
    if (badge) {
      badge.textContent = belumDibaca > 9 ? '9+' : String(belumDibaca);
      badge.hidden = belumDibaca === 0;
    }
    list.innerHTML = '';
    if (!notifikasi.length) {
      const empty = document.createElement('p');
      empty.className = 'notif-empty';
      empty.textContent = 'Belum ada notifikasi.';
      list.appendChild(empty);
      return;
    }
    notifikasi.forEach(n => {
      const box = document.createElement('div');
      box.className = 'notif-item' + (n.read ? '' : ' unread');

      const title = document.createElement('strong');
      title.className = 'notif-item-title';
      title.textContent = n.judul;
      const isi = document.createElement('span');
      isi.className = 'notif-item-isi';
      isi.textContent = n.isi;
      const waktu = document.createElement('span');
      waktu.className = 'notif-item-waktu';
      waktu.textContent = n.waktu;

      const actions = document.createElement('div');
      actions.className = 'notif-actions';
      const wa = document.createElement('a');
      wa.className = 'notif-link notif-link-wa';
      wa.href = 'https://wa.me/?text=' + encodeURIComponent(n.wa || '');
      wa.target = '_blank';
      wa.rel = 'noopener noreferrer';
      wa.textContent = 'WhatsApp';
      const mail = document.createElement('a');
      mail.className = 'notif-link notif-link-mail';
      mail.href = 'mailto:?subject=' + encodeURIComponent(n.emailSubject || '') + '&body=' + encodeURIComponent(n.emailBody || '');
      mail.textContent = 'Email';
      actions.append(wa, mail);

      box.append(title, isi, waktu, actions);
      list.appendChild(box);
    });
  }

  function buatKartuLaporan(item, tempat) {
    const diBeranda = tempat === 'beranda';
    const card = document.createElement(diBeranda ? 'button' : 'div');
    card.className = 'item-card' + (diBeranda ? '' : ' static');
    if (diBeranda) card.type = 'button';
    card.dataset.userReport = item.id;
    card.dataset.reportId = item.id;

    const info = thumbByKategori[item.kategori] || thumbByKategori.Lainnya;
    const thumb = document.createElement('span');
    thumb.className = 'item-thumb ' + info.cls;
    isiThumb(thumb, item, info);

    const body = document.createElement('span');
    body.className = 'item-body';

    const badge = document.createElement('span');
    badge.className = 'badge ' + (item.status === 'ditemukan' ? 'badge-found' : 'badge-lost');
    badge.textContent = item.status === 'ditemukan' ? 'DITEMUKAN' : 'HILANG';

    const title = document.createElement('strong');
    title.className = 'item-title';
    title.textContent = item.nama;

    const meta = document.createElement('span');
    meta.className = 'item-meta';
    meta.textContent = (item.lokasi || 'Lokasi tidak diisi') + ' • ' + item.waktu;

    body.append(badge, title, meta);
    card.append(thumb, body);

    if (!diBeranda) {
      const hapus = document.createElement('button');
      hapus.type = 'button';
      hapus.className = 'btn btn-outline delete-btn';
      hapus.dataset.hapusId = item.id;
      hapus.textContent = 'Hapus';
      card.appendChild(hapus);
    }
    return card;
  }

  function waktuLaporan(item) {
    if (item.createdAt) {
      const t = new Date(item.createdAt).getTime();
      if (!isNaN(t)) return t;
    }
    const cocok = String(item.id || '').match(/^lapor-(\d+)/);
    return cocok ? Number(cocok[1]) : 0;
  }

  function urutkanTerbaru(daftar) {
    return daftar.slice().sort((a, b) => waktuLaporan(b) - waktuLaporan(a));
  }

  function renderBeranda() {
    const list = document.getElementById('home-laporan-list');
    const count = document.getElementById('home-laporan-count');
    if (!list) return;
    list.querySelectorAll('[data-user-report]').forEach(el => el.remove());
    if (semuaLaporan.length) {
      const frag = document.createDocumentFragment();
      urutkanTerbaru(semuaLaporan).forEach(item => frag.appendChild(buatKartuLaporan(item, 'beranda')));
      list.insertBefore(frag, list.firstChild);
    }
    if (count) count.textContent = (3 + semuaLaporan.length) + ' barang';
  }

  function renderLaporanSaya() {
    const list = document.getElementById('riwayat-laporan-list');
    const head = document.getElementById('laporan-baru-head');
    const count = document.getElementById('laporan-baru-count');
    if (!list) return;

    list.querySelectorAll('[data-user-report]').forEach(el => el.remove());

    if (laporanSaya.length) {
      const frag = document.createDocumentFragment();
      urutkanTerbaru(laporanSaya).forEach(item => frag.appendChild(buatKartuLaporan(item, 'riwayat')));
      list.insertBefore(frag, list.firstChild);
      if (head) head.hidden = false;
      if (count) count.textContent = laporanSaya.length + ' laporan';
    } else {
      if (head) head.hidden = true;
      // Kalau laporan terakhir dihapus / hilang saat layar riwayat terbuka,
      // pindahkan ke tampilan kosong supaya tidak ada halaman daftar kosong.
      if (currentScreen === 'screen-riwayat-laporan') showScreen('screen-riwayat-laporan-empty');
    }
  }

  function renderKlaimSaya() {
    const list = document.getElementById('klaim-saya-list');
    const empty = document.getElementById('klaim-saya-empty');
    if (!list) return;
    const sudahDitemukan = urutkanTerbaru(laporanSaya.filter(item => item.status === 'ditemukan'));
    list.innerHTML = '';
    if (!sudahDitemukan.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    sudahDitemukan.forEach(item => {
      const card = document.createElement('div');
      card.className = 'claim-status-card';

      const pill = document.createElement('span');
      pill.className = 'status-pill';
      pill.innerHTML = '<svg width="12" height="12"><use href="#i-check"/></svg> BARANG SUDAH DITEMUKAN';

      const title = document.createElement('h2');
      title.textContent = item.nama;

      const loc = document.createElement('p');
      loc.className = 'location approved';
      loc.innerHTML = '<svg width="13" height="13"><use href="#i-pin"/></svg> ';
      loc.appendChild(document.createTextNode(item.lokasi || 'Lokasi tidak diisi'));

      const msg = document.createElement('p');
      msg.className = 'success-message';
      msg.textContent = 'Ditemukan oleh ' + (item.penemu || 'seorang mahasiswa') + ' pada ' + (item.ditemukanWaktu || item.waktu);

      card.append(pill, title, loc, msg);
      list.appendChild(card);
    });
  }

  let currentReportId = null;

  function bukaDetailLaporan(id) {
    const item = laporanSaya.find(x => x.id === id) || semuaLaporan.find(x => x.id === id);
    if (!item) return;
    currentReportId = id;
    const hero = document.getElementById('user-detail-hero');
    hero.innerHTML = '';
    if (item.foto) {
      const fotoDetail = document.createElement('img');
      fotoDetail.className = 'foto-detail';
      fotoDetail.src = item.foto;
      fotoDetail.alt = 'Foto ' + item.nama;
      hero.appendChild(fotoDetail);
    } else {
      hero.innerHTML = ikonHero(item.kategori);
    }

    const milikSendiri = item.userId === userId;
    const badge = document.getElementById('user-detail-badge');
    badge.textContent = item.status === 'ditemukan' ? 'DITEMUKAN' : 'HILANG';
    badge.className = 'badge ' + (item.status === 'ditemukan' ? 'badge-found' : 'badge-lost');
    document.getElementById('user-detail-nama').textContent = item.nama;
    document.getElementById('user-detail-lokasi').textContent = item.lokasi || 'Lokasi tidak diisi';
    document.getElementById('user-detail-waktu').textContent = 'Dilaporkan ' + item.waktu + ' • Kategori: ' + (item.kategori || 'Lainnya');
    document.getElementById('user-detail-ciri').textContent = milikSendiri
      ? (item.ciri ? 'Ciri khusus: ' + item.ciri + ' (hanya pemilik yang melihat detail ini).' : 'Ciri khusus tidak diisi.')
      : 'Ciri khusus disembunyikan sampai klaim diverifikasi.';

    const hapusBtn = document.getElementById('user-detail-hapus');
    if (hapusBtn) hapusBtn.hidden = !milikSendiri;

    const foundBtn = document.getElementById('user-detail-found');
    if (item.status === 'ditemukan') {
      document.getElementById('user-detail-cta-title').textContent = 'Status: Sudah Ditemukan';
      document.getElementById('user-detail-penemu').textContent = 'Ditemukan oleh ' + (item.penemu || 'seorang mahasiswa') + ' pada ' + (item.ditemukanWaktu || item.waktu) + '.';
      foundBtn.textContent = 'Barang Sudah Ditemukan';
      foundBtn.disabled = true;
    } else {
      document.getElementById('user-detail-cta-title').textContent = 'Anda menemukan barang ini?';
      document.getElementById('user-detail-penemu').textContent = 'Klik tombol berikut untuk memberi tahu pemilik bahwa barang sudah ditemukan.';
      foundBtn.textContent = 'Saya Menemukan Barang Ini';
      foundBtn.disabled = false;
    }
    showScreen('screen-detail-laporan');
  }

  function namaLengkapPenemu() {
    const nama = (profilSaya && profilSaya.nama) ? profilSaya.nama : 'Pengguna';
    const nim = (profilSaya && profilSaya.nim) ? ' (' + profilSaya.nim + ')' : '';
    return nama + nim;
  }

  async function tandaiDitemukan(id) {
    const item = laporanSaya.find(x => x.id === id) || semuaLaporan.find(x => x.id === id);
    if (!item || item.status === 'ditemukan') return;
    const penemu = namaLengkapPenemu();
    const waktu = waktuSingkat();
    item.status = 'ditemukan';
    item.penemu = penemu;
    item.ditemukanWaktu = waktu;
    const itemSemua = semuaLaporan.find(x => x.id === id);
    if (itemSemua && itemSemua !== item) {
      itemSemua.status = 'ditemukan';
      itemSemua.penemu = penemu;
      itemSemua.ditemukanWaktu = waktu;
    }
    renderBeranda();
    renderLaporanSaya();
    renderKlaimSaya();
    if (currentReportId === id) bukaDetailLaporan(id);
    showModal('ditemukan');
    await updateLaporanDiSupabase(id, {
      status: 'ditemukan', penemu: penemu, ditemukanWaktu: waktu
    });
    await tambahNotif('ditemukan', item);
    simpanLaporan();
  }

  async function hapusLaporan(id) {
    if (!window.confirm('Hapus laporan ini dari riwayat?')) return;
    const itemFoto = (semuaLaporan.find(x => x.id === id) || {}).foto || '';
    semuaLaporan = semuaLaporan.filter(x => x.id !== id);
    laporanSaya = laporanSaya.filter(x => x.id !== id);
    semuaNotifikasi = semuaNotifikasi.filter(n => n.reportId !== id);
    notifikasi = notifikasi.filter(n => n.reportId !== id);
    renderBeranda();
    renderLaporanSaya();
    renderKlaimSaya();
    renderNotifikasi();
    if (currentReportId === id) {
      currentReportId = null;
      showScreen(laporanSaya.length ? 'screen-riwayat-laporan' : 'screen-riwayat-laporan-empty');
    }
    showModal('hapus');
    await hapusFotoDiSupabase(itemFoto);
    await hapusLaporanDiSupabase(id);
    simpanLaporan();
    simpanNotifikasi();
  }

  const screens = document.querySelectorAll('.screen');
  const overlay = document.getElementById('modal-overlay');
  const modalTitle = document.getElementById('modal-title');
  const modalDesc = document.getElementById('modal-desc');
  const screenNavMap = {
    'screen-home': 'home',
    'screen-search': 'lapor',
    'screen-lapor': 'lapor',
    'screen-detail-charger': 'lapor',
    'screen-detail-dompet': 'lapor',
    'screen-detail-ktm': 'lapor',
    'screen-detail-laporan': 'lapor',
    'screen-riwayat-klaim': 'riwayat',
    'screen-riwayat-laporan-empty': 'riwayat',
    'screen-riwayat-laporan': 'riwayat',
    'screen-feedback': 'feedback',
  };

  function showScreen(id) {
    if (!id || !document.getElementById(id)) return;
    if (currentScreen && currentScreen !== id && currentScreen !== 'screen-login') lastScreen = currentScreen;
    screens.forEach(s => s.classList.toggle('active', s.id === id));
    currentScreen = id;
    syncNav(id);
    document.querySelector('.app-shell').scrollTop = 0;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function syncNav(screenId) {
    const active = screenNavMap[screenId];
    document.querySelectorAll('.bottom-nav').forEach(nav => {
      nav.querySelectorAll('.nav-item[data-nav]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.nav === active);
      });
    });
  }

  function showModal(type) {
    const content = {
      claim: { title: 'Klaim Berhasil Dikirim', desc: 'Klaim anda segera kami tinjau' },
      laporan: { title: 'Laporan Berhasil Dikirim', desc: 'Laporan anda segera kami tinjau' },
      ditemukan: { title: 'Barang Ditandai Ditemukan', desc: 'Pemilik mendapat notifikasi. Buka lonceng notifikasi untuk kirim WA/email.' },
      hapus: { title: 'Laporan Dihapus', desc: 'Laporan sudah dihapus dari riwayat Anda.' },
      feedback: { title: 'Feedback Berhasil Dikirim', desc: 'Terimakasih' },
    }[type] || { title: 'Berhasil', desc: '' };
    modalTitle.textContent = content.title;
    modalDesc.textContent = content.desc;
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    clearTimeout(showModal.timer);
    showModal.timer = setTimeout(hideModal, 1600);
  }
  function hideModal() {
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
  }
  overlay.addEventListener('click', (e) => { if (e.target === overlay) hideModal(); });

  document.addEventListener('click', (e) => {
    const hapusBtn = e.target.closest('[data-hapus-id]');
    if (hapusBtn) {
      e.preventDefault(); e.stopPropagation();
      hapusLaporan(hapusBtn.dataset.hapusId);
      return;
    }
    const reportEl = e.target.closest('[data-report-id]');
    if (reportEl) {
      e.preventDefault();
      bukaDetailLaporan(reportEl.dataset.reportId);
      return;
    }
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      const nav = navBtn.dataset.nav;
      if (nav === 'home') showScreen('screen-home');
      if (nav === 'lapor') showScreen('screen-lapor');
      if (nav === 'riwayat') {
        showScreen(laporanSaya.length ? 'screen-riwayat-laporan' : 'screen-riwayat-laporan-empty');
      }
      if (nav === 'feedback') showScreen('screen-feedback');
      return;
    }
    const targetBtn = e.target.closest('[data-target]');
    if (targetBtn) { e.preventDefault(); showScreen(targetBtn.dataset.target); return; }
    if (e.target.closest('[data-back]')) {
      const fb = lastScreen && lastScreen !== currentScreen ? lastScreen : 'screen-home';
      showScreen(fb);
    }
  });

  // Buka/tutup panel notifikasi; tandai semua sudah dibaca saat dibuka
  const notifPanel = document.getElementById('notif-panel');
  const notifBtn = document.getElementById('notif-btn');
  notifBtn.addEventListener('click', async () => {
    const akanDibuka = notifPanel.hidden;
    notifPanel.hidden = !akanDibuka;
    notifBtn.setAttribute('aria-expanded', String(akanDibuka));
    if (akanDibuka) {
      notifikasi.forEach(n => { n.read = true; });
      semuaNotifikasi.forEach(n => {
        if (notifikasi.some(x => x.id === n.id)) n.read = true;
      });
      renderNotifikasi();
      if (db) {
        await Promise.all(notifikasi.map(n =>
          db.from(tabelNotifikasi).update({ read: true }).eq('id', n.id)
        ));
      } else {
        simpanNotifikasi();
      }
    }
  });
  document.getElementById('notif-close').addEventListener('click', () => {
    notifPanel.hidden = true;
    notifBtn.setAttribute('aria-expanded', 'false');
  });

  document.querySelectorAll('.search-bar[role="button"]').forEach(el => {
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showScreen(el.dataset.target); } });
  });

  // ===== Login / Logout =====
  function updateGreeting() {
    const el = document.getElementById('header-user');
    if (!el) return;
    const nama = (profilSaya && profilSaya.nama) ? profilSaya.nama : 'Pengguna';
    const nim = (profilSaya && profilSaya.nim) ? ' (' + profilSaya.nim + ')' : '';
    el.textContent = 'Halo, ' + nama + nim;
  }

  function tampilkanErrorLogin(pesan) {
    const box = document.getElementById('login-error');
    const text = document.getElementById('login-error-text');
    if (text) text.textContent = pesan;
    if (box) box.classList.add('visible');
  }

  function sembunyikanErrorLogin() {
    const box = document.getElementById('login-error');
    if (box) box.classList.remove('visible');
  }

  const loginForm = document.getElementById('login-form');
  const loginSubmit = document.getElementById('login-submit');
  const loginSubmitHTML = loginSubmit ? loginSubmit.innerHTML : 'Masuk Sekarang';

  function setLoginLoading(aktif) {
    if (!loginSubmit) return;
    loginSubmit.disabled = aktif;
    loginSubmit.innerHTML = aktif ? 'Memproses...' : loginSubmitHTML;
  }

  async function cekNimTerdaftar(nim) {
    // Fungsi SQL nim_terdaftar() hanya mengembalikan boolean.
    const { data, error } = await db.rpc('nim_terdaftar', { nim_input: nim });
    if (error) throw new Error('RPC nim_terdaftar gagal: ' + error.message);
    return !!data;
  }

  async function setelahLoginSupabase(session, nama, nim) {
    if (!session || !session.user) {
      throw new Error('Sesi login tidak ditemukan. Coba lagi.');
    }
    userId = session.user.id;
    // Nama & NIM yang diisi saat login disimpan ke tabel profil di Supabase.
    if (nama) {
      const { error } = await db.from(tabelProfil).upsert({
        id: userId,
        nama: nama,
        nim: nim || null
      }, { onConflict: 'id' });
      if (error) console.warn('[KampusFind] Gagal simpan profil:', error.message);
    }
    const statusEl = document.getElementById('data-status');
    if (statusEl) {
      statusEl.textContent = 'Tersambung Supabase';
      statusEl.classList.add('ok');
    }
    await muatProfil();
    await muatDariSupabase();
    pasangRealtime();
    showScreen('screen-home');
  }

  function pesanAuthError(error) {
    const pesan = String((error && error.message) || '').toLowerCase();
    if (pesan.includes('rate limit') || pesan.includes('too many')) {
      return 'Batas kirim email Supabase tercapai. Matikan "Confirm email" di Authentication → Providers → Email, tunggu beberapa menit, lalu coba lagi.';
    }
    if (pesan.includes('not confirmed') || pesan.includes('email not confirmed')) {
      return 'Email akun belum dikonfirmasi. Matikan "Confirm email" di Supabase, atau konfirmasi user di Authentication → Users.';
    }
    if (pesan.includes('invalid login') || pesan.includes('invalid credentials') || pesan.includes('invalid password')) {
      return 'NIM/NIDN atau kata sandi salah.';
    }
    return (error && error.message) || 'Login gagal. Coba lagi.';
  }

  async function loginDenganSupabase(nama, nim, pw) {
    if (!nama) throw new Error('Nama lengkap wajib diisi.');

    const nimEmail = nim.replace(/[^a-zA-Z0-9._-]/g, '');
    const email = nimEmail + '@' + EMAIL_DOMAIN;
    let terdaftar = null;

    try {
      terdaftar = await cekNimTerdaftar(nim);
    } catch (err) {
      // Kalau fungsi SQL belum dipasang, coba langsung login lalu daftar.
      console.warn('[KampusFind] Cek NIM via RPC gagal, fallback ke alur login/daftar:', err.message);
    }

    if (terdaftar === true) {
      const { data, error } = await db.auth.signInWithPassword({ email, password: pw });
      if (error) throw new Error(pesanAuthError(error));
      await setelahLoginSupabase(data.session, nama, nim);
      return;
    }

    // Kalau RPC tidak tersedia, coba masuk dulu sebelum membuat akun baru.
    if (terdaftar === null) {
      const { data: cobaMasuk, error: cobaMasukError } = await db.auth.signInWithPassword({ email, password: pw });
      if (!cobaMasukError && cobaMasuk.session) {
        await setelahLoginSupabase(cobaMasuk.session, nama, nim);
        return;
      }
    }

    const { data: signUpData, error: signUpError } = await db.auth.signUp({
      email,
      password: pw,
      options: { data: { nama, nim } }
    });

    if (signUpError) {
      // Coba masuk dulu: akun bisa saja sudah ada, atau pendaftaran gagal
      // hanya karena batas kirim email Supabase.
      const { data: signInData, error: signInError } = await db.auth.signInWithPassword({ email, password: pw });
      if (!signInError && signInData.session) {
        await setelahLoginSupabase(signInData.session, nama, nim);
        return;
      }
      const pesan = String(signUpError.message || '').toLowerCase();
      if (pesan.includes('already') || pesan.includes('registered') || pesan.includes('exists')) {
        throw new Error('NIM/NIDN atau kata sandi salah.');
      }
      throw new Error(pesanAuthError(signUpError));
    }

    if (!signUpData.session) {
      // Supabase menyamarkan akun yang sudah ada: user.identities kosong.
      const akunSudahAda = signUpData.user && Array.isArray(signUpData.user.identities)
        && signUpData.user.identities.length === 0;
      if (akunSudahAda) {
        const { data: signInData, error: signInError } = await db.auth.signInWithPassword({ email, password: pw });
        if (signInError) throw new Error(pesanAuthError(signInError));
        await setelahLoginSupabase(signInData.session, nama, nim);
        return;
      }
      throw new Error('Akun dibuat, tetapi email konfirmasi masih aktif. Nonaktifkan "Confirm email" di Supabase Authentication → Providers → Email, lalu masuk lagi.');
    }

    await setelahLoginSupabase(signUpData.session, nama, nim);
  }

  async function loginLokal(nama, nim, pw) {
    const hash = await hashPassword(pw);
    const profilTersimpan = muatProfilLokal(nim);

    if (profilTersimpan) {
      if (profilTersimpan.passwordHash !== hash) {
        throw new Error('NIM/NIDN atau kata sandi salah.');
      }
      // Nama yang diisi saat login dipakai dan disimpan.
      profilSaya = Object.assign({}, profilTersimpan, { nama: nama });
      simpanProfilLokal(profilSaya);
    } else {
      profilSaya = {
        id: 'local-' + nim,
        nama: nama,
        nim: nim,
        passwordHash: hash
      };
      simpanProfilLokal(profilSaya);
    }

    userId = profilSaya.id;
    updateGreeting();
    muatLocalStorage();
    renderBeranda();
    renderLaporanSaya();
    renderKlaimSaya();
    renderNotifikasi();
    showScreen('screen-home');
  }

  async function prosesLogin(e) {
    e.preventDefault();
    sembunyikanErrorLogin();
    const nama = (document.getElementById('login-nama').value || '').trim();
    const nim = (document.getElementById('login-id').value || '').trim();
    const pw = document.getElementById('login-password').value || '';

    if (!nama) { tampilkanErrorLogin('Nama lengkap wajib diisi.'); return; }
    if (!nim) { tampilkanErrorLogin('NIM/NIDN wajib diisi.'); return; }
    if (!/^[a-zA-Z0-9._-]+$/.test(nim)) {
      tampilkanErrorLogin('NIM/NIDN hanya boleh berisi huruf, angka, titik, garis bawah, atau strip.');
      return;
    }
    if (pw.length < 6) { tampilkanErrorLogin('Kata sandi minimal 6 karakter.'); return; }

    setLoginLoading(true);
    try {
      if (db) {
        await loginDenganSupabase(nama, nim, pw);
      } else {
        await loginLokal(nama, nim, pw);
      }
    } catch (err) {
      console.warn('[KampusFind] Login gagal:', err);
      tampilkanErrorLogin((err && err.message) || 'Login gagal. Coba lagi.');
    } finally {
      setLoginLoading(false);
    }
  }

  async function logout() {
    if (db) {
      try { await db.auth.signOut(); } catch (_) {}
      if (channelRealtime) {
        try { db.removeChannel(channelRealtime); } catch (_) {}
        channelRealtime = null;
      }
    } else {
      try { localStorage.removeItem(SESI_KEY); } catch (_) {}
    }
    userId = null;
    profilSaya = null;
    semuaLaporan = [];
    laporanSaya = [];
    semuaNotifikasi = [];
    notifikasi = [];
    const statusEl = document.getElementById('data-status');
    if (statusEl) {
      statusEl.textContent = db ? 'Tersambung Supabase' : 'Mode lokal — data belum tersinkron';
      statusEl.classList.remove('ok');
    }
    updateGreeting();
    renderBeranda();
    renderLaporanSaya();
    renderKlaimSaya();
    renderNotifikasi();
    const panel = document.getElementById('notif-panel');
    const bell = document.getElementById('notif-btn');
    if (panel) panel.hidden = true;
    if (bell) bell.setAttribute('aria-expanded', 'false');
    sembunyikanErrorLogin();
    const form = document.getElementById('login-form');
    if (form) form.reset();
    showScreen('screen-login');
  }

  loginForm.addEventListener('submit', prosesLogin);
  document.getElementById('toggle-password').addEventListener('click', () => {
    const inp = document.getElementById('login-password');
    inp.type = inp.type === 'password' ? 'text' : 'password';
  });
  document.getElementById('logout-btn').addEventListener('click', logout);

  // ===== Realtime (Supabase) =====
  function pasangRealtime() {
    if (!db || !userId || channelRealtime) return;
    let timerMuatUlang = null;
    function jadwalMuatUlang() {
      clearTimeout(timerMuatUlang);
      timerMuatUlang = setTimeout(muatDariSupabase, 250);
    }
    channelRealtime = db.channel('kampusfind-perubahan-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: tabelLaporan }, jadwalMuatUlang)
      .on('postgres_changes', { event: '*', schema: 'public', table: tabelNotifikasi }, jadwalMuatUlang)
      .subscribe();
  }

  // ===== Form Lapor =====
  document.querySelectorAll('.segmented-btn[data-seg]').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.parentElement.querySelectorAll('.segmented-btn').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
      btn.classList.add('active'); btn.setAttribute('aria-selected', 'true');
    });
  });

  // Foto: data URL untuk pratinjau/localStorage, File asli untuk diunggah ke Supabase Storage
  let fotoSementara = '';
  let fotoFileSementara = null;
  const photoInput = document.getElementById('photo-upload');
  const uploadLabel = document.getElementById('upload-label');
  const uploadPreview = document.getElementById('upload-preview');
  const kirimLaporanBtn = document.querySelector('#lapor-form button[type="submit"]');

  function kompresGambar(file, selesai) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 720;
        let w = img.width || max;
        let h = img.height || max;
        if (w > max || h > max) {
          const skala = max / Math.max(w, h);
          w = Math.round(w * skala);
          h = Math.round(h * skala);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        let hasil;
        try { hasil = canvas.toDataURL('image/jpeg', 0.7); } catch (_) { hasil = String(reader.result || ''); }
        selesai(hasil);
      };
      img.onerror = () => selesai(String(reader.result || ''));
      img.src = reader.result;
    };
    reader.onerror = () => selesai('');
    reader.readAsDataURL(file);
  }

  photoInput.addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    fotoSementara = '';
    fotoFileSementara = f || null;
    uploadPreview.hidden = true;
    uploadPreview.removeAttribute('src');
    uploadLabel.textContent = f ? f.name : 'Unggah Foto Barang';
    if (!f) return;
    kirimLaporanBtn.disabled = true;
    kompresGambar(f, (dataUrl) => {
      fotoSementara = dataUrl || '';
      if (dataUrl) {
        uploadPreview.src = dataUrl;
        uploadPreview.hidden = false;
      }
      kirimLaporanBtn.disabled = false;
    });
  });

  // Cek duplikat sederhana: bandingkan nama barang dengan laporan yang sudah ada
  const laporNama = document.getElementById('lapor-nama');
  const duplicateWarning = document.getElementById('duplicate-warning');
  const existingNames = Array.from(document.querySelectorAll('#search-list .item-card .item-title'))
    .map(h => h.textContent.toLowerCase().trim());
  function syncDuplicateWarning() {
    const name = (laporNama.value || '').toLowerCase().trim();
    const namaLaporan = semuaLaporan
      .map(item => String(item.nama || '').toLowerCase().trim())
      .filter(Boolean);
    const duplicate = !!name && (existingNames.some(existing => existing.includes(name) || name.includes(existing)) ||
      namaLaporan.some(existing => existing.includes(name) || name.includes(existing)));
    duplicateWarning.classList.toggle('visible', duplicate);
    return duplicate;
  }
  laporNama.addEventListener('input', syncDuplicateWarning);

  document.getElementById('lapor-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (syncDuplicateWarning()) { laporNama.focus(); return; }

    kirimLaporanBtn.disabled = true;
    try {
      const statusBtn = document.querySelector('.segmented-btn[data-seg].active');
      const laporanBaru = {
        id: 'lapor-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        nama: (laporNama.value || '').trim() || 'Barang tanpa nama',
        kategori: document.getElementById('lapor-kategori').value,
        status: statusBtn ? statusBtn.dataset.seg : 'hilang',
        lokasi: (document.getElementById('lapor-lokasi').value || '').trim(),
        ciri: (document.getElementById('lapor-ciri').value || '').trim(),
        foto: fotoSementara,
        userId: userId,
        waktu: waktuSingkat(),
        createdAt: new Date().toISOString()
      };

      // Di Supabase, foto diunggah ke Storage dan yang disimpan adalah URL-nya
      if (db && fotoFileSementara) {
        const urlFoto = await unggahFotoKeSupabase(fotoFileSementara);
        if (urlFoto) laporanBaru.foto = urlFoto;
      }

      laporanSaya.push(laporanBaru);
      semuaLaporan.push(laporanBaru);
      renderBeranda();
      renderLaporanSaya();
      renderKlaimSaya();

      await simpanLaporanKeSupabase(laporanBaru);
      await tambahNotif(laporanBaru.status === 'ditemukan' ? 'ditemukan' : 'hilang', laporanBaru);
      simpanLaporan();

      // Foto habis dipakai, kosongkan untuk laporan berikutnya
      fotoSementara = '';
      fotoFileSementara = null;
      photoInput.value = '';
      uploadLabel.textContent = 'Unggah Foto Barang';
      uploadPreview.hidden = true;
      uploadPreview.removeAttribute('src');

      showModal('laporan');
      setTimeout(() => showScreen('screen-riwayat-laporan'), 1400);
    } finally {
      kirimLaporanBtn.disabled = false;
    }
  });

  // Claim
  document.querySelectorAll('.claim-submit').forEach(btn => {
    btn.addEventListener('click', () => { showModal('claim'); setTimeout(() => showScreen('screen-riwayat-klaim'), 1400); });
  });

  // Detail laporan user: tandai ditemukan & hapus
  document.getElementById('user-detail-found').addEventListener('click', () => {
    if (currentReportId) tandaiDitemukan(currentReportId);
  });
  document.getElementById('user-detail-hapus').addEventListener('click', () => {
    if (currentReportId) hapusLaporan(currentReportId);
  });

  // Search filter
  const searchInput = document.getElementById('search-input');
  const searchChips = document.querySelectorAll('#search-chips .chip');
  let activeFilter = 'all';
  function applySearch() {
    const q = (searchInput.value || '').toLowerCase().trim();
    document.querySelectorAll('#search-list .item-card').forEach(card => {
      const cat = card.dataset.category;
      const text = card.textContent.toLowerCase();
      const okFilter = activeFilter === 'all' || cat === activeFilter;
      const okQ = !q || text.includes(q);
      card.style.display = okFilter && okQ ? '' : 'none';
    });
  }
  searchChips.forEach(chip => chip.addEventListener('click', () => {
    searchChips.forEach(c => c.classList.remove('active')); chip.classList.add('active');
    activeFilter = chip.dataset.filter; applySearch();
  }));
  searchInput.addEventListener('input', applySearch);

  // Riwayat tabs
  document.querySelectorAll('[data-riwayat]').forEach(btn => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.riwayat;
      if (t === 'klaim') showScreen('screen-riwayat-klaim');
      if (t === 'laporan') {
        showScreen(laporanSaya.length ? 'screen-riwayat-laporan' : 'screen-riwayat-laporan-empty');
      }
    });
  });

  // Feedback
  const stars = document.querySelectorAll('#star-rating .star');
  let rating = 4;
  function paintStars(n) { stars.forEach(s => s.classList.toggle('filled', Number(s.dataset.star) <= n)); }
  stars.forEach(s => {
    s.addEventListener('click', () => { rating = Number(s.dataset.star); paintStars(rating); });
    s.addEventListener('mouseenter', () => paintStars(Number(s.dataset.star)));
  });
  document.getElementById('star-rating').addEventListener('mouseleave', () => paintStars(rating));
  document.getElementById('feedback-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fb = {
      id: 'fb-' + Date.now(),
      rating: rating,
      isi: (document.getElementById('feedback-isi').value || '').trim() || 'Tanpa kritik/saran',
      waktu: waktuSingkat(),
      userId: userId || null
    };
    await simpanFeedbackKeSupabase(fb);
    if (!db) {
      try {
        const arr = JSON.parse(localStorage.getItem('kampusfind_feedback_saya') || '[]');
        arr.unshift(fb);
        localStorage.setItem('kampusfind_feedback_saya', JSON.stringify(arr));
      } catch (_) {}
    }
    showModal('feedback');
  });

  // ===== Mulai aplikasi =====
  async function mulai() {
    syncNav('screen-login');
    updateGreeting();
    renderNotifikasi();

    // Selalu mulai dari halaman login: sesi lama tidak boleh langsung
    // membuka Beranda sebelum nama, NIM, dan kata sandi diisi.
    userId = null;
    profilSaya = null;
    semuaLaporan = [];
    laporanSaya = [];
    semuaNotifikasi = [];
    notifikasi = [];
    try { localStorage.removeItem(SESI_KEY); } catch (_) {}
    try {
      // Bersihkan sesi Supabase lama yang sempat tersimpan di browser.
      Object.keys(localStorage).forEach(key => {
        if (/^sb-.*-auth-token/.test(key)) localStorage.removeItem(key);
      });
    } catch (_) {}
    showScreen('screen-login');
  }

  mulai();
})();
