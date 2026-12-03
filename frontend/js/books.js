/* BOOKVERSE — home, catalog and book detail pages */
(function () {
  'use strict';

  var esc = BVApi.escapeHtml;
  var page = (document.body && document.body.dataset.page) || '';
  var RECENT_KEY = 'bv_recent_books';
  var tr = function (key) { return window.BVI18n ? BVI18n.t(key) : key; };
  function catName(cat) { return window.BVI18n ? BVI18n.category(cat.slug, cat.name) : cat.name; }
  function translateNew() { if (window.BVI18n) BVI18n.apply(); }

  // Cached data lets us re-render all dynamic text instantly on language change.
  var cache = { homeCats: null, grids: {}, libraryCats: null, library: null, details: null };

  function slugOf(book) { return book && (book.slug || book.id) || ''; }
  function detailURL(book) { return 'book-details.html?slug=' + encodeURIComponent(slugOf(book)); }
  function readerURL(book) { return 'reader.html?id=' + encodeURIComponent(book.id); }

  function coverHTML(book, big) {
    var title = esc(book.title || 'Kitob');
    var author = esc(book.author_name || (book.author && book.author.full_name) || tr('book.author'));
    var fallback = '<div class="book-cover-fallback"' + (big ? ' style="font-size:28px"' : '') + '>' + title +
      '<small>' + author + '</small></div>';
    if (book.cover_url) {
      return '<img src="' + esc(book.cover_url) + '" alt="' + title + '" loading="lazy" ' +
        'onerror="this.style.display=\'none\';var f=this.parentElement.querySelector(\'.book-cover-fallback\');if(f)f.style.display=\'grid\'">' + fallback;
    }
    return fallback;
  }

  function stars(count) {
    var n = Math.round(Number(count || 0));
    return '<span class="stars-input" aria-label="' + n + ' yulduz">' +
      Array.from({ length: 5 }, function (_, i) { return '<span style="color:' + (i < n ? 'var(--accent)' : 'var(--text-muted)') + '">★</span>'; }).join('') + '</span>';
  }

  function bookCard(book, favIds) {
    var fav = favIds && favIds.has(String(book.id));
    var cats = (book.categories || []).slice(0, 2).map(function (c) {
      return '<span class="badge-pill">' + esc(catName(c)) + '</span>';
    }).join('');
    var rating = Number(book.rating_avg || 0);
    return '<article class="book-card">' +
      '<a class="book-cover" href="' + detailURL(book) + '">' + coverHTML(book) +
        '<button class="fav-btn' + (fav ? ' is-active' : '') + '" type="button" data-fav-id="' + esc(book.id) + '" ' +
          'aria-label="Sevimlilarga qo\'shish" title="Sevimlilar">' + (fav ? '★' : '☆') + '</button>' +
      '</a>' +
      '<div class="book-card-body">' +
        '<div class="book-tags">' + cats + (book.is_free ? '<span class="badge-pill accent">' + tr('book.free') + '</span>' : '') + '</div>' +
        '<a class="book-card-title" href="' + detailURL(book) + '">' + esc(book.title) + '</a>' +
        '<span class="book-card-author">' + esc(book.author_name || (book.author && book.author.full_name) || tr('book.author')) + '</span>' +
        '<a class="btn btn-primary btn-sm book-card-read" href="' + readerURL(book) + '">📖 ' + tr('book.read') + '</a>' +
        '<div class="book-card-meta"><span class="rating">★ ' + (rating ? rating.toFixed(1) : '—') +
          '</span><span>' + BVApi.formatNumber(book.views) + ' ' + tr('book.views') + '</span>' +
          '<span data-fav-count="' + esc(book.id) + '">' + BVApi.formatNumber(book.favorite_count) + '</span></div>' +
      '</div>' +
    '</article>';
  }

  function skeletonGrid(count) {
    var one = '<div class="skeleton skeleton-card"><div class="skeleton-cover"></div><div class="skeleton-lines">' +
      '<div class="skeleton-line"></div><div class="skeleton-line short"></div></div></div>';
    return new Array(count || 4).fill(one).join('');
  }

  function emptyState(title, text, action) {
    return '<div class="empty-state"><div class="empty-icon">📚</div><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' +
      (action || '') + '</div>';
  }

  async function loadFavoriteIds() {
    if (!BVAuth.currentUser()) return new Set();
    try {
      var items = await BVApi.get('/favorites');
      return new Set((items || []).map(function (b) { return String(b.id); }));
    } catch (e) { return new Set(); }
  }

  /* ---------- Shared favorite button ---------- */
  document.addEventListener('click', async function (event) {
    var btn = event.target.closest('[data-fav-id]');
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();
    if (!BVAuth.currentUser()) {
      location.href = 'login.html?next=' + encodeURIComponent((location.pathname.split('/').pop() || '') + location.search);
      return;
    }
    if (btn.disabled) return;
    var id = btn.getAttribute('data-fav-id');
    btn.disabled = true;
    try {
      var result = await BVApi.post('/books/' + encodeURIComponent(id) + '/favorite');
      var active = !!(result && result.favorite);
      btn.classList.toggle('is-active', active);
      btn.textContent = active ? '★' : '☆';
      var label = btn.querySelector('[data-fav-label]');
      if (label) label.textContent = active ? tr('book.favMarked') : tr('book.favoriteAdd');
      var safeId = String(id).replace(/["\\]/g, '');
      document.querySelectorAll('[data-fav-count="' + safeId + '"]').forEach(function (c) {
        var current = parseInt((c.textContent || '0').replace(/\D/g, ''), 10) || 0;
        c.textContent = String(Math.max(0, current + (active ? 1 : -1)));
      });
      BVApi.showToast(active ? tr('book.favToastAdd') : tr('book.favToastRemove'));
    } catch (err) {
      BVApi.showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });

  /* ---------- Home ---------- */
  async function initHome() {
    var heroForm = document.getElementById('heroSearch');
    if (heroForm) heroForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = heroForm.querySelector('input[name="q"]').value.trim();
      location.href = 'library.html' + (q ? '?q=' + encodeURIComponent(q) : '');
    });

    var catBox = document.getElementById('homeCategories');
    function renderHomeCats() {
      if (!catBox || !cache.homeCats) return;
      catBox.innerHTML = cache.homeCats.map(function (c) {
        return '<a class="chip" href="library.html?category=' + encodeURIComponent(c.slug || c.id) + '">' +
          '<span class="chip-icon">' + esc(c.icon || '📖') + '</span>' + esc(catName(c)) + '</a>';
      }).join('') || '<span class="text-muted">' + tr('book.noCategories') + '</span>';
      translateNew();
    }
    BVApi.get('/categories').then(function (cats) {
      cache.homeCats = cats || [];
      renderHomeCats();
    }).catch(function () {
      if (catBox) catBox.innerHTML = '<span class="text-muted">' + tr('book.catError') + '</span>';
    });

    var favPromise = loadFavoriteIds();
    function renderGrid(elementId) {
      var box = document.getElementById(elementId);
      var data = cache.grids[elementId];
      if (!box || !data) return;
      box.innerHTML = data.items.length
        ? data.items.map(function (b) { return bookCard(b, data.favIds); }).join('')
        : emptyState(tr('book.noBooks'), tr('book.noBooksSub'));
      translateNew();
    }
    async function loadGrid(elementId, params) {
      var box = document.getElementById(elementId);
      if (!box) return null;
      try {
        var res = await BVApi.get('/books', Object.assign({ page: 1, page_size: 8 }, params));
        cache.grids[elementId] = { items: (res && res.items) || [], favIds: await favPromise };
        renderGrid(elementId);
        return res;
      } catch (err) {
        box.innerHTML = emptyState(tr('book.loadError'), err.message || tr('book.retry'));
        translateNew();
        return null;
      }
    }

    var popularPromise = loadGrid('popularGrid', { sort: 'popular' });
    var newestPromise = loadGrid('newestGrid', { sort: 'newest' });
    var popular = await popularPromise;
    await newestPromise;
    if (popular) {
      var bookCount = document.getElementById('heroBookCount');
      if (bookCount) bookCount.textContent = BVApi.formatNumber(popular.total || 0);
    }
    try {
      var all = await BVApi.get('/books', { page: 1, page_size: 60 });
      var authors = new Set(((all && all.items) || []).map(function (b) {
        return String((b.author && b.author.id) || b.author_name || b.id);
      }));
      var authorCount = document.getElementById('heroAuthorCount');
      if (authorCount) authorCount.textContent = String(authors.size || 0);
    } catch (e) { /* optional stat */ }
    renderContinue();
    cache.renderHome = function () {
      renderHomeCats();
      Object.keys(cache.grids).forEach(renderGrid);
      renderContinue();
      translateNew();
    };
  }

  function renderContinue() {
    var section = document.getElementById('continueSection');
    var grid = document.getElementById('continueGrid');
    if (!section || !grid) return;
    var recent = [];
    try { recent = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') || []; } catch (e) { recent = []; }
    if (!recent.length) return;
    section.hidden = false;
    grid.innerHTML = recent.slice(0, 4).map(function (item) {
      return '<article class="book-card"><a class="book-cover" href="reader.html?id=' + encodeURIComponent(item.id) + '">' + coverHTML(item) + '</a>' +
        '<div class="book-card-body"><a class="book-card-title" href="reader.html?id=' + encodeURIComponent(item.id) + '">' + esc(item.title) + '</a>' +
        '<span class="book-card-author">' + tr('continue.click') + '</span>' +
        '<div class="book-card-meta"><span class="rating">' + Math.round(Number(item.percent || 0)) + '%</span><span>' + tr('continue.read') + '</span></div></div></article>';
    }).join('');
  }

  /* ---------- Library ---------- */
  function libraryState() {
    var p = new URLSearchParams(location.search);
    return {
      q: p.get('q') || '',
      category: p.get('category') || '',
      author: p.get('author') || '',
      sort: p.get('sort') || 'newest',
      page: Math.max(1, parseInt(p.get('page'), 10) || 1),
      page_size: Math.max(1, parseInt(p.get('page_size'), 10) || 12)
    };
  }

  function writeLibraryURL(state) {
    var p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.category) p.set('category', state.category);
    if (state.author) p.set('author', state.author);
    if (state.sort && state.sort !== 'newest') p.set('sort', state.sort);
    if (state.page > 1) p.set('page', String(state.page));
    if (state.page_size !== 12) p.set('page_size', String(state.page_size));
    var query = p.toString();
    history.pushState({}, '', 'library.html' + (query ? '?' + query : ''));
  }

  async function initLibrary() {
    var state = libraryState();
    var grid = document.getElementById('libraryGrid');
    var catBox = document.getElementById('libraryCategories');
    var searchForm = document.getElementById('librarySearchForm');
    var sortSelect = document.getElementById('librarySort');
    var authorInput = document.getElementById('authorFilter');
    var pageSizeSelect = document.getElementById('pageSize');
    var pagination = document.getElementById('libraryPagination');
    var resultsCount = document.getElementById('resultsCount');
    var activeFilters = document.getElementById('activeFilters');

    if (searchForm) {
      searchForm.querySelector('input[name="q"]').value = state.q;
      searchForm.addEventListener('submit', function (e) {
        e.preventDefault();
        state.q = searchForm.querySelector('input[name="q"]').value.trim();
        state.page = 1;
        writeLibraryURL(state);
        load();
      });
    }
    if (sortSelect) {
      sortSelect.value = state.sort;
      sortSelect.addEventListener('change', function () { state.sort = sortSelect.value; state.page = 1; writeLibraryURL(state); load(); });
    }
    if (authorInput) {
      authorInput.value = state.author;
      var authorTimer;
      authorInput.addEventListener('input', function () {
        clearTimeout(authorTimer);
        authorTimer = setTimeout(function () {
          state.author = authorInput.value.trim();
          state.page = 1;
          writeLibraryURL(state);
          load();
        }, 450);
      });
    }
    if (pageSizeSelect) {
      pageSizeSelect.value = String(state.page_size);
      pageSizeSelect.addEventListener('change', function () { state.page_size = parseInt(pageSizeSelect.value, 10); state.page = 1; writeLibraryURL(state); load(); });
    }
    if (catBox) {
      catBox.addEventListener('click', function (e) {
        var chip = e.target.closest('[data-category]');
        if (!chip) return;
        state.category = chip.getAttribute('data-category');
        state.page = 1;
        writeLibraryURL(state);
        load();
      });
    }
    if (pagination) pagination.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-page]');
      if (!btn || btn.disabled) return;
      state.page = parseInt(btn.getAttribute('data-page'), 10) || 1;
      writeLibraryURL(state);
      load();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    window.addEventListener('popstate', function () {
      var next = libraryState();
      Object.keys(next).forEach(function (k) { state[k] = next[k]; });
      if (searchForm) searchForm.querySelector('input[name="q"]').value = state.q;
      if (sortSelect) sortSelect.value = state.sort;
      if (authorInput) authorInput.value = state.author;
      if (pageSizeSelect) pageSizeSelect.value = String(state.page_size);
      load();
    });

    function renderLibraryCats() {
      if (!catBox || !cache.libraryCats) return;
      catBox.innerHTML =
        '<button class="chip' + (!state.category ? ' active' : '') + '" type="button" data-category="">' + tr('library.all') + '</button>' +
        cache.libraryCats.map(function (c) {
          return '<button class="chip' + (state.category === (c.slug || String(c.id)) ? ' active' : '') + '" type="button" ' +
            'data-category="' + esc(c.slug || c.id) + '"><span class="chip-icon">' + esc(c.icon || '📖') + '</span>' + esc(catName(c)) + '</button>';
        }).join('');
      translateNew();
    }
    try {
      cache.libraryCats = (await BVApi.get('/categories')) || [];
      renderLibraryCats();
    } catch (e) {
      if (catBox) catBox.innerHTML = '<button class="chip active" type="button" data-category="">' + tr('library.all') + '</button>';
    }

    function renderLibrary() {
      var data = cache.library;
      if (!grid || !data) return;
      var s = data.state;
      if (resultsCount) resultsCount.textContent = tr('library.totalA') + ' ' + data.total + ' ' + tr('library.totalB') + (s.q ? ': «' + s.q + '»' : '');
      grid.innerHTML = data.items.length ? data.items.map(function (b) { return bookCard(b, data.favIds); }).join('')
        : emptyState(tr('library.nothing'), tr('library.nothingSub'), '<a class="btn btn-outline" href="library.html">' + tr('library.clearFilters') + '</a>');
      translateNew();
      if (activeFilters) {
        var parts = [];
        if (s.q) parts.push(tr('library.searchLabel') + ' ' + s.q);
        if (s.category) parts.push(tr('misc.category') + ' ' + s.category);
        if (s.author) parts.push(tr('library.author') + ': ' + s.author);
        activeFilters.innerHTML = parts.length
          ? '<span class="filter-label">' + tr('library.activeFilters') + '</span>' + parts.map(function (item) { return '<span class="badge-pill">' + esc(item) + '</span>'; }).join('') +
            '<a href="library.html">' + tr('library.clear') + '</a>'
          : '';
        activeFilters.hidden = parts.length === 0;
      }
      renderPagination(data.total, s.page, s.page_size, pagination);
      document.querySelectorAll('#libraryCategories [data-category]').forEach(function (chip) {
        chip.classList.toggle('active', chip.getAttribute('data-category') === s.category);
      });
    }

    async function load() {
      if (!grid) return;
      grid.innerHTML = skeletonGrid(6);
      try {
        var params = { search: state.q, author: state.author, category: state.category, sort: state.sort, page: state.page, page_size: state.page_size };
        var res = await BVApi.get('/books', params);
        cache.library = {
          state: { q: state.q, category: state.category, author: state.author, page: state.page, page_size: state.page_size },
          items: (res && res.items) || [], total: (res && res.total) || 0,
          favIds: await loadFavoriteIds()
        };
        renderLibrary();
      } catch (err) {
        grid.innerHTML = emptyState(tr('book.loadError'), err.message || tr('library.connectionError'));
        if (resultsCount) resultsCount.textContent = tr('library.dataError');
        translateNew();
      }
    }
    load();
    cache.renderLibraryPage = function () {
      renderLibraryCats();
      renderLibrary();
      translateNew();
    };
  }

  function renderPagination(total, pageNow, pageSize, container) {
    if (!container) return;
    var pages = Math.max(1, Math.ceil(total / pageSize));
    if (pages <= 1) { container.innerHTML = ''; return; }
    var list = [];
    list.push('<button class="page-btn" type="button" data-page="' + (pageNow - 1) + '"' + (pageNow === 1 ? ' disabled' : '') + '>‹</button>');
    var start = Math.max(1, pageNow - 2);
    var end = Math.min(pages, pageNow + 2);
    for (var i = start; i <= end; i++) {
      list.push('<button class="page-btn' + (i === pageNow ? ' active' : '') + '" type="button" data-page="' + i + '">' + i + '</button>');
    }
    list.push('<button class="page-btn" type="button" data-page="' + (pageNow + 1) + '"' + (pageNow === pages ? ' disabled' : '') + '>›</button>');
    list.push('<span class="page-info">' + pageNow + ' / ' + pages + '</span>');
    container.innerHTML = list.join('');
  }

  /* ---------- Book details ---------- */
  async function initDetails() {
    var root = document.getElementById('bookRoot');
    if (!root) return;
    var params = new URLSearchParams(location.search);
    var slug = params.get('slug') || params.get('id') || (location.pathname.split('/').pop() || '').replace('book-details.html', '');
    if (!slug) {
      root.innerHTML = emptyState(tr('detail.notSpecified'), tr('detail.badSlug'), '<a class="btn btn-primary" href="library.html">' + tr('detail.toLibrary') + '</a>');
      return;
    }
    try {
      var book = await BVApi.get('/books/' + encodeURIComponent(slug));
      var favIds = await loadFavoriteIds();
      try { await BVApi.post('/books/' + book.id + '/view'); } catch (e) { /* view count is optional */ }
      if (!book.reviews) {
        try { book.reviews = await BVApi.get('/books/' + book.id + '/reviews'); } catch (e) { book.reviews = []; }
      }
      if (!book.files) {
        try { book.files = await BVApi.get('/books/' + book.id + '/files'); } catch (e) { book.files = []; }
      }
      cache.details = { root: root, book: book, favIds: favIds };
      renderDetail(root, book, favIds);
    } catch (err) {
      root.innerHTML = emptyState(tr('detail.notFound'), err.message || tr('detail.chooseAnother'), '<a class="btn btn-primary" href="library.html">' + tr('detail.toLibrary') + '</a>');
    }
  }

  function downloadHref(book, file) {
    if (!BVAuth.currentUser()) {
      return 'login.html?next=' + encodeURIComponent('book-details.html?slug=' + slugOf(book)) + '&reason=download';
    }
    return '/api/v1/files/' + encodeURIComponent(file.id) + '/raw?download=true';
  }

  function fileRowsHtml(book) {
    var files = book.files || [];
    if (!files.length) return '<p class="text-muted" style="font-size:13px">' + tr('detail.noFiles') + '</p>';
    return files.map(function (f) {
      var format = String(f.format || (f.filename || '').split('.').pop() || 'file').toUpperCase();
      var size = f.size ? ' · ' + (Number(f.size) / 1024 / 1024).toFixed(1) + ' MB' : '';
      var readable = /pdf|epub|txt/i.test(format);
      return '<div class="file-row"><span class="file-icon">' + esc(format.slice(0, 4)) + '</span>' +
        '<span class="file-info"><strong>' + esc(f.filename || 'Fayl') + '</strong><small>' + esc(format) + size + '</small></span>' +
        '<span class="file-actions">' +
          (readable ? '<a class="btn btn-primary btn-sm" href="reader.html?id=' + encodeURIComponent(book.id) + '&file=' + encodeURIComponent(f.id) + '">' + tr('detail.read') + '</a>' : '') +
          '<a class="btn btn-ghost btn-sm" href="' + esc(downloadHref(book, f)) + '">' +
            (BVAuth.currentUser() ? tr('detail.download') : tr('detail.downloadLogin')) + '</a>' +
        '</span></div>';
    }).join('');
  }

  function reviewsHtml(reviews) {
    if (!reviews || !reviews.length) return '<p class="text-muted" style="font-size:13px">' + tr('detail.noReviewsYet') + '</p>';
    return reviews.map(function (r) {
      var u = r.user || {};
      return '<div class="review"><div class="review-head">' + BVAuth.avatar(u, 'sm') +
        '<span><strong>' + esc(u.full_name || u.username || tr('detail.reader')) + '</strong>' +
        '<small> · ' + esc(BVApi.formatDate(r.created_at)) + '</small></span>' +
        '<span class="rating" style="margin-left:auto">' + stars(r.rating) + '</span></div>' +
        '<div style="font-size:13.5px;color:var(--text-soft)">' + esc(r.text) + '</div></div>';
    }).join('');
  }

  function renderDetail(root, book, favIds) {
    var isFav = favIds.has(String(book.id));
    var author = book.author || {};
    var catLinks = (book.categories || []).map(function (c) {
      return '<a class="chip" href="library.html?category=' + encodeURIComponent(c.slug || c.id) + '">' + esc(catName(c)) + '</a>';
    }).join('');
    var rating = Number(book.rating_avg || 0);
    var images = (book.images || []).filter(function (img) { return img.url; });

    root.innerHTML =
      '<div class="detail-grid"><aside>' +
        '<div class="book-cover detail-cover" style="background:linear-gradient(150deg,#312e81,#6366f1 55%,#b45309)">' + coverHTML(book, true) + '</div>' +
        '<div class="panel" style="margin-top:18px;text-align:center">' +
          '<div class="rating" style="font-size:27px">★ ' + (rating ? rating.toFixed(1) : '—') + '</div>' +
          '<small style="color:var(--text-muted)">' + (book.rating_count || 0) + ' ' + tr('detail.ratings') + '</small>' +
          '<div style="border-top:1px solid var(--border);margin-top:12px;padding-top:12px;display:flex;justify-content:space-around;font-size:12px;color:var(--text-muted)">' +
            '<span><strong style="display:block;color:var(--text);font-size:16px">' + BVApi.formatNumber(book.views) + '</strong>' + tr('detail.views') + '</span>' +
            '<span><strong style="display:block;color:var(--text);font-size:16px">' + BVApi.formatNumber(book.downloads) + '</strong>' + tr('detail.downloads') + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="panel" style="margin-top:18px;display:flex;align-items:center;gap:11px">' +
          BVAuth.avatar(author, '') +
          '<div><small style="color:var(--text-muted);display:block;font-size:11px">' + tr('detail.author') + '</small>' +
          '<a href="profile.html?u=' + encodeURIComponent(author.username || '') + '" style="font-weight:700;font-size:13.5px">' +
            esc(author.full_name || author.username || book.author_name || tr('detail.author')) + '</a></div>' +
        '</div>' +
      '</aside><div>' +
        '<span class="eyebrow">' + tr('detail.details') + '</span>' +
        '<h1 class="detail-title">' + esc(book.title) + '</h1>' +
        '<div class="detail-meta"><span>✍️ <span class="detail-author">' + esc(book.author_name || tr('detail.unknown')) + '</span></span>' +
          '<span>📅 ' + esc(book.year || '—') + '</span><span>🌐 ' + esc(book.language || '—') + '</span>' +
          (book.license ? '<span>⚖️ ' + esc(book.license) + '</span>' : '') +
          '<span>📊 ' + (book.is_free ? '<span class="badge-pill accent">' + tr('detail.free') + '</span>' : esc(book.price || 0) + ' ' + tr('detail.currency')) + '</span></div>' +
        '<div class="chip-row" style="margin-bottom:18px">' + catLinks + '</div>' +
        '<div class="detail-actions">' +
          (book.files && book.files.length ? '<a class="btn btn-primary" href="reader.html?id=' + encodeURIComponent(book.id) + '">📖 ' + tr('detail.startReading') + '</a>' : '') +
          '<button class="btn btn-ghost" type="button" data-fav-id="' + esc(book.id) + '" data-fav-label>' + (isFav ? '★ ' + tr('detail.favAdded') : '☆ ' + tr('detail.favAdd')) + '</button>' +
          '<button class="btn btn-outline" type="button" data-message-author="' + esc(book.id) + '">✉️ ' + tr('detail.messageAuthor') + '</button>' +
          '<button class="btn btn-danger" type="button" data-report-book="' + esc(book.id) + '">⚠️ ' + tr('detail.report') + '</button>' +
        '</div>' +
        '<h2 style="font-size:22px">' + tr('detail.about') + '</h2>' +
        '<p class="description">' + esc(book.description || tr('detail.noDescription')) + '</p>' +
        (images.length ? '<h2 style="font-size:22px;margin-top:24px">' + tr('detail.images') + '</h2><div class="gallery">' +
          images.map(function (img) { return '<img src="' + esc(img.url) + '" alt="' + esc(img.caption || '') + '" loading="lazy">'; }).join('') + '</div>' : '') +
        '<h2 style="font-size:22px;margin-top:28px">' + tr('detail.files') + '</h2>' + fileRowsHtml(book) +
        '<h2 style="font-size:22px;margin-top:28px">' + tr('detail.reviews') + ' (' + ((book.reviews || []).length) + ')</h2>' +
        (BVAuth.currentUser()
          ? '<form id="reviewForm" style="background:var(--bg-soft);border:1px solid var(--border);border-radius:14px;padding:16px;margin-bottom:16px">' +
              '<div class="field"><label>' + tr('detail.yourThought') + '</label><textarea name="text" rows="3" placeholder="' + tr('detail.reviewPlaceholder') + '" required></textarea></div>' +
              '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><div class="stars-input" id="reviewStars">' +
                [1,2,3,4,5].map(function (n) { return '<button class="star-btn" type="button" data-star="' + n + '">☆</button>'; }).join('') +
              '</div><input type="hidden" name="rating" value="5"><button class="btn btn-primary btn-sm" type="submit">' + tr('detail.addReview') + '</button></div>' +
            '</form>'
          : '<p class="text-muted" style="font-size:13px">' + tr('detail.loginToReview') + ' <a href="login.html?next=' + encodeURIComponent('book-details.html?slug=' + slugOf(book)) + '" style="color:var(--primary)">' + tr('detail.signIn') + '</a>.</p>') +
        '<div id="reviewsList">' + reviewsHtml(book.reviews) + '</div>' +
      '</div></div>';

    var form = document.getElementById('reviewForm');
    if (form) {
      var starsBox = form.querySelector('#reviewStars');
      starsBox.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-star]');
        if (!btn) return;
        var n = parseInt(btn.getAttribute('data-star'), 10);
        form.querySelector('input[name="rating"]').value = n;
        starsBox.querySelectorAll('.star-btn').forEach(function (b, i) {
          b.classList.toggle('active', i < n);
          b.textContent = i < n ? '★' : '☆';
        });
      });
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var submit = form.querySelector('button[type="submit"]');
        submit.disabled = true;
        try {
          await BVApi.post('/books/' + book.id + '/reviews', {
            rating: parseInt(form.querySelector('input[name="rating"]').value, 10) || 5,
            text: form.querySelector('textarea[name="text"]').value.trim()
          });
          BVApi.showToast(tr('detail.reviewAdded'));
          var reviews = await BVApi.get('/books/' + book.id + '/reviews');
          document.getElementById('reviewsList').innerHTML = reviewsHtml(reviews);
          form.reset();
        } catch (err) { BVApi.showToast(err.message, 'error'); }
        finally { submit.disabled = false; }
      });
    }

    var messageBtn = root.querySelector('[data-message-author]');
    if (messageBtn) messageBtn.addEventListener('click', async function () {
      if (!BVAuth.currentUser()) { location.href = 'login.html?next=' + encodeURIComponent('book-details.html?slug=' + slugOf(book)); return; }
      messageBtn.disabled = true;
      try {
        var conv = await BVApi.post('/conversations', {
          book_id: book.id,
          message: 'Assalomu alaykum! «' + book.title + '» kitobi bo\'yicha suhbatlashmoqchiman.'
        });
        var id = conv && (conv.id || (conv.conversation && conv.conversation.id));
        location.href = 'chat.html?c=' + encodeURIComponent(id || '');
      } catch (err) { BVApi.showToast(err.message, 'error'); messageBtn.disabled = false; }
    });

    var reportBtn = root.querySelector('[data-report-book]');
    if (reportBtn) reportBtn.addEventListener('click', async function () {
      if (!BVAuth.currentUser()) { location.href = 'login.html?next=' + encodeURIComponent('book-details.html?slug=' + slugOf(book)); return; }
      var reason = window.prompt(tr('detail.reasonPrompt'), '');
      if (!reason || !reason.trim()) return;
      reportBtn.disabled = true;
      try {
        await BVApi.post('/books/' + book.id + '/report', { reason: reason.trim() });
        BVApi.showToast(tr('detail.reportSent'));
      } catch (err) { BVApi.showToast(err.message, 'error'); }
      finally { reportBtn.disabled = false; }
    });
  }

  /* ---------- Language changes ---------- */
  document.addEventListener('bv:lang', function () {
    if (cache.renderHome) cache.renderHome();
    if (cache.renderLibraryPage) cache.renderLibraryPage();
    if (cache.details) renderDetail(cache.details.root, cache.details.book, cache.details.favIds);
    translateNew();
  });

  /* ---------- Boot ---------- */
  BVAuth.ready.then(function () {
    if (page === 'home') initHome();
    else if (page === 'library') initLibrary();
    else if (page === 'details') initDetails();
  });
})();
