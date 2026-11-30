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
      if (t === 'laporan') showScreen('screen-riwayat-laporan-empty');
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

  syncNav('screen-login');
})();
