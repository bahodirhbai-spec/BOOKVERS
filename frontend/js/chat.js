/* BOOKVERSE — conversations, messaging and real-time WebSocket updates */
(function () {
  'use strict';

  var esc = BVApi.escapeHtml;
  var root;
  var state = {
    me: null, conversations: [], activeId: null, messages: [],
    socket: null, retry: 0, closed: false, startBook: null
  };

  function currentUser() {
    return state.me || BVAuth.currentUser() || {};
  }

  function convTitle(conv) {
    var other = conv.other_user || {};
    return other.full_name || other.username || 'Kitobxon';
  }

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
        '<small>' + esc((c.book && c.book.title) || 'Kitob') + '</small>' +
        '<small>' + esc(c.last_message || 'Xabar yo\'q') + '</small></span>' +
        (unread ? '<span class="badge">' + (unread > 9 ? '9+' : unread) + '</span>' : '') +
        '<small style="color:var(--text-muted);font-size:10px">' + esc(BVApi.formatDate(c.updated_at).split(' ')[0]) + '</small>' +
      '</div>';
    }).join('');
  }

  function renderShell() {
    root.innerHTML = '<div class="chat-layout">' +
      '<aside class="chat-panel"><div class="chat-panel-head"><h2>Suhbatlar</h2>' +
        '<span class="badge-pill" id="convCount">' + state.conversations.length + '</span></div>' +
        '<div class="conv-list" id="convList"></div></aside>' +
      '<section class="chat-panel conversation-panel" id="conversationPanel">' +
        '<div class="chat-empty"><div><div class="big-icon">✉️</div><strong>Suhbatni tanlang</strong>' +
        '<p style="font-size:12px">Xabarlar chap tomonda. Yangi suhbat boshlash uchun kitob sahifasiga o\'ting.</p></div></div>' +
      '</section></div>';
    renderConversationList();
    root.querySelector('#convList').addEventListener('click', function (e) {
      var item = e.target.closest('[data-conv]');
      if (item) selectConversation(item.getAttribute('data-conv'));
    });
    root.querySelector('#convList').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var item = e.target.closest('[data-conv]');
      if (item) selectConversation(item.getAttribute('data-conv'));
    });
    var refresh = document.querySelector('[data-refresh-chats]');
    if (refresh) refresh.addEventListener('click', async function () {
      await loadConversations();
      if (state.activeId) selectConversation(state.activeId);
      BVApi.showToast('Suhbatlar yangilandi');
    });
  }

  async function selectConversation(id) {
    state.activeId = id;
    state.startBook = null;
    renderConversationList();
    var panel = root && root.querySelector('#conversationPanel');
    if (!panel) return;
    panel.innerHTML = '<div class="reader-loading"><span class="spinner"></span><span>Xabarlar yuklanmoqda...</span></div>';
    try {
      var conv = state.conversations.find(function (c) { return String(c.id) === String(id); }) || {};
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

  function renderThread(conv) {
    var panel = root && root.querySelector('#conversationPanel');
    if (!panel) return;
    var other = conv.other_user || {};
    var me = currentUser();
    panel.innerHTML =
      '<div class="thread-head">' + BVAuth.avatar(other, '') +
        '<span><strong>' + esc(convTitle(conv)) + '</strong>' +
        '<small class="thread-book">📖 ' + esc((conv.book && conv.book.title) || 'Kitob') + '</small></span>' +
        '<a class="btn btn-ghost btn-sm" style="margin-left:auto" href="book-details.html?slug=' +
          encodeURIComponent((conv.book && (conv.book.slug || conv.book.id)) || '') + '">Kitobni ko\'rish</a>' +
      '</div>' +
      '<div class="thread-body" id="threadBody">' + state.messages.map(function (m) { return messageHTML(m, me); }).join('') + '</div>' +
      '<div class="typing-indicator" id="typingIndicator"></div>' +
      '<form class="chat-composer" id="chatComposer"><input type="text" name="text" autocomplete="off" placeholder="Xabar yozing..." required>' +
        '<button class="btn btn-primary" type="submit">Yuborish</button></form>';
    var body = panel.querySelector('#threadBody');
    body.scrollTop = body.scrollHeight;
    var form = panel.querySelector('#chatComposer');
    form.addEventListener('submit', async function (e) {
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
    return '<div class="message' + (mine ? ' mine' : '') + '" data-message-id="' + esc(m.id) + '">' +
      esc(m.text || '') + '<small>' + esc(BVApi.formatDate(m.created_at)) + '</small></div>';
  }

  function appendMessage(message) {
    if (!message) return;
    var body = root && root.querySelector('#threadBody');
    if (!body) { loadConversations(); return; }
    var exists = Array.prototype.some.call(body.children, function (el) {
      return el.getAttribute('data-message-id') === String(message.id);
    });
    if (exists) return;
    var mine = String(message.sender_id) === String(currentUser().id);
    body.insertAdjacentHTML('beforeend', messageHTML(message, currentUser()));
    body.scrollTop = body.scrollHeight;
    state.messages.push(message);
    var conv = state.conversations.find(function (c) { return String(c.id) === String(state.activeId); });
    if (conv) conv.last_message = message.text;
    renderConversationList();
  }

  async function showStart(bookId) {
    state.startBook = bookId;
    var panel = root && root.querySelector('#conversationPanel');
    if (!panel) return;
    var title = 'Kitob';
    try { var book = await BVApi.get('/books/' + encodeURIComponent(bookId)); title = book.title || title; } catch (e) { /* optional */ }
    panel.innerHTML = '<div class="start-conversation"><div style="font-size:38px">✉️</div><h2>Muallif bilan suhbat</h2>' +
      '<p style="color:var(--text-muted);font-size:13px">«' + esc(title) + '» kitobi bo\'yicha birinchi xabaringizni yuboring.</p>' +
      '<form id="startChatForm"><div class="field"><textarea name="message" rows="3" required>Assalomu alaykum! Bu kitob bo\'yicha suhbatlashmoqchiman.</textarea></div>' +
      '<button class="btn btn-primary" type="submit">Suhbatni boshlash</button></form></div>';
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
            BVApi.showToast('Yangi xabar keldi');
          } else {
            appendMessage(data.message);
            if (id && state.activeId) BVApi.post('/conversations/' + encodeURIComponent(id) + '/read').catch(function () {});
          }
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

  window.addEventListener('beforeunload', function () { state.closed = true; });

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
