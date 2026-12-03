/* BOOKVERSE reader — PDF.js, EPUB.js and plain text with saved progress. */
(function () {
  'use strict';

  var esc = BVApi.escapeHtml;
  var RECENT_KEY = 'bv_recent_books';
  var GUEST_KEY = 'bv_guest_progress';
  // Bundled locally so reading works on any phone/network without a CDN.
  var PDF_JS = 'js/vendor/pdf.min.js';
  var PDF_WORKER = 'js/vendor/pdf.worker.min.js';
  var EPUB_JS = 'js/vendor/epub.min.js';

  var state = {
    bookId: null, book: {}, files: [], file: null, mode: '',
    pdf: null, renderTask: null, epub: null, page: 1, total: 1,
    zoom: 1, fontSize: 16, progress: null, saveTimer: null, scrollTimer: null
  };
  var root;

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = function () { reject(new Error('Kutubxona yuklanmadi: ' + src)); };
      document.head.appendChild(script);
    });
  }

  function rawURL(file) {
    // Always go through the API: it enforces visibility/download rules and
    // keeps book files out of the public static folder.
    return file ? '/api/v1/files/' + encodeURIComponent(file.id) + '/raw' : '';
  }

  function isGuest() { return !BVAuth.currentUser(); }

  function readerNext() {
    return 'reader.html?id=' + encodeURIComponent(state.bookId || '') +
      (state.file ? '&file=' + encodeURIComponent(state.file.id) : '');
  }

  function loginForAction(action) {
    location.href = 'login.html?next=' + encodeURIComponent(readerNext()) +
      '&reason=' + encodeURIComponent(action || 'auth');
  }

  function guestProgress() {
    if (!state.bookId) return null;
    try {
      var all = JSON.parse(localStorage.getItem(GUEST_KEY) || '{}') || {};
      return all[String(state.bookId)] || null;
    } catch (e) { return null; }
  }

  function saveGuestProgress() {
    if (!state.bookId) return;
    var doc = document.getElementById('readerDocument');
    try {
      var all = JSON.parse(localStorage.getItem(GUEST_KEY) || '{}') || {};
      all[String(state.bookId)] = {
        page: state.page,
        scroll: Math.round((doc && doc.scrollTop) || (state.progress && state.progress.scroll) || 0),
        percent: Math.round((state.progress && state.progress.percent) || 0),
        updated_at: new Date().toISOString()
      };
      localStorage.setItem(GUEST_KEY, JSON.stringify(all));
    } catch (e) { /* storage unavailable */ }
  }

  function downloadLink(file) {
    if (isGuest()) {
      return 'login.html?next=' + encodeURIComponent(readerNext()) + '&reason=download';
    }
    return '/api/v1/files/' + encodeURIComponent(file.id) + '/raw?download=true';
  }

  function downloadLabel() {
    return isGuest() ? 'Yuklab olish uchun kirish' : 'Faylni yuklab olish';
  }

  function fileFormat(file) {
    return String((file && (file.format || file.filename)) || '').split('.').pop().toLowerCase();
  }

  function showMessage(title, text, icon) {
    root.innerHTML = '<div class="reader-message"><div class="big-icon">' + (icon || '📖') + '</div>' +
      '<h2>' + esc(title) + '</h2><p style="color:var(--text-muted)">' + esc(text) + '</p>' +
      '<div class="reader-aside-links"><a class="btn btn-primary" href="library.html">Kutubxonaga o\'tish</a>' +
      (state.bookId ? '<a class="btn btn-ghost" href="book-details.html?slug=' + encodeURIComponent(state.bookId) + '">Kitob sahifasi</a>' : '') +
      '</div></div>';
  }

  function buildShell() {
    var book = state.book || {};
    var next = encodeURIComponent(readerNext());
    var options = state.files.map(function (f) {
      return '<option value="' + esc(f.id) + '"' + (state.file && String(f.id) === String(state.file.id) ? ' selected' : '') + '>' +
        esc(f.filename || ('Fayl ' + f.id)) + ' (' + esc(fileFormat(f).toUpperCase()) + ')</option>';
    }).join('');

    root.innerHTML =
      '<div class="reader-topbar"><div class="container reader-topbar-inner">' +
        '<a class="btn btn-ghost btn-sm" href="book-details.html?slug=' + encodeURIComponent(book.slug || state.bookId) + '">← Kitob</a>' +
        '<div class="reader-title"><strong>' + esc(book.title || 'Kitob o\'quvchi') + '</strong><small>' +
          (isGuest() ? 'Bepul o\'qish · jarayon shu qurilmada saqlanadi' : 'O\'qish jarayoni avtomatik saqlanadi') +
        '</small></div>' +
        '<div class="reader-tools">' +
          '<select id="fileSwitch" aria-label="Fayl tanlash">' + options + '</select>' +
          '<button class="icon-btn" type="button" data-reader-prev" aria-label="Oldingi sahifa">‹</button>' +
          '<input id="pageInput" type="number" min="1" value="' + state.page + '" aria-label="Sahifa raqami">' +
          '<span id="pageTotal" style="font-size:12px;color:var(--text-muted)">/ ' + state.total + '</span>' +
          '<button class="icon-btn" type="button" data-reader-next" aria-label="Keyingi sahifa">›</button>' +
          '<select id="zoomSelect" aria-label="Masshtab va shrift">' +
            [0.75, 1, 1.25, 1.5, 2].map(function (z) { return '<option value="' + z + '"' + (z === state.zoom ? ' selected' : '') + '>' + Math.round(z * 100) + '%</option>'; }).join('') +
          '</select>' +
          '<button class="icon-btn" type="button" data-bookmarks-toggle aria-label="Xatcho\'plar" title="Xatcho\'plar">🔖</button>' +
          '<button class="icon-btn theme-toggle" type="button" data-theme-toggle aria-label="Mavzuni almashtirish"></button>' +
          '<a class="btn btn-ghost btn-sm" href="chat.html?book=' + encodeURIComponent(state.bookId) + '">Muallifga yozish</a>' +
        '</div>' +
      '</div></div>' +
      (isGuest() ? '<div class="reader-guest-note"><div class="container reader-guest-note-inner">' +
        '<span>📖 <strong>Bepul o\'qish.</strong> Xatcho\'p, saqlash, izoh va yuklab olish uchun account kerak.</span>' +
        '<span class="reader-guest-actions">' +
          '<a class="btn btn-primary btn-sm" href="register.html?next=' + next + '">Ro\'yxatdan o\'tish</a>' +
          '<a class="btn btn-ghost btn-sm" href="login.html?next=' + next + '">Kirish</a>' +
        '</span></div></div>' : '') +
      '<div class="reader-stage"><div class="reader-document" id="readerDocument">' +
        '<div class="reader-loading"><span class="spinner"></span><span>Fayl ochilmoqda...</span></div>' +
      '</div></div>' +
      '<div class="reader-bottom"><div class="container reader-bottom-inner">' +
        '<span style="font-size:12px;color:var(--text-muted)">Sahifa</span>' +
        '<input id="progressRange" class="progress-range" type="range" min="1" max="' + state.total + '" value="' + state.page + '">' +
        '<span class="progress-label" id="progressLabel">' + Math.round(state.progress && state.progress.percent || 0) + '%</span>' +
        '<button class="btn btn-primary btn-sm" type="button" data-add-bookmark>+ Xatcho\'p</button>' +
      '</div></div>' +
      '<div class="bookmark-panel" data-bookmark-panel hidden></div>';

    bindShellEvents();
    document.dispatchEvent(new CustomEvent('bv:theme', { detail: { theme: document.documentElement.getAttribute('data-theme') } }));
  }

  function bindShellEvents() {
    var fileSwitch = document.getElementById('fileSwitch');
    if (fileSwitch) fileSwitch.addEventListener('change', function () {
      state.file = state.files.find(function (f) { return String(f.id) === fileSwitch.value; }) || state.file;
      state.page = 1;
      openFile();
    });

    var prev = root.querySelector('[data-reader-prev]');
    if (prev) prev.addEventListener('click', function () { go(-1); });
    var next = root.querySelector('[data-reader-next]');
    if (next) next.addEventListener('click', function () { go(1); });

    var pageInput = document.getElementById('pageInput');
    if (pageInput) pageInput.addEventListener('change', function () {
      var n = parseInt(pageInput.value, 10);
      if (isNaN(n)) { pageInput.value = state.page; return; }
      jumpTo(n);
    });

    var zoomSelect = document.getElementById('zoomSelect');
    if (zoomSelect) zoomSelect.addEventListener('change', function () {
      state.zoom = parseFloat(zoomSelect.value) || 1;
      state.fontSize = Math.round(14 * state.zoom);
      applyViewerStyle();
      if (state.mode === 'pdf') renderPDFPage(state.page);
    });

    var range = document.getElementById('progressRange');
    if (range) {
      range.addEventListener('input', function () {
        var value = Number(range.value);
        if (state.mode === 'pdf') {
          document.getElementById('pageInput').value = value;
          renderPDFPage(value);
        } else {
          var doc = document.getElementById('readerDocument');
          var maxScroll = Math.max(1, doc.scrollHeight - doc.clientHeight);
          doc.scrollTop = (maxScroll * value) / 100;
          updatePercent(doc.scrollTop, maxScroll);
        }
      });
      range.addEventListener('change', queueSave);
    }

    var bookmarkToggle = root.querySelector('[data-bookmarks-toggle]');
    if (bookmarkToggle) bookmarkToggle.addEventListener('click', function () {
      if (isGuest()) { loginForAction('bookmark'); return; }
      var panel = root.querySelector('[data-bookmark-panel]');
      if (panel) { panel.hidden = !panel.hidden; renderBookmarks(); }
    });

    var addBookmark = root.querySelector('[data-add-bookmark]');
    if (addBookmark) addBookmark.addEventListener('click', addBookmarkNow);

    var doc = document.getElementById('readerDocument');
    if (doc) doc.addEventListener('scroll', function () {
      clearTimeout(state.scrollTimer);
      state.scrollTimer = setTimeout(function () {
        var maxScroll = Math.max(1, doc.scrollHeight - doc.clientHeight);
        state.progress.scroll = Math.round(doc.scrollTop);
        updatePercent(doc.scrollTop, maxScroll);
        queueSave();
      }, 250);
    });

    window.addEventListener('beforeunload', function () {
      rememberRecent();
      if (!state.bookId) return;
      if (isGuest()) { saveGuestProgress(); return; }
      BVApi.put('/reader/progress/' + state.bookId, { page: state.page, scroll: Math.round((document.getElementById('readerDocument') || {}).scrollTop || 0) })
        .catch(function () { /* best effort */ });
    });
  }

  function updatePercent(scroll, maxScroll) {
    var percent = state.mode === 'pdf'
      ? ((state.page / Math.max(1, state.total)) * 100)
      : ((scroll / Math.max(1, maxScroll)) * 100);
    percent = Math.max(0, Math.min(100, percent));
    state.progress.percent = percent;
    var label = document.getElementById('progressLabel');
    if (label) label.textContent = Math.round(percent) + '%';
    var range = document.getElementById('progressRange');
    if (range && state.mode !== 'pdf') range.value = Math.round(percent);
    rememberRecent();
  }

  function rememberRecent() {
    if (!state.bookId) return;
    try {
      var list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') || [];
      list = list.filter(function (b) { return String(b.id) !== String(state.bookId); });
      list.unshift({
        id: state.bookId,
        title: (state.book && state.book.title) || 'Kitob',
        slug: (state.book && state.book.slug) || state.bookId,
        cover_url: (state.book && state.book.cover_url) || '',
        percent: Math.round(state.progress && state.progress.percent || 0)
      });
      localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 8)));
    } catch (e) { /* storage unavailable */ }
  }

  function queueSave() {
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(saveProgress, 650);
  }

  async function saveProgress() {
    if (!state.bookId) return;
    if (isGuest()) { saveGuestProgress(); rememberRecent(); return; }
    var doc = document.getElementById('readerDocument');
    try {
      var result = await BVApi.put('/reader/progress/' + state.bookId, {
        page: state.page,
        scroll: Math.round((doc && doc.scrollTop) || (state.progress && state.progress.scroll) || 0)
      });
      if (result && Array.isArray(result.bookmarks)) {
        state.progress = result;
        renderBookmarks();
      }
    } catch (e) { /* silently retry on next action */ }
    rememberRecent();
  }

  function go(direction) { jumpTo(state.page + direction); }

  function jumpTo(n) {
    if (state.mode === 'pdf') {
      renderPDFPage(n);
      return;
    }
    if (state.mode === 'epub' && state.epub) {
      if (n > state.page) state.epub.next(); else state.epub.prev();
      state.page = n;
      var input = document.getElementById('pageInput');
      if (input) input.value = state.page;
      queueSave();
      return;
    }
    var doc = document.getElementById('readerDocument');
    if (!doc) return;
    doc.scrollBy({ top: directionOf(n) * doc.clientHeight * 0.85, behavior: 'smooth' });
  }

  function directionOf(n) { return n >= state.page ? 1 : -1; }

  /* ---------- PDF ---------- */
  async function openPDF(file) {
    var doc = document.getElementById('readerDocument');
    try {
      if (!window.pdfjsLib) await loadScript(PDF_JS);
      if (window.pdfjsLib.GlobalWorkerOptions) window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER;
      var task = window.pdfjsLib.getDocument({ url: rawURL(file), withCredentials: true });
      var pdf = await task.promise;
      state.pdf = pdf;
      state.mode = 'pdf';
      state.total = pdf.numPages;
      doc.innerHTML = '<canvas id="pdfCanvas"></canvas>';
      var range = document.getElementById('progressRange');
      var totalLabel = document.getElementById('pageTotal');
      if (range) range.max = String(state.total);
      if (totalLabel) totalLabel.textContent = '/ ' + state.total;
      await renderPDFPage(Math.min(Math.max(1, state.page || 1), state.total));
    } catch (err) {
      state.mode = '';
      doc.innerHTML = '<div class="empty-state"><div class="empty-icon">⚠️</div><h3>PDF faylni ochib bo\'lmadi</h3><p>' +
        esc(err.message || 'Fayl formati noto\'g\'ri yoki serverda muammo bor.') + '</p>' +
        '<a class="btn btn-ghost" href="' + esc(downloadLink(file)) + '">' + esc(downloadLabel()) + '</a></div>';
    }
  }

  async function renderPDFPage(number) {
    if (!state.pdf) return;
    var n = Math.max(1, Math.min(state.total, number || 1));
    state.page = n;
    var canvas = document.getElementById('pdfCanvas');
    if (!canvas) return;
    if (state.renderTask) { try { await state.renderTask.promise; } catch (e) { /* ignore */ } }
    try {
      var pdfPage = await state.pdf.getPage(n);
      var container = document.getElementById('readerDocument');
      var available = Math.max(320, (container ? container.clientWidth : 800) - 44);
      var base = pdfPage.getViewport({ scale: 1 });
      var scale = (available / base.width) * state.zoom;
      var viewport = pdfPage.getViewport({ scale: scale });
      var context = canvas.getContext('2d');
      var ratio = window.devicePixelRatio || 1;
      canvas.width = Math.floor(viewport.width * ratio);
      canvas.height = Math.floor(viewport.height * ratio);
      canvas.style.width = Math.floor(viewport.width) + 'px';
      canvas.style.height = Math.floor(viewport.height) + 'px';
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, viewport.width, viewport.height);
      state.renderTask = pdfPage.render({ canvasContext: context, viewport: viewport });
      await state.renderTask.promise;
      var pageInput = document.getElementById('pageInput');
      var range = document.getElementById('progressRange');
      if (pageInput) pageInput.value = n;
      if (range) range.value = n;
      updatePercent(0, 1);
      queueSave();
    } catch (err) {
      BVApi.showToast('Sahifani ko\'rsatishda xatolik: ' + err.message, 'error');
    }
  }

  /* ---------- EPUB ---------- */
  async function openEPUB(file) {
    var doc = document.getElementById('readerDocument');
    try {
      if (!window.ePub) await loadScript(EPUB_JS);
      doc.innerHTML = '<div id="epub-viewer"></div>';
      state.epub = window.ePub(rawURL(file));
      await state.epub.renderTo('epub-viewer', { width: '100%', height: '100%' }).display();
      state.mode = 'epub';
      state.total = (state.epub.spine && state.epub.spine.spineItems.length) || 1;
      var range = document.getElementById('progressRange');
      var totalLabel = document.getElementById('pageTotal');
      if (range) range.max = '100';
      if (totalLabel) totalLabel.textContent = '/ ' + state.total + ' bob';
      applyViewerStyle();
      var pageInput = document.getElementById('pageInput');
      if (pageInput) pageInput.value = 1;
      state.epub.on('book-page-changed', function () {
        state.page += 1;
        updatePercent(0, 1);
        queueSave();
      });
      var savedScroll = Number(state.progress && state.progress.scroll || 0);
      if (savedScroll && doc) doc.scrollTop = savedScroll;
    } catch (err) {
      state.mode = '';
      doc.innerHTML = '<div class="empty-state"><div class="empty-icon">⚠️</div><h3>EPUB faylni ochib bo\'lmadi</h3><p>' +
        esc(err.message || 'Fayl ochilmadi.') + '</p>' +
        '<a class="btn btn-ghost" href="' + esc(downloadLink(file)) + '">' + esc(downloadLabel()) + '</a></div>';
    }
  }

  function applyViewerStyle() {
    if (!state.epub || !state.epub.setStyle) return;
    var dark = document.documentElement.getAttribute('data-theme') !== 'light';
    var css = {
      color: dark ? '#eef2ff' : '#141a33',
      backgroundColor: 'transparent',
      fontFamily: 'Inter, sans-serif',
      fontSize: (state.fontSize || 16) + 'px',
      lineHeight: '1.75'
    };
    try { state.epub.setStyle('body', css); state.epub.setStyle('p', css); } catch (e) { /* ignore */ }
  }

  /* ---------- Plain text ---------- */
  async function openText(file) {
    var doc = document.getElementById('readerDocument');
    try {
      var content = await BVApi.text(rawURL(file));
      doc.innerHTML = '<pre id="text-content">' + esc(content || '') + '</pre>';
      state.mode = 'text';
      state.total = 100;
      var range = document.getElementById('progressRange');
      var totalLabel = document.getElementById('pageTotal');
      if (range) range.max = '100';
      if (totalLabel) totalLabel.textContent = '%';
      applyViewerStyle();
      var saved = Number(state.progress && state.progress.scroll || 0);
      if (saved) doc.scrollTop = saved;
      var percent = Number(state.progress && state.progress.percent || 0);
      if (percent && range) {
        var maxScroll = Math.max(1, doc.scrollHeight - doc.clientHeight);
        doc.scrollTop = (maxScroll * percent) / 100;
        range.value = Math.round(percent);
      }
    } catch (err) {
      doc.innerHTML = '<div class="empty-state"><div class="empty-icon">⚠️</div><h3>Matnni o\'qib bo\'lmadi</h3><p>' + esc(err.message) + '</p></div>';
    }
  }

  function openFile() {
    if (!state.file) return;
    clearTimeout(state.saveTimer);
    var format = fileFormat(state.file);
    if (/pdf/.test(format)) openPDF(state.file);
    else if (/epub/.test(format)) openEPUB(state.file);
    else openText(state.file);
  }

  /* ---------- Bookmarks ---------- */
  async function addBookmarkNow() {
    if (isGuest()) { loginForAction('bookmark'); return; }
    var note = window.prompt('Xatcho\'p uchun izoh (ixtiyoriy):', 'Sahifa ' + state.page);
    if (note === null) return;
    try {
      await BVApi.post('/books/' + state.bookId + '/bookmarks', { page: state.page, note: note.trim() });
      BVApi.showToast('Xatcho\'p saqlandi');
      state.progress = await BVApi.get('/reader/progress/' + state.bookId);
      renderBookmarks();
    } catch (err) { BVApi.showToast(err.message, 'error'); }
  }

  function renderBookmarks() {
    var panel = root.querySelector('[data-bookmark-panel]');
    if (!panel) return;
    var items = (state.progress && state.progress.bookmarks) || [];
    panel.innerHTML = '<h4>Xatcho\'plar <button class="icon-btn" type="button" data-close-bookmarks style="width:26px;height:26px">×</button></h4>' +
      (items.length ? items.map(function (bm) {
        return '<div class="bookmark-item"><span class="bookmark-main" data-go-bookmark="' + esc(bm.page) + '">🔖 ' +
          esc(bm.note || 'Xatcho\'p') + '<small>Sahifa / qism: ' + esc(bm.page) + ' · ' + esc(BVApi.formatDate(bm.created_at)) + '</small></span>' +
          '<button type="button" data-delete-bookmark="' + esc(bm.id) + '" aria-label="O\'chirish">×</button></div>';
      }).join('') : '<p style="font-size:12.5px;color:var(--text-muted)">Hozircha xatcho\'p yo\'q.</p>');
  }

  document.addEventListener('click', function (event) {
    var close = event.target.closest('[data-close-bookmarks]');
    if (close) {
      var panel = root && root.querySelector('[data-bookmark-panel]');
      if (panel) panel.hidden = true;
      return;
    }
    var goBm = event.target.closest('[data-go-bookmark]');
    if (goBm) {
      jumpTo(parseInt(goBm.getAttribute('data-go-bookmark'), 10) || 1);
      var p = root && root.querySelector('[data-bookmark-panel]');
      if (p) p.hidden = true;
      return;
    }
    var del = event.target.closest('[data-delete-bookmark]');
    if (del) {
      var id = del.getAttribute('data-delete-bookmark');
      BVApi.del('/bookmarks/' + encodeURIComponent(id)).then(async function () {
        BVApi.showToast('Xatcho\'p o\'chirildi');
        state.progress = await BVApi.get('/reader/progress/' + state.bookId);
        renderBookmarks();
      }).catch(function (err) { BVApi.showToast(err.message, 'error'); });
    }
  });

  document.addEventListener('bv:theme', function () {
    applyViewerStyle();
    if (state.mode === 'pdf' && state.pdf) renderPDFPage(state.page);
  });

  /* ---------- Boot ---------- */
  BVAuth.ready.then(async function () {
    root = document.getElementById('readerRoot');
    if (!root) return;
    var params = new URLSearchParams(location.search);
    state.bookId = params.get('id');
    if (!state.bookId) {
      showMessage('Kitob tanlanmadi', 'O\'qish uchun kitob sahifasidan foydalaning.', '📚');
      return;
    }
    try {
      var files = await BVApi.get('/books/' + encodeURIComponent(state.bookId) + '/files');
      state.files = files || [];
      try {
        state.progress = await BVApi.get('/reader/progress/' + encodeURIComponent(state.bookId));
      } catch (e) {
        state.progress = { page: 1, scroll: 0, percent: 0, bookmarks: [], book: null };
      }
      if (!state.progress || typeof state.progress !== 'object') {
        state.progress = { page: 1, scroll: 0, percent: 0, bookmarks: [], book: null };
      }
      if (isGuest()) {
        // Guests read for free and keep their place only in this browser.
        var local = guestProgress();
        if (local) {
          state.progress.page = local.page || 1;
          state.progress.scroll = local.scroll || 0;
          state.progress.percent = local.percent || 0;
        }
      }
      state.book = state.progress.book || {};
      state.page = Math.max(1, parseInt(state.progress.page, 10) || 1);

      var wanted = params.get('file');
      state.file = state.files.find(function (f) { return String(f.id) === String(wanted); }) ||
        state.files.find(function (f) { return /pdf/i.test(fileFormat(f)); }) ||
        state.files.find(function (f) { return /epub|txt/i.test(fileFormat(f)); }) ||
        state.files[0] || null;

      if (!state.file) {
        showMessage('O\'qish uchun fayl yo\'q', 'Bu kitobga hozircha o\'qiladigan fayl yuklanmagan. Muallifga xabar yozishingiz mumkin.', '📂');
        return;
      }
      buildShell();
      openFile();
    } catch (err) {
      showMessage('Kitob yuklanmadi', err.message || 'Server bilan aloqa uzildi.', '⚠️');
    }
  });
})();
