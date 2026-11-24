/* BOOKVERSE API helper — same-origin requests to the FastAPI backend. */
(function () {
  'use strict';

  function getTokenFromCookie() {
    try {
      var pairs = document.cookie ? document.cookie.split(';') : [];
      for (var i = 0; i < pairs.length; i++) {
        var parts = pairs[i].trim().split('=');
        var name = decodeURIComponent(parts.shift());
        if (/token|jwt|auth|session/i.test(name)) {
          return decodeURIComponent(parts.join('='));
        }
      }
    } catch (e) { /* cookies may be unavailable */ }
    return null;
  }

  function normalizePath(path) {
    var p = String(path || '');
    if (/^https?:\/\//i.test(p)) return p;
    if (p.indexOf('/api/') === 0) return p;
    return '/api/v1/' + p.replace(/^\/+/, '');
  }

  function qs(params) {
    if (!params) return '';
    var out = [];
    Object.keys(params).forEach(function (key) {
      var value = params[key];
      if (value === null || value === undefined || value === '') return;
      if (Array.isArray(value)) {
        value.forEach(function (v) { out.push(encodeURIComponent(key) + '=' + encodeURIComponent(v)); });
      } else {
        out.push(encodeURIComponent(key) + '=' + encodeURIComponent(value));
      }
    });
    return out.length ? '?' + out.join('&') : '';
  }

  function messageFrom(data, status) {
    if (typeof data === 'string' && data) return data;
    if (!data || typeof data !== 'object') return 'Server xatosi (' + status + ')';
    var detail = data.detail || data.message || data.error;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      return detail.map(function (d) {
        if (typeof d === 'string') return d;
        return d && d.msg ? d.msg : JSON.stringify(d);
      }).join('; ');
    }
    if (detail && typeof detail === 'object') return JSON.stringify(detail);
    return 'Server xatosi (' + status + ')';
  }

  async function request(path, options) {
    options = options || {};
    var url = normalizePath(path);
    if (options.params) url += qs(options.params);

    var headers = Object.assign({ 'Accept': 'application/json' }, options.headers || {});
    var body = options.body;
    if (body !== undefined && body !== null && !(body instanceof FormData) && typeof body !== 'string') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }

    var response;
    try {
      response = await fetch(url, {
        method: options.method || 'GET',
        headers: headers,
        body: body,
        credentials: 'include'
      });
    } catch (networkError) {
      var netErr = new Error('Serverga ulanib bo\'lmadi. Internet aloqasini tekshiring.');
      netErr.isNetworkError = true;
      throw netErr;
    }

    var raw = await response.text();
    var data = null;
    if (raw) {
      try { data = JSON.parse(raw); } catch (e) { data = raw; }
    } else {
      data = {};
    }

    if (!response.ok) {
      var err = new Error(messageFrom(data, response.status));
      err.status = response.status;
      err.data = data;
      var isAuthCall = /\/auth\/(login|register|logout|me)/.test(url);
      if (response.status === 401 && !isAuthCall) {
        document.dispatchEvent(new CustomEvent('bv:unauthorized', { detail: { path: url } }));
      }
      throw err;
    }
    return data;
  }

  function get(path, params, options) {
    return request(path, Object.assign({ method: 'GET', params: params }, options || {}));
  }
  function post(path, body, options) {
    return request(path, Object.assign({ method: 'POST', body: body }, options || {}));
  }
  function put(path, body, options) {
    return request(path, Object.assign({ method: 'PUT', body: body }, options || {}));
  }
  function del(path, options) {
    return request(path, Object.assign({ method: 'DELETE' }, options || {}));
  }
  function upload(path, formData, options) {
    return request(path, Object.assign({ method: 'POST', body: formData }, options || {}));
  }
  async function text(path) {
    var response = await fetch(normalizePath(path), { credentials: 'include', headers: { Accept: 'text/plain' } });
    if (!response.ok) throw new Error('Faylni o\'qib bo\'lmadi (' + response.status + ')');
    return response.text();
  }

  function isLoggedIn() {
    try {
      if (window.BVAuth && typeof window.BVAuth.currentUser === 'function' && window.BVAuth.currentUser()) return true;
    } catch (e) { /* ignore */ }
    return !!getTokenFromCookie();
  }

  function onAuthChange(callback) {
    function handler(event) { callback(event.detail && event.detail.user); }
    document.addEventListener('bv:auth', handler);
    return function () { document.removeEventListener('bv:auth', handler); };
  }

  function emitAuthChange(user) {
    document.dispatchEvent(new CustomEvent('bv:auth', { detail: { user: user } }));
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function formatDate(value) {
    if (!value) return '';
    var d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    try { return d.toLocaleDateString('uz-UZ', { year: 'numeric', month: 'short', day: 'numeric' }); }
    catch (e) { return d.toLocaleDateString(); }
  }

  function formatNumber(value) {
    if (typeof value === 'string' && isNaN(Number(value))) return value;
    var n = Number(value || 0);
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace('.0', '') + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1).replace('.0', '') + 'K';
    return String(n);
  }

  function showToast(message, type) {
    var wrap = document.getElementById('bv-toasts');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'bv-toasts';
      wrap.className = 'toast-stack';
      document.body.appendChild(wrap);
    }
    var el = document.createElement('div');
    el.className = 'toast toast-' + (type || 'success');
    el.innerHTML = '<span class="toast-icon">' + (type === 'error' ? '!' : '✓') + '</span><span>' + escapeHtml(message) + '</span>';
    wrap.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('is-visible'); });
    setTimeout(function () {
      el.classList.remove('is-visible');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 250);
    }, 3600);
  }

  window.BVApi = {
    request: request, get: get, post: post, put: put, del: del, upload: upload, text: text,
    getTokenFromCookie: getTokenFromCookie, isLoggedIn: isLoggedIn,
    onAuthChange: onAuthChange, emitAuthChange: emitAuthChange,
    escapeHtml: escapeHtml, formatDate: formatDate, formatNumber: formatNumber,
    showToast: showToast, qs: qs
  };
})();
