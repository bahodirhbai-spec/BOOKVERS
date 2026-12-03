/* BOOKVERSE shared shell, authentication, theme and notification helpers. */
(function () {
  'use strict';

  var USER_KEY = 'bv_user';
  var THEME_KEY = 'bv_theme';
  var PROTECTED = ['dashboard.html', 'add-book.html', 'chat.html'];
  var t = function (key) { return window.BVI18n ? BVI18n.t(key) : key; };

  function languageSwitcher() {
    return '<div class="lang-switch" role="group" aria-label="Til / Language / Язык">' +
      '<button type="button" data-lang-btn="uz">UZ</button>' +
      '<button type="button" data-lang-btn="en">EN</button>' +
      '<button type="button" data-lang-btn="ru">RU</button>' +
      '</div>';
  }
  var user = null;
  var readyResolve;
  var ready = new Promise(function (resolve) { readyResolve = resolve; });

  function loadStoredUser() {
    try {
      var raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function currentUser() { return user; }

  function setUser(next) {
    user = next || null;
    try {
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
      else localStorage.removeItem(USER_KEY);
    } catch (e) { /* storage unavailable */ }
    BVApi.emitAuthChange(user);
    renderShell();
    if (user) loadNotifications();
  }

  function applyTheme(theme) {
    var value = theme === 'light' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, value); } catch (e) { /* ignore */ }
    document.documentElement.setAttribute('data-theme', value);
    document.querySelectorAll('[data-theme-toggle]').forEach(function (button) {
      button.setAttribute('aria-label', value === 'dark' ? t('theme.light') : t('theme.dark'));
      button.innerHTML = value === 'dark'
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.2 8.2 0 0 1 9.5 4 8.4 8.4 0 1 0 20 14.5Z"/></svg>';
    });
    document.dispatchEvent(new CustomEvent('bv:theme', { detail: { theme: value } }));
  }

  function toggleTheme() {
    applyTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
  }

  function avatar(userObj, size) {
    var cls = 'avatar' + (size ? ' avatar-' + size : '');
    if (userObj && userObj.avatar_url) {
      return '<img class="' + cls + '" src="' + BVApi.escapeHtml(userObj.avatar_url) + '" alt="">';
    }
    var name = (userObj && (userObj.full_name || userObj.username)) || '?';
    return '<span class="' + cls + ' avatar-fallback">' + BVApi.escapeHtml(String(name).trim().charAt(0).toUpperCase()) + '</span>';
  }

  function navbarHTML() {
    var links = '';
    var actions = '';
    if (user) {
      links =
        '<a href="index.html" data-nav="home">' + t('nav.home') + '</a>' +
        '<a href="library.html" data-nav="library">' + t('nav.library') + '</a>' +
        '<a href="dashboard.html" data-nav="dashboard">' + t('nav.dashboard') + '</a>' +
        '<a href="add-book.html" data-nav="add-book">' + t('nav.add') + '</a>' +
        '<a href="chat.html" data-nav="chat">' + t('nav.chat') + '</a>';
      actions =
        '<div class="nav-user">' +
          '<a class="user-chip" href="profile.html?u=' + encodeURIComponent(user.username || '') + '">' +
            avatar(user, 'sm') + '<span class="user-chip-name">' + BVApi.escapeHtml(user.username || 'Profil') + '</span>' +
          '</a>' +
          '<button class="btn btn-ghost btn-sm" type="button" data-logout>' + t('nav.logout') + '</button>' +
        '</div>';
    } else {
      links =
        '<a href="index.html" data-nav="home">' + t('nav.home') + '</a>' +
        '<a href="library.html" data-nav="library">' + t('nav.library') + '</a>' +
        '<a href="library.html?sort=popular">' + t('nav.latest') + '</a>';
      actions =
        '<a class="btn btn-ghost btn-sm" href="login.html">' + t('nav.login') + '</a>' +
        '<a class="btn btn-primary btn-sm" href="register.html">' + t('nav.register') + '</a>';
    }

    // Auth/profile shortcuts live inside the mobile dropdown so the compact
    // header can keep the bell and menu button on the right edge.
    var mobileAuth = user
      ? '<div class="nav-mobile-auth">' +
          '<a href="profile.html?u=' + encodeURIComponent(user.username || '') + '">' + t('nav.profile') + '</a>' +
          '<button type="button" data-logout>' + t('nav.logout') + '</button>' +
        '</div>'
      : '<div class="nav-mobile-auth">' +
          '<a href="login.html">' + t('nav.login') + '</a>' +
          '<a href="register.html">' + t('nav.register') + '</a>' +
        '</div>';

    var bell = user
      ? '<div class="header-notifications"><div class="notification-wrap">' +
          '<button class="icon-btn" type="button" data-notifications aria-label="' + t('nav.notifications') + '" aria-expanded="false">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>' +
            '<span class="badge" data-unread-badge hidden>0</span>' +
          '</button>' +
          '<div class="notifications-panel" data-notifications-panel hidden></div>' +
        '</div></div>'
      : '';

    return '<header class="site-header">' +
      '<div class="container nav-inner">' +
        '<a class="brand" href="index.html" aria-label="' + t('nav.brandAria') + '">' +
          '<img src="assets/images/logo.svg" alt="" class="brand-logo" onerror="this.style.display=\'none\'">' +
          '<span>BOOK<span class="brand-accent">VERSE</span></span>' +
        '</a>' +
        '<form class="nav-search" data-nav-search role="search">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
          '<input type="search" name="q" placeholder="Kitob yoki muallif qidirish..." data-i18n-placeholder="nav.searchPlaceholder" aria-label="Kitob qidirish" value="' + BVApi.escapeHtml(currentQuery()) + '">' +
          '<button type="submit" class="btn btn-primary btn-sm" data-i18n="nav.search">Qidirish</button>' +
        '</form>' +
        '<div class="nav-right">' +
          bell +
          '<button class="icon-btn mobile-menu-btn" type="button" data-mobile-menu aria-label="' + t('nav.menu') + '" aria-expanded="false" aria-controls="siteNav">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>' +
          '</button>' +
        '</div>' +
        '<nav class="nav-links" id="siteNav" data-nav-links>' + links + mobileAuth + '</nav>' +
        '<div class="nav-actions">' + actions + languageSwitcher() +
          '<button class="icon-btn theme-toggle" type="button" data-theme-toggle aria-label="Mavzuni almashtirish"></button>' +
        '</div>' +
      '</div>' +
    '</header>';
  }

  function currentQuery() {
    try { return new URLSearchParams(location.search).get('q') || ''; } catch (e) { return ''; }
  }

  function footerHTML() {
    return '<footer class="site-footer">' +
      '<div class="container footer-grid">' +
        '<div>' +
          '<a class="brand" href="index.html"><span>BOOK<span class="brand-accent">VERSE</span></span></a>' +
          '<p class="footer-tagline">' + t('footer.tagline') + '</p>' +
        '</div>' +
        '<div class="footer-col"><h4>' + t('footer.pages') + '</h4>' +
          '<a href="index.html">' + t('nav.home') + '</a><a href="library.html">' + t('nav.library') + '</a>' +
          '<a href="add-book.html">' + t('nav.add') + '</a><a href="dashboard.html">' + t('nav.dashboard') + '</a></div>' +
        '<div class="footer-col"><h4>' + t('footer.help') + '</h4>' +
          '<a href="library.html?q=&sort=popular">' + t('footer.popular') + '</a>' +
          '<a href="library.html?sort=newest">' + t('footer.new') + '</a>' +
          '<a href="chat.html">' + t('footer.messages') + '</a></div>' +
        '<div class="footer-col"><h4>' + t('footer.about') + '</h4>' +
          '<p>' + t('footer.aboutText') + '</p></div>' +
      '</div>' +
      '<div class="container footer-bottom"><span>© ' + new Date().getFullYear() + ' BOOKVERSE. ' + t('footer.rights') + '</span>' +
        '<span>' + t('footer.booksLine') + '</span></div>' +
    '</footer>';
  }

  function renderShell() {
    var nav = document.querySelector('[data-bv-navbar]');
    var footer = document.querySelector('[data-bv-footer]');
    if (nav) nav.innerHTML = navbarHTML();
    if (footer) footer.innerHTML = footerHTML();
    highlightNav();
    applyTheme(document.documentElement.getAttribute('data-theme') || 'dark');
    if (window.BVI18n) {
      BVI18n.apply(document);
      document.querySelectorAll('[data-lang-btn]').forEach(function (button) {
        var active = button.getAttribute('data-lang-btn') === BVI18n.get();
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
        button.addEventListener('click', function () { BVI18n.set(button.getAttribute('data-lang-btn')); });
      });
    }
    if (nav) {
      var form = nav.querySelector('[data-nav-search]');
      if (form) form.addEventListener('submit', function (event) {
        event.preventDefault();
        var input = form.querySelector('input[name="q"]');
        var q = input ? input.value.trim() : '';
        location.href = 'library.html' + (q ? '?q=' + encodeURIComponent(q) : '');
      });
    }
  }

  function highlightNav() {
    var page = (location.pathname.split('/').pop() || 'index.html').replace(/^$/, 'index.html');
    var key = page.replace('.html', '');
    document.querySelectorAll('[data-nav]').forEach(function (link) {
      if (link.getAttribute('data-nav') === key) link.classList.add('active');
    });
  }

  async function refreshUser() {
    // The session cookie is httpOnly, so JavaScript cannot detect it. Always
    // ask the API who we are; this restores the session after localStorage is
    // cleared and clears stale UI when the session expires.
    try {
      var me = await BVApi.get('/auth/me');
      setUser(me);
      return me;
    } catch (e) {
      if (e && e.status === 401) setUser(null);
      else if (!user) setUser(null); // network error keeps a cached profile if present
      return null;
    }
  }

  function syncAuthLinks() {
    var next = '';
    try { next = new URLSearchParams(location.search).get('next') || ''; } catch (e) { next = ''; }
    var suffix = next ? '?next=' + encodeURIComponent(next) : '';
    document.querySelectorAll('[data-auth-register-link]').forEach(function (link) {
      link.href = 'register.html' + suffix;
    });
    document.querySelectorAll('[data-auth-login-link]').forEach(function (link) {
      link.href = 'login.html' + suffix;
    });
  }

  function renderAuthContext() {
    syncAuthLinks();
    var params;
    try { params = new URLSearchParams(location.search); } catch (e) { params = new URLSearchParams(); }
    var next = params.get('next') || '';
    var reason = params.get('reason') || '';
    var isReader = /reader\.html/i.test(next) || reason === 'reader';

    var resetDone = document.getElementById('loginResetDone');
    if (resetDone) resetDone.hidden = params.get('reset') !== '1';

    var authNotice = document.getElementById('authRequiredNotice');
    if (authNotice) {
      if (next || reason === 'auth' || reason === 'reader') {
        authNotice.innerHTML = '<span>' + t(isReader ? 'auth.needReader' : 'auth.needLogin') + '</span> ' +
          '<a href="register.html' + (next ? '?next=' + encodeURIComponent(next) : '') + '">' +
          t('nav.register') + '</a>';
        authNotice.hidden = false;
      } else {
        authNotice.hidden = true;
        authNotice.innerHTML = '';
      }
    }

    var registerNotice = document.getElementById('registerRequiredNotice');
    if (registerNotice) {
      if (next || reason === 'auth' || reason === 'reader') {
        registerNotice.innerHTML = '<span>' + t(isReader ? 'auth.registerForReader' : 'auth.registerToContinue') + '</span>';
        registerNotice.hidden = false;
      } else {
        registerNotice.hidden = true;
        registerNotice.innerHTML = '';
      }
    }
  }

  function renderLoginNotice() {
    var notice = document.getElementById('loginAlready');
    if (!notice) return;
    if (!user) { notice.hidden = true; return; }
    notice.hidden = false;
    var name = notice.querySelector('[data-login-name]');
    if (name) name.textContent = user.username || user.full_name || user.email || 'account';
    var btn = notice.querySelector('[data-login-logout]');
    if (btn && !btn.dataset.bound) {
      btn.dataset.bound = '1';
      btn.addEventListener('click', function () { logout(); });
    }
  }

  function requireAuth(next) {
    if (user) return true;
    var target = next || location.pathname.split('/').pop() + location.search;
    location.href = 'login.html?next=' + encodeURIComponent(target);
    return false;
  }

  async function logout() {
    try { await BVApi.post('/auth/logout'); } catch (e) { /* clear locally anyway */ }
    setUser(null);
    BVApi.showToast('Siz tizimdan chiqdingiz', 'success');
    location.href = 'index.html';
  }

  function safeNext(value) {
    if (!value) return 'dashboard.html';
    if (/^https?:\/\//i.test(value) || value.indexOf('//') === 0) return 'dashboard.html';
    if (value.indexOf('login') === 0 || value.indexOf('register') === 0) return 'dashboard.html';
    return value;
  }

  function bindAuthForms() {
    var loginForm = document.getElementById('loginForm');
    if (loginForm) loginForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      var errorBox = loginForm.querySelector('[data-form-error]');
      var submit = loginForm.querySelector('button[type="submit"]');
      if (errorBox) errorBox.textContent = '';
      var payload = {
        email: (loginForm.querySelector('[name="email"]') || {}).value.trim(),
        password: (loginForm.querySelector('[name="password"]') || {}).value
      };
      if (!payload.email || !payload.password) {
        if (errorBox) errorBox.textContent = 'Iltimos, email va parolni kiriting.';
        return;
      }
      if (submit) submit.disabled = true;
      try {
        var me = await BVApi.post('/auth/login', payload);
        setUser(me);
        BVApi.showToast('Xush kelibsiz, ' + (me.username || me.full_name || 'kitobxon') + '!');
        location.href = safeNext(new URLSearchParams(location.search).get('next'));
      } catch (err) {
        if (errorBox) errorBox.textContent = err.message || 'Kirish muvaffaqiyatsiz tugadi.';
      } finally {
        if (submit) submit.disabled = false;
      }
    });

    var registerForm = document.getElementById('registerForm');
    if (registerForm) registerForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      var errorBox = registerForm.querySelector('[data-form-error]');
      var submit = registerForm.querySelector('button[type="submit"]');
      if (errorBox) errorBox.textContent = '';
      var data = new FormData(registerForm);
      var payload = {
        username: String(data.get('username') || '').trim(),
        email: String(data.get('email') || '').trim(),
        password: String(data.get('password') || ''),
        full_name: String(data.get('full_name') || '').trim()
      };
      var confirm = String(data.get('confirm_password') || '');
      if (!payload.username || !payload.email || !payload.full_name || !payload.password) {
        if (errorBox) errorBox.textContent = 'Barcha maydonlarni to\'ldiring.';
        return;
      }
      if (payload.password.length < 8) {
        if (errorBox) errorBox.textContent = 'Parol kamida 8 belgidan iborat bo\'lishi kerak.';
        return;
      }
      if (payload.password !== confirm) {
        if (errorBox) errorBox.textContent = 'Parollar mos kelmadi.';
        return;
      }
      if (submit) submit.disabled = true;
      try {
        var me = await BVApi.post('/auth/register', payload);
        setUser(me);
        BVApi.showToast('Ro\'yxatdan muvaffaqiyatli o\'tdingiz!');
        location.href = safeNext(new URLSearchParams(location.search).get('next'));
      } catch (err) {
        if (errorBox) errorBox.textContent = err.message || 'Ro\'yxatdan o\'tish muvaffaqiyatsiz tugadi.';
      } finally {
        if (submit) submit.disabled = false;
      }
    });

    var forgotForm = document.getElementById('forgotForm');
    if (forgotForm) forgotForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      var errorBox = forgotForm.querySelector('[data-form-error]');
      var result = document.getElementById('forgotResult');
      var submit = forgotForm.querySelector('button[type="submit"]');
      if (errorBox) errorBox.textContent = '';
      if (result) { result.hidden = true; result.textContent = ''; }
      var login = String((forgotForm.querySelector('[name="login"]') || {}).value || '').trim();
      if (!login) {
        if (errorBox) errorBox.textContent = 'Email yoki foydalanuvchi nomini kiriting.';
        return;
      }
      if (submit) submit.disabled = true;
      try {
        var data = await BVApi.post('/auth/forgot-password', { login: login });
        if (result) {
          result.innerHTML = '';
          var msg = document.createElement('span');
          msg.textContent = (data && data.message) || "Agar hisob mavjud bo'lsa, tiklash havolasi yuborildi.";
          result.appendChild(msg);
          if (data && data.reset_url) {
            var go = document.createElement('a');
            go.className = 'btn btn-primary btn-sm';
            var href = data.reset_url;
            try {
              var parsed = new URL(href, location.origin);
              href = parsed.pathname + parsed.search + parsed.hash;
            } catch (e) { /* keep the absolute URL */ }
            go.href = href;
            go.textContent = t('auth.openReset');
            go.style.marginLeft = '10px';
            go.style.textDecoration = 'none';
            result.appendChild(go);
          }
          result.hidden = false;
        }
        forgotForm.reset();
      } catch (err) {
        if (errorBox) errorBox.textContent = err.message || 'So\'rov yuborilmadi.';
      } finally {
        if (submit) submit.disabled = false;
      }
    });

    var resetForm = document.getElementById('resetForm');
    if (resetForm) {
      var tokenInput = resetForm.querySelector('[name="token"]');
      var token = '';
      try { token = new URLSearchParams(location.search).get('token') || ''; } catch (e) { token = ''; }
      if (tokenInput) tokenInput.value = token;
      var invalidBox = document.getElementById('resetInvalid');
      if (!token && invalidBox) invalidBox.hidden = false;
      resetForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        var errorBox = resetForm.querySelector('[data-form-error]');
        var result = document.getElementById('resetResult');
        var submit = resetForm.querySelector('button[type="submit"]');
        if (errorBox) errorBox.textContent = '';
        if (result) { result.hidden = true; result.textContent = ''; }
        var password = String((resetForm.querySelector('[name="password"]') || {}).value || '');
        var confirm = String((resetForm.querySelector('[name="confirm_password"]') || {}).value || '');
        if (!token) {
          if (errorBox) errorBox.textContent = 'Tiklash havolasi topilmadi. Qaytadan so\'rov yuboring.';
          return;
        }
        if (password.length < 8) {
          if (errorBox) errorBox.textContent = 'Parol kamida 8 belgidan iborat bo\'lishi kerak.';
          return;
        }
        if (password !== confirm) {
          if (errorBox) errorBox.textContent = 'Parollar mos kelmadi.';
          return;
        }
        if (submit) submit.disabled = true;
        try {
          var data = await BVApi.post('/auth/reset-password', { token: token, password: password });
          if (result) {
            result.textContent = (data && data.message) || 'Parolingiz yangilandi.';
            result.hidden = false;
          }
          BVApi.showToast((data && data.message) || 'Parolingiz yangilandi');
          setTimeout(function () { location.href = 'login.html?reset=1'; }, 1600);
        } catch (err) {
          if (errorBox) errorBox.textContent = err.message || 'Parolni yangilab bo\'lmadi.';
          if (invalidBox) invalidBox.hidden = false;
        } finally {
          if (submit) submit.disabled = false;
        }
      });
    }
  }

  async function loadNotifications() {
    try {
      var items = await BVApi.get('/notifications');
      var unread = items.filter(function (n) { return !n.is_read; }).length;
      document.querySelectorAll('[data-unread-badge]').forEach(function (badge) {
        badge.textContent = unread > 9 ? '9+' : String(unread);
        badge.hidden = unread === 0;
      });
      document.querySelectorAll('[data-notifications-panel]').forEach(function (panel) {
        if (!items.length) {
          panel.innerHTML = '<div class="notifications-empty">Hozircha bildirishnomalar yo\'q</div>';
          return;
        }
        panel.innerHTML = '<div class="notifications-head"><strong>Bildirishnomalar</strong>' +
          (unread ? '<button type="button" data-read-notifications>Barchasini o\'qilgan deb belgilash</button>' : '') + '</div>' +
          '<div class="notifications-list">' + items.slice(0, 12).map(function (n) {
            return '<a class="notification-item' + (n.is_read ? '' : ' unread') + '" href="' + BVApi.escapeHtml(n.link || '#') + '">' +
              '<span class="notification-dot"></span><span><strong>' + BVApi.escapeHtml(n.title || 'Bildirishnoma') + '</strong>' +
              '<small>' + BVApi.escapeHtml(n.text || '') + '</small>' +
              '<em>' + BVApi.escapeHtml(BVApi.formatDate(n.created_at)) + '</em></span></a>';
          }).join('') + '</div>';
      });
    } catch (e) { /* notifications are optional */ }
  }

  function setMenuOpen(open) {
    var links = document.querySelector('[data-nav-links]');
    var button = document.querySelector('[data-mobile-menu]');
    if (links) links.classList.toggle('is-open', !!open);
    if (button) button.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function bindGlobalEvents() {
    document.addEventListener('click', async function (event) {
      var themeButton = event.target.closest('[data-theme-toggle]');
      if (themeButton) { toggleTheme(); return; }

      var logoutButton = event.target.closest('[data-logout]');
      if (logoutButton) { event.preventDefault(); logout(); return; }

      var menuButton = event.target.closest('[data-mobile-menu]');
      if (menuButton) {
        var links = document.querySelector('[data-nav-links]');
        setMenuOpen(!(links && links.classList.contains('is-open')));
        return;
      }

      var bell = event.target.closest('[data-notifications]');
      if (bell) {
        event.preventDefault();
        var panel = document.querySelector('[data-notifications-panel]');
        if (panel) {
          panel.hidden = !panel.hidden;
          bell.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');
          if (!panel.hidden) loadNotifications();
        }
        return;
      }

      var readAll = event.target.closest('[data-read-notifications]');
      if (readAll) {
        event.preventDefault();
        try {
          await BVApi.post('/notifications/read');
          loadNotifications();
          BVApi.showToast('Bildirishnomalar o\'qilgan deb belgilandi');
        } catch (err) { BVApi.showToast(err.message, 'error'); }
        return;
      }

      if (!event.target.closest('.notification-wrap')) {
        document.querySelectorAll('[data-notifications-panel]').forEach(function (p) { p.hidden = true; });
      }

      // Clicking a link inside the mobile menu (or anywhere outside it) closes it.
      if (event.target.closest('[data-nav-links] a')) {
        setMenuOpen(false);
      } else if (!event.target.closest('[data-nav-links]') && !event.target.closest('[data-mobile-menu]')) {
        setMenuOpen(false);
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        document.querySelectorAll('[data-notifications-panel]').forEach(function (p) { p.hidden = true; });
      }
    });

    document.addEventListener('bv:lang', function () { renderShell(); renderAuthContext(); });

    document.addEventListener('bv:unauthorized', function () {
      setUser(null);
      var page = (location.pathname.split('/').pop() || '').replace(/^$/, 'index.html');
      if (PROTECTED.indexOf(page) !== -1) {
        location.href = 'login.html?next=' + encodeURIComponent(page + location.search);
      }
    });
  }

  user = loadStoredUser();
  bindGlobalEvents();
  var started = false;
  function init() {
    if (started) return;
    started = true;
    renderShell();
    renderAuthContext();
    bindAuthForms();
    refreshUser().then(function () { renderLoginNotice(); readyResolve(currentUser()); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.BVTheme = { apply: applyTheme, toggle: toggleTheme };
  window.BVAuth = {
    ready: ready,
    refresh: refreshUser,
    currentUser: currentUser,
    setUser: setUser,
    requireAuth: requireAuth,
    logout: logout,
    renderShell: renderShell,
    avatar: avatar,
    applyTheme: applyTheme,
    toggleTheme: toggleTheme,
    loadNotifications: loadNotifications,
    isLoggedIn: function () { return !!user; }
  };
})();
