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

  // ===== Notifikasi in-app (bisa diteruskan ke WhatsApp / email) =====
  const NOTIF_KEY = 'kampusfind_notifikasi';
  let notifikasi = [];
  try {
    const savedNotif = JSON.parse(localStorage.getItem(NOTIF_KEY));
    if (Array.isArray(savedNotif)) notifikasi = savedNotif;
  } catch (_) {}
  function simpanNotifikasi() {
    try { localStorage.setItem(NOTIF_KEY, JSON.stringify(notifikasi)); } catch (_) {}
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

  function tambahNotif(jenis, item) {
    const isi = buatIsiNotif(jenis, item);
    notifikasi.unshift(Object.assign({
      id: 'notif-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      jenis, waktu: waktuSingkat(), reportId: item.id, read: false
    }, isi));
    if (notifikasi.length > 30) notifikasi.length = 30;
    simpanNotifikasi();
    renderNotifikasi();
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

  function renderBeranda() {
    const list = document.getElementById('home-laporan-list');
    const count = document.getElementById('home-laporan-count');
    if (!list) return;
    list.querySelectorAll('[data-user-report]').forEach(el => el.remove());
    if (laporanSaya.length) {
      const frag = document.createDocumentFragment();
      laporanSaya.slice().reverse().forEach(item => frag.appendChild(buatKartuLaporan(item, 'beranda')));
      list.insertBefore(frag, list.firstChild);
    }
    if (count) count.textContent = (3 + laporanSaya.length) + ' barang';
  }

  function renderLaporanSaya() {
    const list = document.getElementById('riwayat-laporan-list');
    const head = document.getElementById('laporan-baru-head');
    const count = document.getElementById('laporan-baru-count');
    if (!list) return;

    list.querySelectorAll('[data-user-report]').forEach(el => el.remove());

    if (laporanSaya.length) {
      const frag = document.createDocumentFragment();
      laporanSaya.slice().reverse().forEach(item => frag.appendChild(buatKartuLaporan(item, 'riwayat')));
      list.insertBefore(frag, list.firstChild);
      if (head) head.hidden = false;
      if (count) count.textContent = laporanSaya.length + ' laporan';
    } else {
      if (head) head.hidden = true;
    }
  }

  let currentReportId = null;

  function bukaDetailLaporan(id) {
    const item = laporanSaya.find(x => x.id === id);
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

    const badge = document.getElementById('user-detail-badge');
    badge.textContent = item.status === 'ditemukan' ? 'DITEMUKAN' : 'HILANG';
    badge.className = 'badge ' + (item.status === 'ditemukan' ? 'badge-found' : 'badge-lost');
    document.getElementById('user-detail-nama').textContent = item.nama;
    document.getElementById('user-detail-lokasi').textContent = item.lokasi || 'Lokasi tidak diisi';
    document.getElementById('user-detail-waktu').textContent = 'Dilaporkan ' + item.waktu + ' • Kategori: ' + (item.kategori || 'Lainnya');
    document.getElementById('user-detail-ciri').textContent = item.ciri
      ? 'Ciri khusus: ' + item.ciri + ' (hanya pemilik yang melihat detail ini).'
      : 'Ciri khusus tidak diisi.';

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

  function tandaiDitemukan(id) {
    const item = laporanSaya.find(x => x.id === id);
    if (!item || item.status === 'ditemukan') return;
    item.status = 'ditemukan';
    item.penemu = 'Andi (2025150065)';
    item.ditemukanWaktu = waktuSingkat();
    simpanLaporan();
    tambahNotif('ditemukan', item);
    renderBeranda();
    renderLaporanSaya();
    if (currentReportId === id) bukaDetailLaporan(id);
    showModal('ditemukan');
  }

  function hapusLaporan(id) {
    if (!window.confirm('Hapus laporan ini dari riwayat?')) return;
    laporanSaya = laporanSaya.filter(x => x.id !== id);
    notifikasi = notifikasi.filter(n => n.reportId !== id);
    simpanLaporan();
    simpanNotifikasi();
    renderBeranda();
    renderLaporanSaya();
    renderNotifikasi();
    if (currentReportId === id) {
      currentReportId = null;
      showScreen('screen-riwayat-laporan');
    }
    showModal('hapus');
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

  // Buka/tutup panel notifikasi; tandai semua sudah dibaca saat dibuka
  const notifPanel = document.getElementById('notif-panel');
  const notifBtn = document.getElementById('notif-btn');
  notifBtn.addEventListener('click', () => {
    const akanDibuka = notifPanel.hidden;
    notifPanel.hidden = !akanDibuka;
    notifBtn.setAttribute('aria-expanded', String(akanDibuka));
    if (akanDibuka) {
      notifikasi.forEach(n => { n.read = true; });
      simpanNotifikasi();
      renderNotifikasi();
    }
  });
  document.getElementById('notif-close').addEventListener('click', () => {
    notifPanel.hidden = true;
    notifBtn.setAttribute('aria-expanded', 'false');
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
  // Foto diubah ke data URL yang dikompres supaya muat di localStorage
  let fotoSementara = '';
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
    const duplicate = !!name && existingNames.some(existing => existing.includes(name) || name.includes(existing));
    duplicateWarning.classList.toggle('visible', duplicate);
    return duplicate;
  }
  laporNama.addEventListener('input', syncDuplicateWarning);

  document.getElementById('lapor-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (syncDuplicateWarning()) { laporNama.focus(); return; }

    const statusBtn = document.querySelector('.segmented-btn[data-seg].active');
    const laporanBaru = {
      id: 'lapor-' + Date.now(),
      nama: (laporNama.value || '').trim() || 'Barang tanpa nama',
      kategori: document.getElementById('lapor-kategori').value,
      status: statusBtn ? statusBtn.dataset.seg : 'hilang',
      lokasi: (document.getElementById('lapor-lokasi').value || '').trim(),
      ciri: (document.getElementById('lapor-ciri').value || '').trim(),
      foto: fotoSementara,
      waktu: waktuSingkat()
    };
    laporanSaya.push(laporanBaru);
    simpanLaporan();
    tambahNotif(laporanBaru.status === 'ditemukan' ? 'ditemukan' : 'hilang', laporanBaru);
    renderBeranda();
    renderLaporanSaya();

    // Foto habis dipakai, kosongkan untuk laporan berikutnya
    fotoSementara = '';
    photoInput.value = '';
    uploadLabel.textContent = 'Unggah Foto Barang';
    uploadPreview.hidden = true;
    uploadPreview.removeAttribute('src');

    showModal('laporan');
    setTimeout(() => showScreen('screen-riwayat-laporan'), 1400);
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
  document.getElementById('feedback-form').addEventListener('submit', (e) => { e.preventDefault(); showModal('feedback'); });

  // Tampilkan laporan & notifikasi yang sudah disimpan sejak halaman dibuka
  renderBeranda();
  renderLaporanSaya();
  renderNotifikasi();
  syncNav('screen-login');
})();
