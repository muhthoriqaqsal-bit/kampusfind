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

  // ===== Laporan baru milik user (disimpan di browser) =====
  const STORAGE_KEY = 'kampusfind_laporan_saya';
  let laporanSaya = [];
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved)) laporanSaya = saved;
  } catch (_) { /* localStorage tidak tersedia: tetap pakai memori */ }

  function simpanLaporan() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(laporanSaya)); } catch (_) {}
  }

  const thumbByKategori = {
    Charger: { cls: 'thumb-charger', icon: 'i-charger' },
    Dompet: { cls: 'thumb-wallet', icon: 'i-wallet' },
    KTM: { cls: 'thumb-ktm', ktm: true },
    Lainnya: { cls: 'thumb-charger', icon: 'i-plus' }
  };

  function buatKartuLaporan(item) {
    const card = document.createElement('div');
    card.className = 'item-card static';
    card.dataset.userReport = item.id;

    const info = thumbByKategori[item.kategori] || thumbByKategori.Lainnya;
    const thumb = document.createElement('span');
    thumb.className = 'item-thumb ' + info.cls;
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
    return card;
  }

  function renderLaporanSaya() {
    const list = document.getElementById('riwayat-laporan-list');
    const head = document.getElementById('laporan-baru-head');
    const count = document.getElementById('laporan-baru-count');
    if (!list) return;

    list.querySelectorAll('[data-user-report]').forEach(el => el.remove());

    if (laporanSaya.length) {
      const frag = document.createDocumentFragment();
      laporanSaya.slice().reverse().forEach(item => frag.appendChild(buatKartuLaporan(item)));
      list.insertBefore(frag, list.firstChild);
      if (head) head.hidden = false;
      if (count) count.textContent = laporanSaya.length + ' laporan';
    } else {
      if (head) head.hidden = true;
    }
  }

  const screens = document.querySelectorAll('.screen');
  const overlay = document.getElementById('modal-overlay');
  const modalTitle = document.getElementById('modal-title');
  const modalDesc = document.getElementById('modal-desc');
  let lastScreen = 'screen-home';
  let currentScreen = 'screen-login';

  const screenNavMap = {
    'screen-home': 'home',
    'screen-search': 'lapor',
    'screen-lapor': 'lapor',
    'screen-detail-charger': 'lapor',
    'screen-detail-dompet': 'lapor',
    'screen-detail-ktm': 'lapor',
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
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      const nav = navBtn.dataset.nav;
      if (nav === 'home') showScreen('screen-home');
      if (nav === 'lapor') showScreen('screen-lapor');
      if (nav === 'riwayat') showScreen('screen-riwayat-klaim');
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

  document.querySelectorAll('.search-bar[role="button"]').forEach(el => {
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showScreen(el.dataset.target); } });
  });

  // Login
  const loginForm = document.getElementById('login-form');
  const loginErr = document.getElementById('login-error');
  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('login-id').value.trim();
    const pw = document.getElementById('login-password').value;
    if (id && pw.length >= 4) { loginErr.classList.remove('visible'); showScreen('screen-home'); }
    else { loginErr.classList.add('visible'); }
  });
  document.getElementById('toggle-password').addEventListener('click', () => {
    const inp = document.getElementById('login-password');
    inp.type = inp.type === 'password' ? 'text' : 'password';
  });

  // Lapor
  document.querySelectorAll('.segmented-btn[data-seg]').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.parentElement.querySelectorAll('.segmented-btn').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
      btn.classList.add('active'); btn.setAttribute('aria-selected', 'true');
    });
  });
  document.getElementById('photo-upload').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    document.getElementById('upload-label').textContent = f ? f.name : 'Unggah Foto Barang';
  });

  // Cek duplikat sederhana: bandingkan nama barang dengan laporan yang sudah ada
  const laporNama = document.getElementById('lapor-nama');
  const duplicateWarning = document.getElementById('duplicate-warning');
  const existingNames = Array.from(document.querySelectorAll('#search-list .item-card .item-title'))
    .map(h => h.textContent.toLowerCase().trim());
  function syncDuplicateWarning() {
    const name = (laporNama.value || '').toLowerCase().trim();
    const duplicate = !!name && existingNames.some(existing => existing.includes(name) || name.includes(existing));
    duplicateWarning.classList.toggle('visible', duplicate);
    return duplicate;
  }
  laporNama.addEventListener('input', syncDuplicateWarning);

  document.getElementById('lapor-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (syncDuplicateWarning()) { laporNama.focus(); return; }

    const statusBtn = document.querySelector('.segmented-btn[data-seg].active');
    laporanSaya.push({
      id: 'lapor-' + Date.now(),
      nama: (laporNama.value || '').trim() || 'Barang tanpa nama',
      kategori: document.getElementById('lapor-kategori').value,
      status: statusBtn ? statusBtn.dataset.seg : 'hilang',
      lokasi: (document.getElementById('lapor-lokasi').value || '').trim(),
      ciri: (document.getElementById('lapor-ciri').value || '').trim(),
      waktu: new Date().toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    });
    simpanLaporan();
    renderLaporanSaya();

    showModal('laporan');
    setTimeout(() => showScreen('screen-riwayat-laporan'), 1400);
  });

  // Claim
  document.querySelectorAll('.claim-submit').forEach(btn => {
    btn.addEventListener('click', () => { showModal('claim'); setTimeout(() => showScreen('screen-riwayat-klaim'), 1400); });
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
  document.getElementById('feedback-form').addEventListener('submit', (e) => { e.preventDefault(); showModal('feedback'); });

  // Tampilkan laporan yang sudah disimpan sejak halaman pertama dibuka
  renderLaporanSaya();
  syncNav('screen-login');
})();
