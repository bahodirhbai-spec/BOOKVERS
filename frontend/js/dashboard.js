/* BOOKVERSE — dashboard, profile and add-book pages */
(function () {
  'use strict';

  var esc = BVApi.escapeHtml;
  var page = (document.body && document.body.dataset.page) || '';
  var myBooks = {};
  var allCategories = [];

  function empty(title, text, action) {
    return '<div class="empty-state"><div class="empty-icon">📚</div><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' + (action || '') + '</div>';
  }

  async function loadCategories() {
    try {
      allCategories = await BVApi.get('/categories') || [];
    } catch (e) {
      allCategories = [];
      BVApi.showToast('Kategoriyalar yuklanmadi', 'error');
    }
    return allCategories;
  }

  function categoryCheckboxes(selected) {
    if (!allCategories.length) return '<span class="text-muted" style="font-size:12px">Kategoriyalar mavjud emas</span>';
    var set = new Set((selected || []).map(function (c) { return String(typeof c === 'object' ? c.id : c); }));
    return allCategories.map(function (c) {
      return '<label class="checkbox-item"><input type="checkbox" name="category_ids" value="' + esc(c.id) + '"' +
        (set.has(String(c.id)) ? ' checked' : '') + '> ' + esc(c.icon || '📖') + ' ' + esc(c.name) + '</label>';
    }).join('');
  }

  /* ---------- Dashboard ---------- */
  async function initDashboard() {
    var user = BVAuth.currentUser();
    var greeting = document.getElementById('dashGreeting');
    if (greeting) greeting.textContent = 'Assalomu alaykum, ' + (user.full_name || user.username || 'kitobxon') + '!';
    if (new URLSearchParams(location.search).get('toast')) BVApi.showToast('Kitobingiz muvaffaqiyatli nashr etildi');

    try {
      var stats = await BVApi.get('/dashboard/stats');
      var cards = [
        { icon: '📚', label: 'Kitoblarim', value: stats.books },
        { icon: '👁️', label: 'Jami ko\'rishlar', value: stats.total_views },
        { icon: '⭐', label: 'Sevimlilar', value: stats.total_favorites },
        { icon: '💬', label: 'Suhbatlar / o\'qilmagan', value: (stats.conversations || 0) + ' / ' + (stats.unread || 0) }
      ];
      document.getElementById('dashStats').innerHTML = cards.map(function (c) {
        return '<div class="stat-card"><span class="stat-icon">' + c.icon + '</span><span><strong>' +
          BVApi.formatNumber(c.value) + '</strong><small>' + esc(c.label) + '</small></span></div>';
      }).join('');
    } catch (e) {
      document.getElementById('dashStats').innerHTML = empty('Statistika yuklanmadi', e.message || 'Keyinroq qayta urinib ko\'ring.');
    }

    loadMyBooks();
    try {
      var activity = await BVApi.get('/dashboard/activity');
      var box = document.getElementById('dashActivity');
      box.innerHTML = (activity && activity.length)
        ? activity.slice(0, 8).map(function (a) {
          return '<div class="activity-item"><span class="activity-dot"></span><span>' + esc(a.text || a.type || 'Voqea') +
            '<small>' + esc(BVApi.formatDate(a.created_at)) + '</small></span></div>';
        }).join('')
        : '<p class="text-muted" style="font-size:13px">Hozircha faoliyat yo\'q.</p>';
    } catch (e) {
      document.getElementById('dashActivity').innerHTML = '<p class="text-muted" style="font-size:13px">Faoliyat yuklanmadi.</p>';
    }

    await loadCategories();
    var modal = document.getElementById('editBookModal');
    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-close-edit]') && modal) {
        modal.hidden = true;
        return;
      }
      var editBtn = e.target.closest('[data-edit-book]');
      if (editBtn) openEdit(editBtn.getAttribute('data-edit-book'));
      var delBtn = e.target.closest('[data-delete-book]');
      if (delBtn) deleteBook(delBtn.getAttribute('data-delete-book'));
    });
    if (modal) modal.addEventListener('click', function (e) { if (e.target === modal) modal.hidden = true; });

    var editForm = document.getElementById('editBookForm');
    if (editForm) editForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      var submit = editForm.querySelector('button[type="submit"]');
      submit.disabled = true;
      var data = new FormData(editForm);
      var payload = {
        title: String(data.get('title') || '').trim(),
        description: String(data.get('description') || ''),
        author_name: String(data.get('author_name') || ''),
        language: String(data.get('language') || ''),
        year: parseInt(data.get('year'), 10) || null,
        license: String(data.get('license') || ''),
        is_free: !!data.get('is_free'),
        price: parseFloat(data.get('price')) || 0,
        status: String(data.get('status') || 'published'),
        category_ids: data.getAll('category_ids').map(Number)
      };
      try {
        await BVApi.put('/books/' + encodeURIComponent(data.get('id')), payload);
        BVApi.showToast('Kitob ma\'lumotlari yangilandi');
        modal.hidden = true;
        loadMyBooks();
      } catch (err) {
        document.getElementById('editBookError').textContent = err.message;
      } finally { submit.disabled = false; }
    });
  }

  async function loadMyBooks() {
    var box = document.getElementById('dashBooks');
    if (!box) return;
    try {
      var books = await BVApi.get('/books/me') || [];
      myBooks = {};
      books.forEach(function (b) { myBooks[String(b.id)] = b; });
      if (!books.length) {
        box.innerHTML = empty('Kitoblar yo\'q', 'Hozircha hech qanday kitob qo\'shmadingiz.', '<a class="btn btn-primary" href="add-book.html">Birinchi kitobni qo\'shish</a>');
        return;
      }
      box.innerHTML = '<table class="data-table"><thead><tr><th>Kitob</th><th>Holati</th><th>Ko\'rish</th><th>Yaratilgan</th><th>Harakatlar</th></tr></thead><tbody>' +
        books.map(function (b) {
          return '<tr><td><div style="display:flex;align-items:center;gap:9px">' +
            (b.cover_url ? '<img class="table-thumb" src="' + esc(b.cover_url) + '" alt="">' : '<span class="table-thumb avatar avatar-fallback" style="border-radius:5px">' + esc((b.title || '?').charAt(0)) + '</span>') +
            '<span><a class="table-title" href="book-details.html?slug=' + encodeURIComponent(b.slug || b.id) + '">' + esc(b.title) + '</a>' +
            '<small style="display:block;color:var(--text-muted)">' + esc(b.author_name || '') + '</small></span></div></td>' +
            '<td><span class="status-pill' + (b.is_free ? ' free' : '') + '">' + esc(b.status || 'published') + '</span></td>' +
            '<td>' + BVApi.formatNumber(b.views) + '</td><td>' + esc(BVApi.formatDate(b.created_at)) + '</td>' +
            '<td><div class="table-actions">' +
              '<a class="btn btn-ghost btn-sm" href="book-details.html?slug=' + encodeURIComponent(b.slug || b.id) + '">Ko\'rish</a>' +
              '<button class="btn btn-outline btn-sm" type="button" data-edit-book="' + esc(b.id) + '">Tahrir</button>' +
              '<button class="btn btn-danger btn-sm" type="button" data-delete-book="' + esc(b.id) + '">O\'chirish</button>' +
            '</div></td></tr>';
        }).join('') + '</tbody></table>';
    } catch (err) {
      box.innerHTML = empty('Kitoblar yuklanmadi', err.message || 'Qayta urinib ko\'ring.');
    }
  }

  function openEdit(id) {
    var book = myBooks[String(id)];
    var form = document.getElementById('editBookForm');
    var modal = document.getElementById('editBookModal');
    if (!book || !form || !modal) return;
    document.getElementById('editBookError').textContent = '';
    form.querySelector('[name="id"]').value = book.id;
    form.querySelector('[name="title"]').value = book.title || '';
    form.querySelector('[name="description"]').value = book.description || '';
    form.querySelector('[name="author_name"]').value = book.author_name || '';
    form.querySelector('[name="language"]').value = book.language || '';
    form.querySelector('[name="year"]').value = book.year || '';
    form.querySelector('[name="license"]').value = book.license || '';
    form.querySelector('[name="price"]').value = book.price || 0;
    form.querySelector('[name="is_free"]').checked = !!book.is_free;
    form.querySelector('[name="status"]').value = book.status || 'published';
    document.getElementById('editBookCategories').innerHTML = categoryCheckboxes(book.categories || []);
    modal.hidden = false;
    modal.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  async function deleteBook(id) {
    if (!window.confirm('Bu kitobni o\'chirishga ishonchingiz komilmi?')) return;
    try {
      await BVApi.del('/books/' + encodeURIComponent(id));
      BVApi.showToast('Kitob o\'chirildi');
      loadMyBooks();
    } catch (err) { BVApi.showToast(err.message, 'error'); }
  }

  /* ---------- Add book ---------- */
  async function initAddBook() {
    var cats = await loadCategories();
    var box = document.getElementById('addBookCategories');
    if (box) box.innerHTML = cats.length ? cats.map(function (c) {
      return '<label class="checkbox-item"><input type="checkbox" name="category_ids" value="' + esc(c.id) + '"> ' +
        esc(c.icon || '📖') + ' ' + esc(c.name) + '</label>';
    }).join('') : '<span class="text-muted">Kategoriyalar topilmadi</span>';

    var cover = document.getElementById('bookCover');
    var preview = document.getElementById('coverPreview');
    if (cover) cover.addEventListener('change', function () {
      var file = cover.files[0];
      if (!file || !preview) return;
      preview.classList.remove('empty');
      preview.src = URL.createObjectURL(file);
    });

    function fileNames(inputId, previewId) {
      var input = document.getElementById(inputId);
      var out = document.getElementById(previewId);
      if (!input || !out) return;
      input.addEventListener('change', function () {
        out.textContent = input.files.length ? Array.from(input.files).map(function (f) { return f.name; }).join(', ') : 'Fayl tanlanmagan';
      });
    }
    fileNames('bookImages', 'imagesPreview');
    fileNames('bookFiles', 'filesPreview');

    var form = document.getElementById('addBookForm');
    if (!form) return;
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var errorBox = document.getElementById('addBookError');
      errorBox.textContent = '';
      var submit = form.querySelector('button[type="submit"]');
      var title = form.querySelector('[name="title"]').value.trim();
      var author = form.querySelector('[name="author_name"]').value.trim();
      var desc = form.querySelector('[name="description"]').value.trim();
      var files = document.getElementById('bookFiles').files;
      if (!title || !author || !desc) { errorBox.textContent = 'Nomi, muallif va tavsif maydonlarini to\'ldiring.'; return; }
      if (!files.length) { errorBox.textContent = 'Kamida bitta kitob faylini yuklang.'; return; }

      var fd = new FormData();
      fd.append('title', title);
      fd.append('description', desc);
      fd.append('author_name', author);
      fd.append('language', form.querySelector('[name="language"]').value.trim() || 'uz');
      fd.append('year', String(parseInt(form.querySelector('[name="year"]').value, 10) || new Date().getFullYear()));
      fd.append('license', form.querySelector('[name="license"]').value.trim());
      fd.append('is_free', document.getElementById('bookIsFree').checked ? 'true' : 'false');
      fd.append('price', String(parseFloat(form.querySelector('[name="price"]').value) || 0));
      form.querySelectorAll('input[name="category_ids"]:checked').forEach(function (cb) { fd.append('category_ids', cb.value); });
      var coverFile = document.getElementById('bookCover').files[0];
      if (coverFile) fd.append('cover', coverFile);
      Array.from(document.getElementById('bookImages').files).forEach(function (f) { fd.append('images', f); });
      Array.from(files).forEach(function (f) { fd.append('files', f); });

      submit.disabled = true;
      submit.textContent = 'Yuklanmoqda...';
      try {
        await BVApi.upload('/books', fd);
        BVApi.showToast('Kitob muvaffaqiyatli qo\'shildi');
        location.href = 'dashboard.html?toast=1';
      } catch (err) {
        errorBox.textContent = err.message || 'Kitobni yuklab bo\'lmadi.';
        submit.disabled = false;
        submit.textContent = 'Kitobni nashr etish';
      }
    });
  }

  /* ---------- Profile ---------- */
  function miniBookCard(b) {
    var cover = b.cover_url
      ? '<img src="' + esc(b.cover_url) + '" alt="" loading="lazy" onerror="this.style.display=\'none\';var f=this.parentElement.querySelector(\'.book-cover-fallback\');if(f)f.style.display=\'grid\'">' +
        '<div class="book-cover-fallback" style="display:none">' + esc(b.title) + '<small>' + esc(b.author_name || '') + '</small></div>'
      : '<div class="book-cover-fallback">' + esc(b.title) + '<small>' + esc(b.author_name || '') + '</small></div>';
    return '<article class="book-card"><a class="book-cover" href="book-details.html?slug=' + encodeURIComponent(b.slug || b.id) + '">' +
      cover + '</a>' +
      '<div class="book-card-body"><a class="book-card-title" href="book-details.html?slug=' + encodeURIComponent(b.slug || b.id) + '">' + esc(b.title) + '</a>' +
      '<span class="book-card-author">' + esc(b.author_name || '') + '</span>' +
      '<div class="book-card-meta"><span class="rating">★ ' + (Number(b.rating_avg || 0)).toFixed(1) + '</span><span>' + BVApi.formatNumber(b.views) + ' ko\'rish</span></div></div></article>';
  }

  async function initProfile() {
    var root = document.getElementById('profileRoot');
    if (!root) return;
    var params = new URLSearchParams(location.search);
    var me = BVAuth.currentUser();
    var username = params.get('u') || (me && me.username) || '';
    if (!username) { root.innerHTML = empty('Profil topilmadi', 'Tizimga kiring yoki foydalanuvchi nomini ko\'rsating.'); return; }

    try {
      var data = await BVApi.get('/users/' + encodeURIComponent(username));
      var u = data.user || {};
      var stats = data.stats || {};
      var isOwn = me && String(me.id) === String(u.id);
      root.innerHTML =
        '<div class="profile-header">' + BVAuth.avatar(u, 'lg') +
          '<div><h1>' + esc(u.full_name || u.username) + '</h1><span class="handle">@' + esc(u.username) + '</span>' +
            (u.bio ? '<p>' + esc(u.bio) + '</p>' : '<p style="color:var(--text-muted)">Hozircha bio yozilmagan.</p>') +
          '</div><div class="profile-actions">' +
            (isOwn
              ? '<a class="btn btn-primary btn-sm" href="add-book.html">+ Kitob qo\'shish</a><a class="btn btn-ghost btn-sm" href="dashboard.html">Panelim</a>'
              : (me ? '<button class="btn ' + (data.following ? 'btn-ghost' : 'btn-primary') + ' btn-sm" type="button" data-follow="' + esc(u.username) + '">' +
                  (data.following ? '✓ O\'qilmoqdaman' : '+ Kuzatib borish') + '</button>' : '<a class="btn btn-primary btn-sm" href="login.html?next=' + encodeURIComponent('profile.html?u=' + username) + '">Kirish</a>')) +
          '</div></div>' +
        '<div class="panel" style="margin-top:16px"><div class="profile-stats">' +
          '<div><strong>' + BVApi.formatNumber(stats.books) + '</strong><span>Kitoblar</span></div>' +
          '<div><strong>' + BVApi.formatNumber(stats.views) + '</strong><span>Ko\'rishlar</span></div>' +
          '<div><strong>' + BVApi.formatNumber(stats.favorites) + '</strong><span>Sevimlilar</span></div>' +
          '<div><strong>' + esc(BVApi.formatDate(u.created_at)) + '</strong><span>Qo\'shilgan sana</span></div>' +
        '</div></div>' +
        (isOwn ? '<div class="profile-grid"><div>' +
          '<div class="panel"><div class="panel-head"><h3>Profilni tahrirlash</h3></div>' +
            '<form id="profileEditForm"><div class="field"><label>To\'liq ism</label><input name="full_name" value="' + esc(u.full_name || '') + '"></div>' +
            '<div class="field"><label>Haqingizda</label><textarea name="bio" rows="4" placeholder="O\'zingiz haqingizda yozing...">' + esc(u.bio || '') + '</textarea></div>' +
            '<button class="btn btn-primary btn-block" type="submit">Saqlash</button></form>' +
          '</div><div class="panel"><div class="panel-head"><h3>Avatar yuklash</h3></div>' +
            '<div class="avatar-preview">' + BVAuth.avatar(u, 'lg') + '<input type="file" id="avatarInput" accept="image/*"></div>' +
            '<button class="btn btn-ghost btn-block" type="button" id="avatarUploadBtn">Rasmni yuklash</button></div>' +
        '</div><div>' : '<div style="margin-top:20px">') +
          '<div class="panel"><div class="panel-head"><h2>' + (isOwn ? 'Mening kitoblarim' : 'Kitoblari') + '</h2>' +
            '<span class="badge-pill">' + ((data.books || []).length) + '</span></div>' +
            ((data.books || []).length ? '<div class="book-grid">' + data.books.map(miniBookCard).join('') + '</div>'
              : empty('Kitoblar yo\'q', 'Bu foydalanuvchi hozircha kitob qo\'shmagan.')) + '</div>' +
        '</div>' + (isOwn ? '</div>' : '');

      var followBtn = root.querySelector('[data-follow]');
      if (followBtn) followBtn.addEventListener('click', async function () {
        followBtn.disabled = true;
        try {
          var result = await BVApi.post('/users/' + encodeURIComponent(u.username) + '/follow');
          followBtn.textContent = result.following ? '✓ O\'qilmoqdaman' : '+ Kuzatib borish';
          followBtn.className = 'btn btn-sm ' + (result.following ? 'btn-ghost' : 'btn-primary');
          BVApi.showToast(result.following ? 'Kuzatib borish boshlandi' : 'Kuzatish bekor qilindi');
        } catch (err) { BVApi.showToast(err.message, 'error'); }
        finally { followBtn.disabled = false; }
      });

      var editForm = document.getElementById('profileEditForm');
      if (editForm) editForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var btn = editForm.querySelector('button[type="submit"]');
        btn.disabled = true;
        try {
          var updated = await BVApi.put('/users/me', {
            full_name: editForm.querySelector('[name="full_name"]').value.trim(),
            bio: editForm.querySelector('[name="bio"]').value.trim()
          });
          BVAuth.setUser(updated);
          BVApi.showToast('Profil ma\'lumotlari saqlandi');
          initProfile();
        } catch (err) { BVApi.showToast(err.message, 'error'); }
        finally { btn.disabled = false; }
      });

      var avatarBtn = document.getElementById('avatarUploadBtn');
      if (avatarBtn) avatarBtn.addEventListener('click', async function () {
        var input = document.getElementById('avatarInput');
        var file = input && input.files[0];
        if (!file) { BVApi.showToast('Avval rasm tanlang', 'error'); return; }
        var fd = new FormData();
        fd.append('file', file);
        avatarBtn.disabled = true;
        try {
          var updated = await BVApi.upload('/users/me/avatar', fd);
          BVAuth.setUser(updated);
          BVApi.showToast('Avatar yangilandi');
          initProfile();
        } catch (err) { BVApi.showToast(err.message, 'error'); }
        finally { avatarBtn.disabled = false; }
      });
    } catch (err) {
      root.innerHTML = empty('Foydalanuvchi topilmadi', err.message || 'Boshqa profilni ko\'ring.');
    }
  }

  /* ---------- Boot ---------- */
  BVAuth.ready.then(function () {
    if (page === 'dashboard') {
      if (BVAuth.requireAuth()) initDashboard();
    } else if (page === 'add-book') {
      if (BVAuth.requireAuth()) initAddBook();
    } else if (page === 'profile') {
      initProfile();
    }
  });
})();
