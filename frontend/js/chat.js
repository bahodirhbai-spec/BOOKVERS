/* BOOKVERSE — conversations, messaging, read receipts, presence and blocking */
(function () {
  'use strict';

  var esc = BVApi.escapeHtml;
  var root;
  var state = {
    me: null, conversations: [], activeId: null, messages: [], blocked: [],
    socket: null, retry: 0, closed: false, startBook: null, view: 'thread'
  };

  function t(key) { return window.BVI18n ? BVI18n.t('chat.' + key) : key; }
  function langTag() {
    var l = (window.BVI18n && BVI18n.get()) || 'uz';
    return l === 'ru' ? 'ru-RU' : l === 'en' ? 'en-US' : 'uz-UZ';
  }
  function currentUser() { return state.me || BVAuth.currentUser() || {}; }
  function convTitle(conv) {
    var other = conv.other_user || {};
    return other.full_name || other.username || 'Kitobxon';
  }
  function convOf(id) {
    return state.conversations.find(function (c) { return String(c.id) === String(id); }) || null;
  }

  /* ---------- presence formatting ---------- */
  function formatTime(value) {
    if (!value) return '';
    var d = new Date(value);
    if (isNaN(d.getTime())) return '';
    try { return d.toLocaleTimeString(langTag(), { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return d.toLocaleTimeString(); }
  }

  function lastSeenText(value) {
    if (!value) return t('unknown');
    var d = new Date(value);
    if (isNaN(d.getTime())) return t('unknown');
    var time = formatTime(value);
    var now = new Date();
    if (d.toDateString() === now.toDateString()) return t('today') + ' ' + time;
    var yesterday = new Date(now.getTime());
    yesterday.setDate(now.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return t('yesterday') + ' ' + time;
    try { return d.toLocaleDateString(langTag(), { day: 'numeric', month: 'short' }) + ' ' + time; }
    catch (e) { return String(value); }
  }

  function statusText(user) {
    if (user && user.is_online) return t('online');
    return t('lastSeen') + ': ' + lastSeenText(user && user.last_seen);
  }

  function presenceHTML(user) {
    var online = !!(user && user.is_online);
    return '<span class="presence' + (online ? ' online' : '') + '">' +
      '<i class="status-dot" aria-hidden="true"></i>' + esc(statusText(user)) + '</span>';
  }

  /* ---------- data loading ---------- */
  async function loadConversations() {
    try {
      state.conversations = await BVApi.get('/conversations') || [];
      renderConversationList();
    } catch (e) {
      if (root) root.innerHTML = '<div class="empty-state"><div class="empty-icon">⚠️</div><h3>Suhbatlar yuklanmadi</h3><p>' +
        esc(e.message || 'Server bilan aloqa uzildi.') + '</p><button class="btn btn-primary" type="button" data-refresh-chats>Qayta urinish</button></div>';
    }
  }

  function renderConversationList() {
    var list = root && root.querySelector('#convList');
    if (!list) return;
    var count = root.querySelector('#convCount');
    if (count) count.textContent = String(state.conversations.length);
    if (!state.conversations.length) {
      list.innerHTML = '<div class="chat-empty"><div><div class="big-icon">💬</div><strong>Hozircha suhbat yo\'q</strong>' +
        '<p style="font-size:12px">Kitob sahifasidan muallifga yozing yoki pastdagi tugmadan suhbat boshlang.</p>' +
        '<a class="btn btn-primary btn-sm" href="library.html">Kitob topish</a></div></div>';
      return;
    }
    list.innerHTML = state.conversations.map(function (c) {
      var other = c.other_user || {};
      var unread = Number(c.unread_count || 0);
      return '<div class="conv-item' + (String(c.id) === String(state.activeId) ? ' active' : '') + '" data-conv="' + esc(c.id) + '" role="button" tabindex="0">' +
        BVAuth.avatar(other, '') +
        '<span class="conv-info"><strong>' + esc(convTitle(c)) + '</strong>' +
          '<span class="conv-status">' + presenceHTML(other) + '</span>' +
          '<small>' + esc((c.book && c.book.title) || 'Kitob') + '</small>' +
          '<small>' + (c.blocked_by_me ? '🚫 ' : '') + esc(c.last_message || 'Xabar yo\'q') + '</small></span>' +
        (unread ? '<span class="badge">' + (unread > 9 ? '9+' : unread) + '</span>' : '') +
        '<small style="color:var(--text-muted);font-size:10px">' + esc(BVApi.formatDate(c.updated_at).split(' ')[0]) + '</small>' +
        '<span class="conv-actions">' +
          '<button class="btn btn-ghost btn-sm conv-action" type="button" data-conv-delete="' + esc(c.id) +
            '" title="' + esc(t('deleteChat')) + '">🗑</button>' +
          '<button class="btn btn-ghost btn-sm conv-action' + (c.blocked_by_me ? ' blocked' : '') +
            '" type="button" data-conv-block="' + esc(c.id) + '" title="' +
            esc(c.blocked_by_me ? t('unblock') : t('block')) + '">' + (c.blocked_by_me ? '✅' : '🚫') + '</button>' +
        '</span>' +
      '</div>';
    }).join('');
  }

  function renderShell() {
    root.innerHTML = '<div class="chat-layout">' +
      '<aside class="chat-panel"><div class="chat-panel-head"><h2>' + t('conversations') + '</h2>' +
        '<span style="display:flex;align-items:center;gap:6px">' +
          '<button class="btn btn-ghost btn-sm" type="button" data-blocked-list title="' + esc(t('blockedList')) + '">🚫</button>' +
          '<span class="badge-pill" id="convCount">' + state.conversations.length + '</span>' +
        '</span></div>' +
        '<div class="conv-list" id="convList"></div></aside>' +
      '<section class="chat-panel conversation-panel" id="conversationPanel">' +
        '<div class="chat-empty"><div><div class="big-icon">✉️</div><strong>Suhbatni tanlang</strong>' +
        '<p style="font-size:12px">Xabarlar chap tomonda. Yangi suhbat boshlash uchun kitob sahifasiga o\'ting.</p></div></div>' +
      '</section></div>';
    renderConversationList();
    root.querySelector('#convList').addEventListener('click', function (e) {
      var delBtn = e.target.closest('[data-conv-delete]');
      if (delBtn) {
        var dc = convOf(delBtn.getAttribute('data-conv-delete'));
        if (dc) deleteChat(dc);
        return;
      }
      var blockBtn = e.target.closest('[data-conv-block]');
      if (blockBtn) {
        var bc = convOf(blockBtn.getAttribute('data-conv-block'));
        if (bc) toggleBlock(bc);
        return;
      }
      var item = e.target.closest('[data-conv]');
      if (item) selectConversation(item.getAttribute('data-conv'));
    });
    root.querySelector('#convList').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var item = e.target.closest('[data-conv]');
      if (item) selectConversation(item.getAttribute('data-conv'));
    });
    var blockedBtn = root.querySelector('[data-blocked-list]');
    if (blockedBtn) blockedBtn.addEventListener('click', showBlockedList);
    var refresh = document.querySelector('[data-refresh-chats]');
    if (refresh) refresh.addEventListener('click', async function () {
      await loadConversations();
      if (state.activeId) selectConversation(state.activeId);
      BVApi.showToast('Suhbatlar yangilandi');
    });
  }

  async function selectConversation(id) {
    state.view = 'thread';
    state.activeId = id;
    state.startBook = null;
    renderConversationList();
    var panel = root && root.querySelector('#conversationPanel');
    if (!panel) return;
    panel.innerHTML = '<div class="reader-loading"><span class="spinner"></span><span>Xabarlar yuklanmoqda...</span></div>';
    try {
      var conv = convOf(id) || {};
      state.messages = await BVApi.get('/conversations/' + encodeURIComponent(id) + '/messages') || [];
      renderThread(conv);
      try { await BVApi.post('/conversations/' + encodeURIComponent(id) + '/read'); } catch (e) { /* optional */ }
      conv.unread_count = 0;
      renderConversationList();
      BVAuth.loadNotifications();
    } catch (e) {
      panel.innerHTML = '<div class="chat-empty"><div><div class="big-icon">⚠️</div><strong>Xabarlar yuklanmadi</strong><p>' + esc(e.message) + '</p></div></div>';
    }
  }

  function composerHTML(conv) {
    if (conv.blocked_by_other) return '<div class="chat-blocked-note">🚫 ' + esc(t('blockedByOther')) + '</div>';
    if (conv.blocked_by_me) return '<div class="chat-blocked-note">🚫 ' + esc(t('blockedByMe')) + '</div>';
    return '<form class="chat-composer" id="chatComposer">' +
      '<input type="text" name="text" autocomplete="off" placeholder="' + esc(t('writePlaceholder')) + '" required>' +
      '<button class="btn btn-primary" type="submit">' + esc(t('send')) + '</button></form>';
  }

  function renderThread(conv) {
    var panel = root && root.querySelector('#conversationPanel');
    if (!panel) return;
    var other = conv.other_user || {};
    var me = currentUser();
    var blockLabel = conv.blocked_by_me ? t('unblock') : t('block');
    panel.innerHTML =
      '<div class="thread-head">' + BVAuth.avatar(other, '') +
        '<span class="thread-info"><strong>' + esc(convTitle(conv)) + '</strong>' +
          '<span id="threadStatus">' + presenceHTML(other) + '</span>' +
          '<small class="thread-book">📖 ' + esc((conv.book && conv.book.title) || 'Kitob') + '</small></span>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-delete-chat title="' + esc(t('deleteChat')) + '">🗑</button>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-block-toggle title="' + esc(blockLabel) + '">' + esc(blockLabel) + '</button>' +
        '<a class="btn btn-ghost btn-sm" href="book-details.html?slug=' +
          encodeURIComponent((conv.book && (conv.book.slug || conv.book.id)) || '') + '">' + esc(t('viewBook')) + '</a>' +
      '</div>' +
      '<div class="thread-body" id="threadBody">' + state.messages.map(function (m) { return messageHTML(m, me); }).join('') + '</div>' +
      '<div class="typing-indicator" id="typingIndicator"></div>' +
      composerHTML(conv);
    var body = panel.querySelector('#threadBody');
    body.scrollTop = body.scrollHeight;
    var toggle = panel.querySelector('[data-block-toggle]');
    if (toggle) toggle.addEventListener('click', function () { toggleBlock(conv); });
    var deleteBtn = panel.querySelector('[data-delete-chat]');
    if (deleteBtn) deleteBtn.addEventListener('click', function () { deleteChat(conv); });
    var form = panel.querySelector('#chatComposer');
    if (form) form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var input = form.querySelector('input[name="text"]');
      var text = input.value.trim();
      if (!text || !state.activeId) return;
      input.value = '';
      try {
        var message = await BVApi.post('/conversations/' + encodeURIComponent(state.activeId) + '/messages', { text: text });
        appendMessage(message);
        loadConversations();
      } catch (err) {
        input.value = text;
        BVApi.showToast(err.message, 'error');
      }
    });
  }

  function messageHTML(m, me) {
    var mine = String(m.sender_id) === String(me.id);
    var checks = '';
    if (mine) {
      var title = m.read_at ? esc(t('read') + ': ' + BVApi.formatDate(m.read_at) + ' ' + formatTime(m.read_at)) : esc(t('sent'));
      checks = '<span class="msg-checks' + (m.is_read ? ' read' : '') + '" title="' + title + '">' +
        (m.is_read ? '✓✓' : '✓') + '</span>';
    }
    return '<div class="message' + (mine ? ' mine' : '') + '" data-message-id="' + esc(m.id) + '">' +
      esc(m.text || '') + '<small>' + esc(formatTime(m.created_at)) + ' ' + checks + '</small></div>';
  }

  function appendMessage(message) {
    if (!message) return;
    var body = root && root.querySelector('#threadBody');
    if (!body) { loadConversations(); return; }
    var exists = Array.prototype.some.call(body.children, function (el) {
      return el.getAttribute('data-message-id') === String(message.id);
    });
    if (exists) return;
    body.insertAdjacentHTML('beforeend', messageHTML(message, currentUser()));
    body.scrollTop = body.scrollHeight;
    state.messages.push(message);
    var conv = convOf(state.activeId);
    if (conv) conv.last_message = message.text;
    renderConversationList();
  }

  /* ---------- live read receipts and presence ---------- */
  function markMessagesRead(ids, readAt) {
    var changed = (ids || []).map(String);
    if (!changed.length) return;
    state.messages.forEach(function (m) {
      if (changed.indexOf(String(m.id)) >= 0) { m.is_read = true; m.read_at = readAt; }
    });
    var body = root && root.querySelector('#threadBody');
    if (!body) return;
    changed.forEach(function (id) {
      var el = body.querySelector('[data-message-id="' + id + '"]');
      if (!el) return;
      var checks = el.querySelector('.msg-checks');
      if (checks) {
        checks.textContent = '✓✓';
        checks.classList.add('read');
        checks.title = readAt ? t('read') + ': ' + BVApi.formatDate(readAt) + ' ' + formatTime(readAt) : t('read');
      }
    });
  }

  function applyPresence(data) {
    var uid = String(data.user_id);
    function patch(user) {
      if (!user || String(user.id) !== uid) return;
      user.is_online = !!data.is_online;
      user.last_seen = data.last_seen;
    }
    state.conversations.forEach(function (c) { patch(c.other_user); });
    state.blocked.forEach(patch);
    renderConversationList();
    var conv = convOf(state.activeId);
    if (conv && conv.other_user && String(conv.other_user.id) === uid) {
      var el = root && root.querySelector('#threadStatus');
      if (el) el.innerHTML = presenceHTML(conv.other_user);
    }
    var blockedBody = root && root.querySelector('#blockedBody');
    if (blockedBody && state.view === 'blocked') renderBlockedItems();
  }

  /* ---------- blocking ---------- */
  async function toggleBlock(conv) {
    var id = conv.other_user && conv.other_user.id;
    if (!id) return;
    try {
      if (conv.blocked_by_me) {
        await BVApi.del('/users/' + encodeURIComponent(id) + '/block');
        conv.blocked_by_me = false;
        BVApi.showToast(t('unblockedToast'));
      } else {
        await BVApi.post('/users/' + encodeURIComponent(id) + '/block');
        conv.blocked_by_me = true;
        BVApi.showToast(t('blockedToast'));
      }
      if (String(state.activeId) === String(conv.id) && state.view === 'thread') renderThread(conv);
      renderConversationList();
    } catch (e) { BVApi.showToast(e.message, 'error'); }
  }

  async function deleteChat(conv) {
    if (!window.confirm(t('deleteConfirm'))) return;
    try {
      await BVApi.del('/conversations/' + encodeURIComponent(conv.id));
      state.conversations = state.conversations.filter(function (c) {
        return String(c.id) !== String(conv.id);
      });
      var wasActive = String(state.activeId) === String(conv.id);
      if (wasActive) {
        state.activeId = null;
        state.messages = [];
      }
      renderConversationList();
      var panel = root && root.querySelector('#conversationPanel');
      if (wasActive && panel) {
        panel.innerHTML = '<div class="chat-empty"><div><div class="big-icon">🗑️</div><strong>' +
          esc(t('deletedToast')) + '</strong></div></div>';
      }
      BVApi.showToast(t('deletedToast'));
    } catch (e) { BVApi.showToast(e.message, 'error'); }
  }

  async function showBlockedList() {
    state.view = 'blocked';
    var panel = root && root.querySelector('#conversationPanel');
    if (!panel) return;
    panel.innerHTML = '<div class="blocked-panel"><div class="thread-head">' +
      '<h2 style="font-size:16px;margin:0">' + esc(t('blockedList')) + '</h2>' +
      '<button class="btn btn-ghost btn-sm" type="button" data-blocked-back style="margin-left:auto">' + esc(t('back')) + '</button></div>' +
      '<div id="blockedBody" class="blocked-body"><div class="reader-loading"><span class="spinner"></span></div></div></div>';
    panel.querySelector('[data-blocked-back]').addEventListener('click', function () {
      if (state.activeId) selectConversation(state.activeId);
      else { state.view = 'thread'; renderShell(); }
    });
    try {
      state.blocked = await BVApi.get('/users/blocks') || [];
      renderBlockedItems();
    } catch (e) {
      panel.querySelector('#blockedBody').innerHTML = '<div class="chat-empty">' + esc(e.message) + '</div>';
    }
  }

  function renderBlockedItems() {
    var body = root && root.querySelector('#blockedBody');
    if (!body) return;
    if (!state.blocked.length) {
      body.innerHTML = '<div class="chat-empty"><div><div class="big-icon">🚫</div><strong>' +
        esc(t('noBlocked')) + '</strong></div></div>';
      return;
    }
    body.innerHTML = state.blocked.map(function (u) {
      return '<div class="conv-item">' + BVAuth.avatar(u, '') +
        '<span class="conv-info"><strong>' + esc(u.full_name || u.username) + '</strong>' +
        '<span class="conv-status">' + presenceHTML(u) + '</span></span>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-unblock="' + esc(u.id) + '">' + esc(t('unblock')) + '</button></div>';
    }).join('');
    body.querySelectorAll('[data-unblock]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var id = btn.getAttribute('data-unblock');
        try {
          await BVApi.del('/users/' + encodeURIComponent(id) + '/block');
          state.blocked = state.blocked.filter(function (u) { return String(u.id) !== String(id); });
          var conv = convOf(state.activeId);
          if (conv && conv.other_user && String(conv.other_user.id) === String(id)) conv.blocked_by_me = false;
          renderBlockedItems();
          renderConversationList();
          BVApi.showToast(t('unblockedToast'));
        } catch (e) { BVApi.showToast(e.message, 'error'); }
      });
    });
  }

  async function showStart(bookId) {
    state.view = 'thread';
    state.startBook = bookId;
    var panel = root && root.querySelector('#conversationPanel');
    if (!panel) return;
    var title = 'Kitob';
    try { var book = await BVApi.get('/books/' + encodeURIComponent(bookId)); title = book.title || title; } catch (e) { /* optional */ }
    panel.innerHTML = '<div class="start-conversation"><div style="font-size:38px">✉️</div><h2>Muallif bilan suhbat</h2>' +
      '<p style="color:var(--text-muted);font-size:13px">«' + esc(title) + '» kitobi bo\'yicha birinchi xabaringizni yuboring.</p>' +
      '<form id="startChatForm"><div class="field"><textarea name="message" rows="3" required>Assalomu alaykum! Bu kitob bo\'yicha suhbatlashmoqchiman.</textarea></div>' +
      '<button class="btn btn-primary" type="submit">' + esc(t('start')) + '</button></form></div>';
    var form = panel.querySelector('#startChatForm');
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      try {
        var conv = await BVApi.post('/conversations', {
          book_id: Number(bookId) || bookId,
          message: form.querySelector('[name="message"]').value.trim() || 'Assalomu alaykum!'
        });
        var id = conv && (conv.id || (conv.conversation && conv.conversation.id));
        location.href = 'chat.html?c=' + encodeURIComponent(id || '');
      } catch (err) {
        BVApi.showToast(err.message, 'error');
        btn.disabled = false;
      }
    });
  }

  /* ---------- WebSocket ---------- */
  function connectWebSocket() {
    if (state.closed) return;
    try {
      var proto = location.protocol === 'https:' ? 'wss' : 'ws';
      var socket = new WebSocket(proto + '://' + location.host + '/api/v1/ws');
      state.socket = socket;
      socket.onopen = function () { state.retry = 0; };
      socket.onmessage = function (event) {
        var data;
        try { data = JSON.parse(event.data); } catch (e) { return; }
        if (data.type === 'message') {
          var id = data.conversation_id;
          if (id && String(id) !== String(state.activeId)) {
            loadConversations();
            BVApi.showToast(data.title || t('newMessage'));
          } else {
            appendMessage(data.message);
            if (id && state.activeId) BVApi.post('/conversations/' + encodeURIComponent(id) + '/read').catch(function () {});
          }
        } else if (data.type === 'read') {
          if (!state.activeId || String(data.conversation_id) === String(state.activeId)) {
            markMessagesRead(data.message_ids, data.read_at);
          }
        } else if (data.type === 'presence') {
          applyPresence(data);
        } else if (data.type === 'notification') {
          BVAuth.loadNotifications();
          if (data.title) BVApi.showToast(data.title);
        }
      };
      socket.onerror = function () { try { socket.close(); } catch (e) { /* ignore */ } };
      socket.onclose = function () { scheduleReconnect(); };
    } catch (e) { scheduleReconnect(); }
  }

  function scheduleReconnect() {
    if (state.closed) return;
    clearTimeout(state.reconnectTimer);
    var delay = Math.min(30000, 1000 * Math.pow(1.7, Math.min(state.retry++, 8)));
    state.reconnectTimer = setTimeout(connectWebSocket, delay);
  }

  // Keep the socket (and therefore "online" status) alive while the tab is open.
  setInterval(function () {
    if (state.socket && state.socket.readyState === 1) {
      try { state.socket.send(JSON.stringify({ type: 'ping' })); } catch (e) { /* ignore */ }
    }
  }, 25000);

  window.addEventListener('beforeunload', function () { state.closed = true; });

  document.addEventListener('bv:lang', function () {
    if (!root) return;
    renderConversationList();
    if (state.view === 'blocked') renderBlockedItems();
    var conv = convOf(state.activeId);
    if (conv && root.querySelector('#threadBody')) renderThread(conv);
  });

  /* ---------- Boot ---------- */
  BVAuth.ready.then(function () {
    if (!BVAuth.requireAuth()) return;
    state.me = BVAuth.currentUser();
    root = document.getElementById('chatRoot');
    if (!root) return;
    var params = new URLSearchParams(location.search);
    loadConversations().then(function () {
      renderShell();
      var c = params.get('c');
      var book = params.get('book');
      if (c) selectConversation(c);
      else if (book) showStart(book);
      connectWebSocket();
    });
  });
})();
