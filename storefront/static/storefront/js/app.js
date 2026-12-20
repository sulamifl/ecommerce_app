/* =========================================================
   SuperCart — single page marketplace client
   Talks to the Django REST API (/api/...)
   ========================================================= */
(() => {
  'use strict';

  /* ---------------- Constants & helpers ---------------- */

  const API = '/api';
  const STATIC = '/static/storefront/img/';

  const CATEGORIES = {
    electronics: { label: 'Электроника', icon: 'headphones' },
    fashion: { label: 'Мода и аксессуары', icon: 'shirt' },
    home: { label: 'Дом и уют', icon: 'lamp' },
    beauty: { label: 'Красота и здоровье', icon: 'sparkles' },
    sports: { label: 'Спорт', icon: 'dumbbell' },
    gaming: { label: 'Гейминг', icon: 'gamepad' },
    books: { label: 'Книги', icon: 'book' },
    kids: { label: 'Детям', icon: 'teddy' },
  };

  const ORDER_STATUSES = [
    ['pending', 'Новый'],
    ['confirmed', 'Подтверждён'],
    ['processing', 'Собирается'],
    ['shipped', 'В пути'],
    ['delivered', 'Доставлен'],
    ['cancelled', 'Отменён'],
  ];

  const ROLE_LABELS = { buyer: 'Покупатель', seller: 'Продавец', admin: 'Администратор' };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const app = $('#app');
  const modalRoot = $('#modal-root');
  const toastRoot = $('#toast-root');

  const esc = (value = '') =>
    String(value).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[ch]));

  const moneyFormatter = new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency: 'RUB', maximumFractionDigits: 0,
  });
  const money = (value) => moneyFormatter.format(Number(value) || 0).replace(/\u00a0/g, ' ');

  const formatDate = (value) => {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('ru-RU', {
      day: 'numeric', month: 'long', year: 'numeric',
    }) + ', ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  };

  const plural = (n, one, few, many) => {
    const abs = Math.abs(n) % 100;
    const last = abs % 10;
    if (abs > 10 && abs < 20) return many;
    if (last > 1 && last < 5) return few;
    if (last === 1) return one;
    return many;
  };

  const initials = (name = '') => {
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'SC';
    return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
  };

  const fallbackImg = (category) => {
    const key = CATEGORIES[category] ? CATEGORIES[category].icon : 'bag';
    return `${STATIC}products/${key}.svg`;
  };
  const categoryBg = (category) => `bg-${CATEGORIES[category] ? category : 'electronics'}`;
  const categoryLabel = (category) =>
    (CATEGORIES[category] ? CATEGORIES[category].label : category);
  const productImage = (p) => p.image_display || p.image || p.image_url || fallbackImg(p.category);
  const statusLabel = (status) => {
    const found = ORDER_STATUSES.find(([value]) => value === status);
    return found ? found[1] : status;
  };

  /* ---------------- Icons ---------------- */

  const ICONS = {
    cart: '<path d="M6 7h12l1.2 12.2a1.5 1.5 0 0 1-1.5 1.8H6.3a1.5 1.5 0 0 1-1.5-1.8L6 7z"/><path d="M9 7V6a3 3 0 0 1 6 0v1"/>',
    star: '<path fill="currentColor" stroke="none" d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4 6.2 20.5l1.1-6.5L2.6 9.4l6.5-.9L12 2.6z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
    edit: '<path d="M4 20h4l11-11-4-4L4 16v4zM13.5 6.5l4 4"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    chevronRight: '<path d="M9 6l6 6-6 6"/>',
    chevronLeft: '<path d="M15 6l-6 6 6 6"/>',
    chevronDown: '<path d="M6 9l6 6 6-6"/>',
    truck: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    shield: '<path d="M12 3l7 3v6c0 4.4-3 8.3-7 9-4-.7-7-4.6-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
    refresh: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
    headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2.5" y="13" width="4.5" height="7" rx="2"/><rect x="17" y="13" width="4.5" height="7" rx="2"/>',
    sparkles: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    orders: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    home: '<path d="M3 10.5L12 3l9 7.5V21h-6v-6H9v6H3z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3.5 7l8.5 6 8.5-6"/>',
    mapPin: '<path d="M12 21s7-5.5 7-11a7 7 0 0 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a12 12 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    alert: '<path d="M12 3l10 17H2L12 3z"/><path d="M12 10v4M12 17h.01"/>',
    package: '<path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/><path d="M3 8l9 5 9-5M12 13v9"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19M6 15h4"/>',
    online: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9s1.3-6.4 3.8-9z"/>',
    cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 2.8-5.5 6.5-5.5s6.5 2 6.5 5.5"/><path d="M16 5a3.5 3.5 0 0 1 0 7M18 14.5c2 .7 3.5 2.3 3.5 5.5"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    bag: '<path d="M6 8h12l1 13H5L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    store: '<path d="M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/>',
  };

  const icon = (name, cls = '') =>
    `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

  const LOGO_MARK = `<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#6C4DFF"/><path d="M11 14h3l2.2 11.2a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6l1.4-7.2H15.3" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 8.5L18.4 15h3.2l-1.4 5 4.2-7h-3.3l1.6-4.5z" fill="#D7FF4F"/><circle cx="18" cy="30.5" r="1.8" fill="#D7FF4F"/><circle cx="27" cy="30.5" r="1.8" fill="#D7FF4F"/></svg>`;

  /* ---------------- State & API client ---------------- */

  const store = {
    user: null,
    access: localStorage.getItem('supercart_access') || null,
    refresh: localStorage.getItem('supercart_refresh') || null,
    cart: null,
    categories: [],
    pendingAction: null,
    auth: { mode: 'login', role: 'buyer' },
  };

  const setTokens = (access, refresh) => {
    store.access = access || null;
    store.refresh = refresh || null;
    if (access) localStorage.setItem('supercart_access', access);
    else localStorage.removeItem('supercart_access');
    if (refresh) localStorage.setItem('supercart_refresh', refresh);
    else localStorage.removeItem('supercart_refresh');
  };

  class ApiError extends Error {
    constructor(message, status = 0, data = null) {
      super(message);
      this.status = status;
      this.data = data;
    }
  }

  const extractError = (data, status) => {
    if (!data) {
      if (status === 403) return 'Недостаточно прав для этого действия.';
      if (status === 404) return 'Не найдено.';
      return `Ошибка запроса (${status}). Попробуйте ещё раз.`;
    }
    if (typeof data === 'string') return data;
    if (Array.isArray(data)) return data.map((item) => extractError(item, status)).join(' ');
    if (data.detail) return data.detail;
    const messages = [];
    Object.entries(data).forEach(([, value]) => {
      if (Array.isArray(value)) messages.push(value.join(' '));
      else if (value && typeof value === 'object') messages.push(extractError(value, status));
      else if (value) messages.push(String(value));
    });
    return messages.filter(Boolean).join(' ') || `Ошибка запроса (${status}).`;
  };

  let refreshPromise = null;
  const refreshAccess = async () => {
    if (!store.refresh) return false;
    if (!refreshPromise) {
      refreshPromise = (async () => {
        try {
          const res = await fetch(`${API}/auth/refresh/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refresh: store.refresh }),
          });
          if (!res.ok) return false;
          const data = await res.json();
          setTokens(data.access, data.refresh || store.refresh);
          return true;
        } catch (err) {
          return false;
        } finally {
          refreshPromise = null;
        }
      })();
    }
    return refreshPromise;
  };

  const api = async (path, options = {}) => {
    const { method = 'GET', body, auth = true, retry = true } = options;
    const headers = {};
    let payload;
    if (body instanceof FormData) {
      payload = body;
    } else if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    if (auth && store.access) headers.Authorization = `Bearer ${store.access}`;

    let res;
    try {
      res = await fetch(`${API}${path}`, { method, headers, body: payload });
    } catch (err) {
      throw new ApiError('Нет соединения с сервером. Проверьте подключение и попробуйте снова.');
    }

    if (res.status === 401 && auth && retry) {
      if (store.refresh && (await refreshAccess())) {
        return api(path, { ...options, retry: false });
      }
      if (store.user || store.access) {
        logoutLocal();
        updateAuthUI();
      }
    }

    if (res.status === 204) return null;
    let data = null;
    try {
      data = await res.json();
    } catch (err) {
      data = null;
    }
    if (!res.ok) throw new ApiError(extractError(data, res.status), res.status, data);
    return data;
  };

  /* ---------------- Toasts ---------------- */

  const toast = (message, type = 'success') => {
    if (!message) return;
    const el = document.createElement('div');
    el.className = `toast toast--${type}`;
    const ic = type === 'error' ? 'x' : type === 'info' ? 'info' : 'check';
    el.innerHTML = `<span class="toast__icon">${icon(ic)}</span><span>${esc(message)}</span>`;
    toastRoot.appendChild(el);
    window.setTimeout(() => {
      el.classList.add('is-leaving');
      window.setTimeout(() => el.remove(), 240);
    }, 3600);
  };

  /* ---------------- Modals ---------------- */

  const openModal = (html, extraClass = '') => {
    modalRoot.innerHTML = `<div class="modal-overlay" data-modal-overlay><div class="modal ${extraClass}" role="dialog" aria-modal="true">${html}</div></div>`;
    document.body.classList.add('no-scroll');
    const first = $('input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]):not([type="file"]), textarea', modalRoot);
    if (first) window.setTimeout(() => first.focus(), 80);
  };

  const closeModal = () => {
    modalRoot.innerHTML = '';
    if (!document.querySelector('.modal-overlay')) document.body.classList.remove('no-scroll');
  };

  const confirmDialog = ({ title, message, confirmText = 'Подтвердить', cancelText = 'Отмена', danger = false }) =>
    new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      overlay.style.zIndex = '120';
      overlay.innerHTML = `<div class="modal modal--sm" role="alertdialog" aria-modal="true">
        <div class="modal__head">
          <div><h3>${esc(title)}</h3><p>${esc(message)}</p></div>
          <button type="button" class="modal__close" data-confirm-no aria-label="Закрыть">${icon('x')}</button>
        </div>
        <div class="modal__actions">
          <button type="button" class="btn btn--outline" data-confirm-no>${esc(cancelText)}</button>
          <button type="button" class="btn ${danger ? 'btn--danger' : 'btn--primary'}" data-confirm-yes>${esc(confirmText)}</button>
        </div>
      </div>`;
      document.body.appendChild(overlay);
      document.body.classList.add('no-scroll');
      const done = (value) => {
        overlay.remove();
        if (!document.querySelector('.modal-overlay')) document.body.classList.remove('no-scroll');
        resolve(value);
      };
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay || e.target.closest('[data-confirm-no]')) done(false);
        else if (e.target.closest('[data-confirm-yes]')) done(true);
      });
    });

  /* ---------------- Auth modal ---------------- */

  const DEMO_ACCOUNTS = [
    { label: 'Администратор', username: 'admin', password: 'admin12345' },
    { label: 'Продавец', username: 'seller', password: 'seller12345' },
    { label: 'Покупатель', username: 'buyer', password: 'buyer12345' },
  ];

  const authFormHtml = (mode, role = 'buyer') => {
    if (mode === 'login') {
      return `
        <div class="field">
          <label for="auth-username">Имя пользователя</label>
          <input class="input" id="auth-username" name="username" autocomplete="username" placeholder="Например, buyer" required>
        </div>
        <div class="field">
          <label for="auth-password">Пароль</label>
          <input class="input" id="auth-password" name="password" type="password" autocomplete="current-password" placeholder="Введите пароль" required>
        </div>
        <button type="submit" class="btn btn--primary btn--lg btn--block" data-submit-btn>Войти ${icon('arrowRight')}</button>`;
    }
    return `
      <div class="field">
        <label for="auth-username">Имя пользователя <span>*</span></label>
        <input class="input" id="auth-username" name="username" autocomplete="username" placeholder="Придумайте логин" required>
      </div>
      <div class="field">
        <label for="auth-email">E-mail <span>*</span></label>
        <input class="input" id="auth-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required>
      </div>
      <div class="field">
        <label for="auth-password">Пароль <span>*</span></label>
        <input class="input" id="auth-password" name="password" type="password" autocomplete="new-password" placeholder="Минимум 6 символов" minlength="6" required>
        <span class="field__hint">Не менее 6 символов, не только цифры.</span>
      </div>
      <div class="field">
        <label>Кто вы?</label>
        <div class="role-switch">
          <label class="role-option">
            <input type="radio" name="role" value="buyer" ${role !== 'seller' ? 'checked' : ''}>
            <span class="role-option__icon">${icon('bag')}</span>
            <span><b>Покупатель</b><span>Покупки и заказы</span></span>
          </label>
          <label class="role-option">
            <input type="radio" name="role" value="seller" ${role === 'seller' ? 'checked' : ''}>
            <span class="role-option__icon">${icon('store')}</span>
            <span><b>Продавец</b><span>Свой товар</span></span>
          </label>
        </div>
      </div>
      <button type="submit" class="btn btn--primary btn--lg btn--block" data-submit-btn>Создать аккаунт ${icon('arrowRight')}</button>`;
  };

  const renderAuthBody = () => {
    const { mode, role } = store.auth;
    const title = $('#auth-title');
    const subtitle = $('#auth-subtitle');
    const form = $('#auth-form');
    const error = $('#auth-error');
    if (!form) return;
    if (title) title.textContent = mode === 'login' ? 'С возвращением!' : 'Создайте аккаунт';
    if (subtitle) {
      subtitle.textContent = mode === 'login'
        ? 'Войдите, чтобы управлять корзиной и заказами.'
        : 'Пара шагов — и вы в SuperCart.';
    }
    if (error) error.innerHTML = '';
    form.innerHTML = authFormHtml(mode, role);
    $$('[data-auth-tab]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.authTab === mode);
    });
    const note = $('#auth-note');
    if (note) {
      note.innerHTML = mode === 'login'
        ? 'Нет аккаунта? <button type="button" data-auth-switch="register">Зарегистрироваться</button>'
        : 'Уже есть аккаунт? <button type="button" data-auth-switch="login">Войти</button>';
    }
    const demo = $('#demo-accounts');
    if (demo) demo.classList.toggle('hidden', mode !== 'login');
    const first = $('input:not([type="radio"])', form);
    if (first) window.setTimeout(() => first.focus(), 40);
  };

  const openAuthModal = (mode = 'login', opts = {}) => {
    if (store.user) return;
    store.auth = { mode, role: opts.role || 'buyer' };
    openModal(`
      <div class="auth-modal__logo">
        <span class="logo__mark">${LOGO_MARK}</span>
        <span class="logo__text">Super<span>Cart</span></span>
      </div>
      <div class="modal__head" style="margin-bottom:14px">
        <div><h3 id="auth-title"></h3><p id="auth-subtitle"></p></div>
        <button type="button" class="modal__close" data-close-modal aria-label="Закрыть">${icon('x')}</button>
      </div>
      <div class="auth-tabs">
        <button type="button" class="auth-tab" data-auth-tab="login">Вход</button>
        <button type="button" class="auth-tab" data-auth-tab="register">Регистрация</button>
      </div>
      <div id="auth-error"></div>
      <form id="auth-form" class="auth-form" novalidate></form>
      <div class="auth-switch-note" id="auth-note"></div>
      <div class="demo-accounts" id="demo-accounts">
        <div class="demo-accounts__title">Демо-доступы (нажмите, чтобы войти)</div>
        <div class="demo-accounts__list">
          ${DEMO_ACCOUNTS.map((acc) => `
            <button type="button" class="demo-account" data-demo-user="${acc.username}" data-demo-pass="${acc.password}">
              <span>${acc.label}</span><code>${acc.username} / ${acc.password}</code>
            </button>`).join('')}
        </div>
      </div>
    `);
    renderAuthBody();

    const form = $('#auth-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      await submitAuthForm();
    });
  };

  const authModalClick = async (e) => {
    const tab = e.target.closest('[data-auth-tab]');
    if (tab) {
      store.auth.mode = tab.dataset.authTab;
      renderAuthBody();
      return;
    }
    const switcher = e.target.closest('[data-auth-switch]');
    if (switcher) {
      store.auth.mode = switcher.dataset.authSwitch;
      renderAuthBody();
      return;
    }
    const demo = e.target.closest('[data-demo-user]');
    if (demo) {
      store.auth.mode = 'login';
      renderAuthBody();
      const form = $('#auth-form');
      if (form) {
        form.username.value = demo.dataset.demoUser;
        form.password.value = demo.dataset.demoPass;
        await submitAuthForm();
      }
    }
  };

  const submitAuthForm = async () => {
    const form = $('#auth-form');
    const errorBox = $('#auth-error');
    if (!form || form.dataset.busy === '1') return;
    const data = Object.fromEntries(new FormData(form).entries());
    const isLogin = store.auth.mode === 'login';
    if (!data.username || !data.password) {
      errorBox.innerHTML = `<div class="form-error">${icon('alert')} Заполните все обязательные поля.</div>`;
      return;
    }
    if (!isLogin && !data.email) {
      errorBox.innerHTML = `<div class="form-error">${icon('alert')} Укажите e-mail.</div>`;
      return;
    }
    const btn = $('[data-submit-btn]', form);
    form.dataset.busy = '1';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner"></span> ${isLogin ? 'Входим…' : 'Создаём аккаунт…'}`;
    }
    errorBox.innerHTML = '';
    try {
      const response = isLogin
        ? await api('/auth/login/', { method: 'POST', body: { username: data.username, password: data.password }, auth: false })
        : await api('/auth/register/', {
            method: 'POST',
            body: {
              username: data.username,
              email: data.email,
              password: data.password,
              role: data.role || 'buyer',
            },
            auth: false,
          });
      await handleAuthSuccess(response);
    } catch (err) {
      errorBox.innerHTML = `<div class="form-error">${icon('alert')} ${esc(err.message)}</div>`;
      form.dataset.busy = '';
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `${isLogin ? 'Войти' : 'Создать аккаунт'} ${icon('arrowRight')}`;
      }
    }
  };

  const handleAuthSuccess = async (data) => {
    setTokens(data.access, data.refresh || store.refresh);
    if (data.user) store.user = data.user;
    else {
      try {
        store.user = await api('/auth/me/');
      } catch (err) {
        store.user = null;
      }
    }
    closeModal();
    updateAuthUI();
    try {
      await loadCart();
    } catch (err) {
      /* ignore */
    }
    toast(`Добро пожаловать, ${store.user ? store.user.display_name : ''}!`, 'success');
    const pending = store.pendingAction;
    store.pendingAction = null;
    if (pending && pending.type === 'add') {
      const ok = await addToCart(pending.productId, pending.quantity, { redirect: pending.redirect });
      if (ok && pending.redirect) return;
    }
    handleRoute();
  };

  const logoutLocal = () => {
    setTokens(null, null);
    store.user = null;
    store.cart = null;
    setCartBadge(0);
  };

  const doLogout = () => {
    logoutLocal();
    updateAuthUI();
    closeUserMenu();
    toast('Вы вышли из аккаунта.', 'info');
    const route = parseRoute();
    if (['/cart', '/checkout', '/orders', '/profile', '/admin'].includes(route.path)) {
      go('/');
    } else {
      const current = location.hash;
      location.hash = '#/';
      if (!current || current === '#/' || current === '#') handleRoute();
    }
  };

  const closeUserMenu = () => {
    const menu = $('#user-menu');
    if (menu) menu.classList.remove('is-open');
  };

  const updateAuthUI = () => {
    const area = $('#auth-area');
    if (!area) return;
    const u = store.user;
    if (u) {
      area.innerHTML = `
        <button type="button" class="user-chip" id="user-chip" aria-haspopup="true" aria-expanded="false">
          <span class="avatar">${esc(initials(u.display_name || u.username))}</span>
          <span class="user-chip__name">${esc(u.display_name || u.username)}</span>
          ${icon('chevronDown')}
        </button>
        <div class="user-menu" id="user-menu">
          <div class="user-menu__head">
            <b>${esc(u.display_name || u.username)}</b>
            <span>${esc(u.email || '')}</span>
          </div>
          <a class="user-menu__item" href="#/profile">${icon('user')} Профиль</a>
          <a class="user-menu__item" href="#/orders">${icon('orders')} Мои заказы</a>
          ${(u.is_staff || u.can_manage_products) ? `<a class="user-menu__item" href="#/admin">${icon('grid')} ${u.is_staff ? 'Админ-панель' : 'Мои товары'}</a>` : ''}
          <button type="button" class="user-menu__item user-menu__item--danger" data-action="logout">${icon('logout')} Выйти</button>
        </div>`;
    } else {
      area.innerHTML = '<button type="button" class="btn-login" data-open-auth>Войти</button>';
    }
    const isStaff = !!(u && u.is_staff);
    const canManage = !!(u && (u.is_staff || u.can_manage_products));
    const panelLabel = isStaff ? 'Админ-панель' : 'Мои товары';
    const adminLink = $('#admin-link');
    if (adminLink) {
      adminLink.hidden = !canManage;
      adminLink.textContent = panelLabel;
    }
    $$('[data-admin-link]').forEach((el) => { el.hidden = !canManage; });
    $$('[data-seller-link]').forEach((el) => { el.hidden = !(u && (u.role === 'seller' || isStaff)); });
  };

  /* ---------------- Cart helpers ---------------- */

  const setCartBadge = (count = 0) => {
    const badges = [$('#cart-badge'), $('#mnav-cart-badge')];
    badges.forEach((el) => {
      if (!el) return;
      const value = Number(count) || 0;
      el.textContent = value > 99 ? '99+' : String(value);
      el.hidden = value <= 0;
    });
  };

  const loadCart = async () => {
    if (!store.user) {
      store.cart = null;
      setCartBadge(0);
      return null;
    }
    store.cart = await api('/cart/');
    setCartBadge(store.cart.total_quantity);
    return store.cart;
  };

  const emptyCart = () => ({
    items: [], subtotal: 0, items_count: 0, total_quantity: 0, delivery: 0, total: 0,
  });

  const addToCart = async (productId, quantity = 1, opts = {}) => {
    if (!store.user) {
      store.pendingAction = { type: 'add', productId, quantity, redirect: opts.redirect || null };
      openAuthModal('login');
      return false;
    }
    try {
      const res = await api('/cart/items/', {
        method: 'POST',
        body: { product: productId, quantity },
      });
      store.cart = res.cart;
      setCartBadge(store.cart.total_quantity);
      if (!opts.silent) toast(res.message, 'success');
      if (opts.redirect) {
        go(opts.redirect);
        return true;
      }
      if (parseRoute().path === '/cart') renderCartView();
      return true;
    } catch (err) {
      toast(err.message, 'error');
      return false;
    }
  };

  let cartBusy = false;

  const updateCartItem = async (itemId, quantity) => {
    if (cartBusy) return;
    cartBusy = true;
    try {
      const res = await api(`/cart/items/${itemId}/`, { method: 'PATCH', body: { quantity } });
      store.cart = res.cart;
      setCartBadge(store.cart.total_quantity);
      renderCartView();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      cartBusy = false;
    }
  };

  const removeCartItem = async (itemId) => {
    if (cartBusy) return;
    cartBusy = true;
    try {
      const res = await api(`/cart/items/${itemId}/`, { method: 'DELETE' });
      store.cart = res.cart;
      setCartBadge(store.cart.total_quantity);
      toast(res.message, 'info');
      renderCartView();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      cartBusy = false;
    }
  };

  const clearCart = async () => {
    if (cartBusy) return;
    const ok = await confirmDialog({
      title: 'Очистить корзину?',
      message: 'Все товары будут удалены из корзины. Это действие нельзя отменить.',
      confirmText: 'Очистить',
      danger: true,
    });
    if (!ok) return;
    cartBusy = true;
    try {
      const res = await api('/cart/', { method: 'DELETE' });
      store.cart = res.cart;
      setCartBadge(0);
      toast(res.message, 'info');
      renderCartView();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      cartBusy = false;
    }
  };

  /* ---------------- Routing helpers ---------------- */

  const parseRoute = () => {
    const raw = location.hash.replace(/^#/, '') || '/';
    const [pathPart, queryPart = ''] = raw.split('?');
    const path = pathPart || '/';
    const params = {};
    new URLSearchParams(queryPart).forEach((value, key) => { params[key] = value; });
    return { path, params, raw };
  };

  const buildQuery = (params = {}) => {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') search.set(key, value);
    });
    const str = search.toString();
    return str ? `?${str}` : '';
  };

  const go = (path) => {
    const target = `#${path}`;
    if (location.hash === target) handleRoute();
    else location.hash = target;
  };

  const goParams = (path, params) => go(`${path}${buildQuery(params)}`);

  const authRequired = (what = 'этот раздел') => {
    app.innerHTML = `<div class="container fade-up">
      <div class="empty" style="margin-top:32px">
        <div class="empty__icon">${icon('lock')}</div>
        <h3>Нужно войти в аккаунт</h3>
        <p>Чтобы открыть ${esc(what)}, войдите или создайте новый аккаунт SuperCart — это займёт меньше минуты.</p>
        <button type="button" class="btn btn--primary btn--lg" data-open-auth>Войти или зарегистрироваться ${icon('arrowRight')}</button>
      </div>
    </div>`;
  };

  const loadingHtml = (text = 'Загружаем данные…') =>
    `<div class="container"><div class="loading-block"><span class="spinner"></span>${esc(text)}</div></div>`;

  const errorHtml = (message) => `
    <div class="container fade-up">
      <div class="empty" style="margin-top:32px">
        <div class="empty__icon" style="background:var(--coral-soft);color:#d92d2d">${icon('alert')}</div>
        <h3>Что-то пошло не так</h3>
        <p>${esc(message)}</p>
        <button type="button" class="btn btn--primary" onclick="location.reload()">Обновить страницу</button>
      </div>
    </div>`;

  /* ---------------- Shared product components ---------------- */

  const productCard = (p) => {
    const inStock = Number(p.quantity) > 0;
    const discount = Number(p.discount_percent) || 0;
    const img = productImage(p);
    const fallback = fallbackImg(p.category);
    return `
      <article class="product-card fade-up ${inStock ? '' : 'is-oos'}">
        <a class="product-card__media ${categoryBg(p.category)}" href="#/product/${p.id}" aria-label="${esc(p.name)}">
          <img class="product-card__img" src="${esc(img)}" alt="${esc(p.name)}" loading="lazy"
               onerror="this.onerror=null;this.src='${fallback}'">
          <div class="product-card__badges">
            ${discount ? `<span class="badge badge--sale">−${discount}%</span>` : ''}
            ${p.is_featured ? '<span class="badge badge--hit">Хит</span>' : ''}
            ${!inStock ? '<span class="badge badge--oos">Нет в наличии</span>' : ''}
          </div>
        </a>
        <div class="product-card__body">
          <span class="product-card__cat">${esc(p.category_label || categoryLabel(p.category))}</span>
          <a class="product-card__title" href="#/product/${p.id}">${esc(p.name)}</a>
          <div class="rating">${icon('star')} ${Number(p.rating).toFixed(1)} <span>(${p.reviews_count})</span></div>
          <div class="product-card__foot">
            <div class="price-block">
              <span class="price">${money(p.price)}</span>
              ${p.old_price ? `<span class="price-old">${money(p.old_price)}</span>` : ''}
            </div>
            <button type="button" class="add-btn" data-add-to-cart="${p.id}" ${inStock ? '' : 'disabled'}
                    aria-label="Добавить «${esc(p.name)}» в корзину" title="${inStock ? 'В корзину' : 'Нет в наличии'}">
              ${icon(inStock ? 'cart' : 'x')}
            </button>
          </div>
        </div>
      </article>`;
  };

  const productSkeleton = (count = 4, extraClass = '') => `
    <div class="product-grid ${extraClass}">
      ${Array.from({ length: count }).map(() => `
        <div class="skeleton-card">
          <div class="skeleton skeleton-media"></div>
          <div class="skeleton-body">
            <div class="skeleton skeleton-line skeleton-line--sm"></div>
            <div class="skeleton skeleton-line skeleton-line--lg"></div>
            <div class="skeleton skeleton-line" style="width:60%"></div>
            <div class="skeleton skeleton-line skeleton-line--price"></div>
          </div>
        </div>`).join('')}
    </div>`;

  const inlineError = (message) => `
    <div class="empty">
      <div class="empty__icon" style="background:var(--coral-soft);color:#d92d2d">${icon('alert')}</div>
      <h3>Не удалось загрузить данные</h3>
      <p>${esc(message)}</p>
      <button type="button" class="btn btn--primary" onclick="location.reload()">Попробовать снова</button>
    </div>`;

  const categoryCardsHtml = (activeSlug = '') => {
    const list = store.categories.length
      ? store.categories
      : Object.entries(CATEGORIES).map(([slug, meta]) => ({ slug, label: meta.label, icon: meta.icon, count: 0 }));
    return list.map((c) => {
      const meta = CATEGORIES[c.slug] || { icon: 'bag' };
      return `
        <a href="#/catalog?category=${encodeURIComponent(c.slug)}" class="cat-card ${activeSlug === c.slug ? 'is-active' : ''}">
          <span class="cat-card__icon"><img src="${STATIC}categories/${meta.icon}.svg" alt=""></span>
          <span class="cat-card__name">${esc(c.label)}</span>
          <span class="cat-card__count">${c.count || 0} ${plural(c.count || 0, 'товар', 'товара', 'товаров')}</span>
        </a>`;
    }).join('');
  };

  const loadCategories = async () => {
    try {
      store.categories = await api('/products/categories/', { auth: false });
    } catch (err) {
      store.categories = [];
    }
  };

  /* ---------------- Home page ---------------- */

  const renderHome = async (route, isCurrent) => {
    app.innerHTML = `
      <div class="container">
        <section class="hero">
          <div class="hero__content">
            <span class="hero__eyebrow">${icon('sparkles')} Новая коллекция уже здесь</span>
            <h1>Покупай ярче.<br>Живи <em>быстрее.</em></h1>
            <p class="hero__sub">SuperCart собрал самое интересное: гаджеты, моду, уют для дома и товары для хобби. Быстрая доставка, честные цены и только проверенные продавцы.</p>
            <div class="hero__actions">
              <a href="#/catalog" class="btn btn--lime btn--lg">Перейти в каталог ${icon('arrowRight')}</a>
              <a href="#/catalog?on_sale=1" class="btn btn--ghost btn--lg">Смотреть скидки</a>
            </div>
            <div class="hero__stats">
              <div class="hero__stat"><b id="hero-stat-products">—</b><span>товаров в каталоге</span></div>
              <div class="hero__stat"><b>4.9</b><span>средний рейтинг</span></div>
              <div class="hero__stat"><b>24/7</b><span>поддержка клиентов</span></div>
            </div>
          </div>
          <div class="hero__visual" aria-hidden="true">
            <div class="hero__ring"></div>
            <div class="hero__blob"></div>
            <div class="hero__product"><img src="${STATIC}products/headphones.svg" alt=""></div>
            <div class="float-card float-card--sale"><b>−20%</b><small>на хиты</small></div>
            <div class="float-card float-card--rating">
              <span class="float-card__icon">${icon('star')}</span>
              <div><b>4.9 из 5</b><small>тысячи довольных покупателей</small></div>
            </div>
            <div class="float-card float-card--delivery">
              <span class="float-card__icon">${icon('truck')}</span>
              <div><b>Доставка 1–3 дня</b><small>по всей России</small></div>
            </div>
          </div>
        </section>

        <section class="section">
          <div class="section__head">
            <div>
              <span class="section__kicker">${icon('grid')} Категории</span>
              <h2 class="section__title">Найдите своё</h2>
            </div>
            <a href="#/catalog" class="section__link">Весь каталог ${icon('arrowRight')}</a>
          </div>
          <div class="cat-grid">${categoryCardsHtml()}</div>
        </section>

        <section class="section" id="section-featured">
          <div class="section__head">
            <div>
              <span class="section__kicker">${icon('bolt')} Выбор покупателей</span>
              <h2 class="section__title">Хиты недели</h2>
              <p class="section__sub">Товары, которые чаще всего добавляют в корзину.</p>
            </div>
            <a href="#/catalog?ordering=popular" class="section__link">Смотреть все ${icon('arrowRight')}</a>
          </div>
          <div id="home-featured">${productSkeleton(4)}</div>
        </section>

        <section class="promo">
          <div class="promo__content">
            <span class="promo__kicker">${icon('bolt')} Подборка для геймеров</span>
            <h3>Прокачай свой сетап вместе с SuperCart</h3>
            <p>Механические клавиатуры, лёгкие мыши и всё для комфортной игры — с доставкой за 1–3 дня.</p>
            <a href="#/catalog?category=gaming" class="btn btn--dark btn--lg">Смотреть гейминг ${icon('arrowRight')}</a>
          </div>
          <div class="promo__visual" aria-hidden="true">
            <div class="promo__visual-inner"><img src="${STATIC}products/keyboard.svg" alt=""></div>
          </div>
        </section>

        <section class="section" id="section-sale">
          <div class="section__head">
            <div>
              <span class="section__kicker">${icon('sparkles')} Выгодно</span>
              <h2 class="section__title">Горячие скидки</h2>
              <p class="section__sub">Успейте забрать любимые товары по приятной цене.</p>
            </div>
            <a href="#/catalog?on_sale=1" class="section__link">Все скидки ${icon('arrowRight')}</a>
          </div>
          <div id="home-sale">${productSkeleton(4)}</div>
        </section>

        <section class="section" id="section-new">
          <div class="section__head">
            <div>
              <span class="section__kicker">${icon('sparkles')} Только что привезли</span>
              <h2 class="section__title">Новинки каталога</h2>
            </div>
            <a href="#/catalog" class="section__link">Открыть каталог ${icon('arrowRight')}</a>
          </div>
          <div id="home-new">${productSkeleton(8)}</div>
        </section>

        <section class="section">
          <div class="section__head">
            <div>
              <span class="section__kicker">${icon('shield')} Удобно и надёжно</span>
              <h2 class="section__title">Почему SuperCart</h2>
            </div>
          </div>
          <div class="perks">
            <div class="perk"><span class="perk__icon">${icon('truck')}</span><div><b>Быстрая доставка</b><span>1–3 дня по всей России</span></div></div>
            <div class="perk"><span class="perk__icon">${icon('refresh')}</span><div><b>Легкий возврат</b><span>30 дней на обмен и возврат</span></div></div>
            <div class="perk"><span class="perk__icon">${icon('shield')}</span><div><b>Безопасная оплата</b><span>Картой, онлайн или при получении</span></div></div>
            <div class="perk"><span class="perk__icon">${icon('headset')}</span><div><b>Поддержка 24/7</b><span>Всегда на связи и готовы помочь</span></div></div>
          </div>
        </section>
      </div>`;

    try {
      const [meta, featuredRes, saleRes, newestRes] = await Promise.all([
        api('/products/meta/', { auth: false }),
        api('/products/?featured=1&page_size=4&ordering=popular', { auth: false }),
        api('/products/?on_sale=1&page_size=4&ordering=popular', { auth: false }),
        api('/products/?page_size=8&ordering=new', { auth: false }),
      ]);
      if (!isCurrent()) return;

      const statEl = $('#hero-stat-products');
      if (statEl) statEl.textContent = `${meta.total_products}+`;

      const newest = newestRes.results || [];
      const featured = (featuredRes.results && featuredRes.results.length)
        ? featuredRes.results
        : newest.slice(0, 4);
      const featuredEl = $('#home-featured');
      if (featuredEl) {
        featuredEl.innerHTML = featured.length
          ? `<div class="product-grid">${featured.map(productCard).join('')}</div>`
          : inlineError('В каталоге пока нет товаров.');
      }

      const sale = saleRes.results || [];
      const saleSection = $('#section-sale');
      const saleEl = $('#home-sale');
      if (saleSection && saleEl) {
        if (sale.length) saleEl.innerHTML = `<div class="product-grid">${sale.map(productCard).join('')}</div>`;
        else saleSection.style.display = 'none';
      }

      const newestEl = $('#home-new');
      if (newestEl) {
        newestEl.innerHTML = newest.length
          ? `<div class="product-grid">${newest.map(productCard).join('')}</div>`
          : inlineError('В каталоге пока нет товаров.');
      }
    } catch (err) {
      if (!isCurrent()) return;
      ['#home-featured', '#home-sale', '#home-new'].forEach((sel) => {
        const el = $(sel);
        if (el) el.innerHTML = inlineError(err.message);
      });
    }
  };

  /* ---------------- Catalog page ---------------- */

  const CATALOG_ORDERINGS = [
    ['new', 'Сначала новинки'],
    ['popular', 'Популярные'],
    ['rating', 'Высокий рейтинг'],
    ['price_asc', 'Сначала дешевле'],
    ['price_desc', 'Сначала дороже'],
  ];

  const activeFilterCount = (params) =>
    ['category', 'on_sale', 'in_stock', 'min_price', 'max_price'].filter((key) => params[key]).length;

  const filtersHtml = (params) => {
    const cats = store.categories.length
      ? store.categories
      : Object.entries(CATEGORIES).map(([slug, meta]) => ({ slug, label: meta.label, icon: meta.icon, count: 0 }));
    const activeCat = params.category || '';
    return `
      <div class="filters__head">
        <h3>Фильтры</h3>
        <button type="button" class="filters__reset" data-clear-filters>Сбросить</button>
      </div>
      <div class="filter-group">
        <h4>Категории</h4>
        <div class="filter-list">
          <label class="filter-option ${!activeCat ? 'is-active' : ''}">
            <input type="radio" name="category" value="" data-filter-category ${!activeCat ? 'checked' : ''}>
            <span class="filter-option__label">Все товары</span>
          </label>
          ${cats.map((c) => `
            <label class="filter-option ${activeCat === c.slug ? 'is-active' : ''}">
              <input type="radio" name="category" value="${esc(c.slug)}" data-filter-category ${activeCat === c.slug ? 'checked' : ''}>
              <span class="filter-option__label">${esc(c.label)}</span>
              <span class="filter-option__count">${c.count || 0}</span>
            </label>`).join('')}
        </div>
      </div>
      <div class="filter-group">
        <h4>Цена, ₽</h4>
        <form id="price-form" class="price-inputs">
          <input class="input" type="number" min="0" step="1" name="min_price" placeholder="от" value="${esc(params.min_price || '')}" aria-label="Минимальная цена">
          <span>—</span>
          <input class="input" type="number" min="0" step="1" name="max_price" placeholder="до" value="${esc(params.max_price || '')}" aria-label="Максимальная цена">
          <button type="submit" class="btn btn--primary btn--sm price-apply" aria-label="Применить фильтр по цене">${icon('check')}</button>
        </form>
      </div>
      <div class="filter-group">
        <h4>Параметры</h4>
        <div class="filter-checks">
          <label class="filter-option ${params.in_stock ? 'is-active' : ''}">
            <input type="checkbox" data-filter-check="in_stock" ${params.in_stock ? 'checked' : ''}>
            <span class="filter-option__label">Только в наличии</span>
          </label>
          <label class="filter-option ${params.on_sale ? 'is-active' : ''}">
            <input type="checkbox" data-filter-check="on_sale" ${params.on_sale ? 'checked' : ''}>
            <span class="filter-option__label">Со скидкой</span>
          </label>
        </div>
      </div>`;
  };

  const activeFiltersHtml = (params) => {
    const chips = [];
    const add = (key, label) =>
      chips.push(`<span class="chip chip--brand">${esc(label)} <button type="button" data-remove-filter="${key}" aria-label="Убрать фильтр">${icon('x')}</button></span>`);
    if (params.search) add('search', `Поиск: «${params.search}»`);
    if (params.category) add('category', categoryLabel(params.category));
    if (params.on_sale) add('on_sale', 'Со скидкой');
    if (params.in_stock) add('in_stock', 'В наличии');
    if (params.min_price) add('min_price', `Цена от ${money(params.min_price)}`);
    if (params.max_price) add('max_price', `Цена до ${money(params.max_price)}`);
    if (!chips.length) return '';
    return `<div class="active-filters">
      ${chips.join('')}
      ${chips.length > 1 ? '<button type="button" class="chip" data-clear-filters>Сбросить все</button>' : ''}
    </div>`;
  };

  const renderPagination = (count, page, pageSize, params, path = '/catalog') => {
    const total = Math.max(1, Math.ceil(count / pageSize));
    if (total <= 1) return '';
    const pages = [];
    for (let i = 1; i <= total; i += 1) {
      if (i === 1 || i === total || Math.abs(i - page) <= 1) pages.push(i);
      else if (pages[pages.length - 1] !== '…') pages.push('…');
    }
    const link = (p) => `#${path}${buildQuery({ ...params, page: p === 1 ? '' : p })}`;
    const prevDisabled = page <= 1;
    const nextDisabled = page >= total;
    return `<nav class="pagination" aria-label="Страницы">
      <a class="page-btn" href="${prevDisabled ? 'javascript:void(0)' : link(page - 1)}" aria-label="Предыдущая страница" ${prevDisabled ? 'aria-disabled="true" style="opacity:.4;pointer-events:none"' : ''}>${icon('chevronLeft')}</a>
      ${pages.map((p) => (p === '…'
        ? '<span class="page-dots">…</span>'
        : `<a class="page-btn ${p === page ? 'is-active' : ''}" href="${link(p)}" ${p === page ? 'aria-current="page"' : ''}>${p}</a>`)).join('')}
      <a class="page-btn" href="${nextDisabled ? 'javascript:void(0)' : link(page + 1)}" aria-label="Следующая страница" ${nextDisabled ? 'aria-disabled="true" style="opacity:.4;pointer-events:none"' : ''}>${icon('chevronRight')}</a>
    </nav>`;
  };

  const updateCatalogParams = (changes) => {
    const { path, params } = parseRoute();
    const next = { ...params, ...changes };
    if (!('page' in changes)) delete next.page;
    Object.keys(next).forEach((key) => {
      if (next[key] === '' || next[key] === null || next[key] === undefined) delete next[key];
    });
    goParams(path === '/' ? '/catalog' : path, next);
  };

  const catalogTitle = (params) => {
    if (params.category) return categoryLabel(params.category);
    if (params.search) return `Поиск: «${params.search}»`;
    if (params.on_sale) return 'Товары со скидкой';
    if (params.in_stock) return 'Товары в наличии';
    return 'Каталог товаров';
  };

  const renderCatalog = async (route, isCurrent) => {
    const params = { ...route.params };
    const page = Math.max(1, parseInt(params.page || '1', 10) || 1);
    const ordering = params.ordering || 'new';
    const count = activeFilterCount(params);
    const headerSearch = $('#header-search-input');
    if (headerSearch) headerSearch.value = params.search || '';

    app.innerHTML = `
      <div class="container">
        <nav class="breadcrumbs" aria-label="Хлебные крошки">
          <a href="#/">Главная</a><span class="sep">/</span><span class="current">${esc(catalogTitle(params))}</span>
        </nav>
        <div class="page-head">
          <h1>${esc(catalogTitle(params))}</h1>
          <p>Выбирайте товары по душе — доставка по всей России бесплатно.</p>
        </div>
        <div class="catalog-layout">
          <aside class="filters" id="filters-panel">${filtersHtml(params)}</aside>
          <div>
            <div class="catalog-toolbar">
              <div class="catalog-toolbar__left">
                <button type="button" class="filters-toggle" id="filters-toggle">
                  ${icon('filter')} Фильтры ${count ? `<span class="filter-count">${count}</span>` : ''}
                </button>
                <span class="catalog-toolbar__count" id="catalog-count">Загружаем товары…</span>
              </div>
              <div class="catalog-toolbar__right">
                <select class="input sort-select" id="catalog-sort" aria-label="Сортировка">
                  ${CATALOG_ORDERINGS.map(([value, label]) => `<option value="${value}" ${ordering === value ? 'selected' : ''}>${label}</option>`).join('')}
                </select>
              </div>
            </div>
            ${activeFiltersHtml(params)}
            <div id="catalog-results">${productSkeleton(6, 'product-grid--catalog')}</div>
          </div>
        </div>
      </div>`;

    const query = {
      page,
      page_size: 12,
      ordering,
      search: params.search || '',
      category: params.category || '',
      on_sale: params.on_sale ? '1' : '',
      in_stock: params.in_stock ? '1' : '',
      min_price: params.min_price || '',
      max_price: params.max_price || '',
    };

    try {
      const data = await api(`/products/${buildQuery(query)}`, { auth: false });
      if (!isCurrent()) return;
      const resultsEl = $('#catalog-results');
      const countEl = $('#catalog-count');
      if (countEl) {
        countEl.innerHTML = `Найдено: <b>${data.count}</b> ${plural(data.count, 'товар', 'товара', 'товаров')}`;
      }
      if (!resultsEl) return;
      if (data.results.length) {
        resultsEl.innerHTML = `
          <div class="product-grid product-grid--catalog">${data.results.map(productCard).join('')}</div>
          ${renderPagination(data.count, page, 12, params)}`;
      } else {
        resultsEl.innerHTML = `
          <div class="empty">
            <div class="empty__icon">${icon('search')}</div>
            <h3>Ничего не найдено</h3>
            <p>Попробуйте изменить запрос или сбросить часть фильтров — наверняка найдётся что-то интересное.</p>
            <button type="button" class="btn btn--primary" data-clear-filters>Сбросить фильтры</button>
          </div>`;
      }
    } catch (err) {
      if (!isCurrent()) return;
      const resultsEl = $('#catalog-results');
      if (resultsEl) resultsEl.innerHTML = inlineError(err.message);
    }
  };

  /* ---------------- Product detail page ---------------- */

  const renderProductDetail = async (route, isCurrent) => {
    const id = Number(route.path.split('/')[2]);
    if (!id) { go('/catalog'); return; }
    app.innerHTML = loadingHtml('Загружаем товар…');
    try {
      const p = await api(`/products/${id}/`);
      if (!isCurrent()) return;

      let related = [];
      try {
        const relRes = await api(`/products/?category=${encodeURIComponent(p.category)}&page_size=5&ordering=popular`, { auth: false });
        related = (relRes.results || []).filter((item) => item.id !== p.id).slice(0, 4);
      } catch (err) {
        related = [];
      }
      if (!isCurrent()) return;

      const inStock = Number(p.quantity) > 0;
      const maxQty = Math.max(0, Number(p.quantity) || 0);
      const discount = Number(p.discount_percent) || 0;
      const img = productImage(p);
      const fallback = fallbackImg(p.category);
      const save = p.old_price ? Number(p.old_price) - Number(p.price) : 0;

      let stockClass = 'stock-info--ok';
      let stockText = `В наличии • ${p.quantity} шт.`;
      if (!inStock) {
        stockClass = 'stock-info--out';
        stockText = 'Нет в наличии';
      } else if (maxQty < 5) {
        stockClass = 'stock-info--low';
        stockText = `Осталось мало • ${p.quantity} шт.`;
      }

      const sellerName = p.seller_name || p.seller_username || 'Продавец SuperCart';

      app.innerHTML = `
        <div class="container">
          <nav class="breadcrumbs" aria-label="Хлебные крошки">
            <a href="#/">Главная</a><span class="sep">/</span>
            <a href="#/catalog">Каталог</a><span class="sep">/</span>
            <a href="#/catalog?category=${encodeURIComponent(p.category)}">${esc(p.category_label || categoryLabel(p.category))}</a><span class="sep">/</span>
            <span class="current">${esc(p.name)}</span>
          </nav>

          <div class="product-page">
            <div class="product-gallery ${categoryBg(p.category)}">
              <div class="product-gallery__badges">
                ${discount ? `<span class="badge badge--sale">−${discount}%</span>` : ''}
                ${p.is_featured ? '<span class="badge badge--hit">Хит продаж</span>' : ''}
                ${!inStock ? '<span class="badge badge--oos">Нет в наличии</span>' : ''}
              </div>
              <img src="${esc(img)}" alt="${esc(p.name)}" onerror="this.onerror=null;this.src='${fallback}'">
            </div>

            <div class="product-info">
              <div class="product-info__chips">
                <a class="chip chip--brand" href="#/catalog?category=${encodeURIComponent(p.category)}">${esc(p.category_label || categoryLabel(p.category))}</a>
                ${p.is_active === false ? '<span class="badge badge--gray">Снят с продажи</span>' : ''}
              </div>
              <h1>${esc(p.name)}</h1>
              <div class="product-meta">
                <span class="rating">${icon('star')} ${Number(p.rating).toFixed(1)} <span>(${p.reviews_count} ${plural(p.reviews_count, 'отзыв', 'отзыва', 'отзывов')})</span></span>
                <span class="product-meta__seller">Продавец: <b>${esc(sellerName)}</b></span>
                <span class="badge badge--green">${icon('shield')} Проверенный продавец</span>
              </div>

              <div class="product-price-row">
                <span class="product-price">${money(p.price)}</span>
                ${p.old_price ? `<span class="product-price-old">${money(p.old_price)}</span>` : ''}
                ${discount ? `<span class="product-save">Выгода ${money(save)}</span>` : ''}
              </div>

              <p class="product-desc">${esc(p.description || 'Описание товара скоро появится.')}</p>
              <div class="stock-info ${stockClass}">${esc(stockText)}</div>

              <div class="buy-row">
                <div class="qty-stepper" aria-label="Количество">
                  <button type="button" data-qty-minus aria-label="Уменьшить количество" ${maxQty <= 1 ? 'disabled' : ''}>${icon('minus')}</button>
                  <strong id="qty-value">1</strong>
                  <button type="button" data-qty-plus aria-label="Увеличить количество" ${maxQty <= 1 ? 'disabled' : ''}>${icon('plus')}</button>
                </div>
                <button type="button" class="btn btn--primary btn--lg" id="detail-add" ${inStock ? '' : 'disabled'}>
                  ${icon('cart')} Добавить в корзину
                </button>
                <button type="button" class="btn btn--outline btn--lg" id="detail-buy" ${inStock ? '' : 'disabled'}>
                  Купить сейчас
                </button>
              </div>

              <div class="product-benefits">
                <div class="product-benefit">${icon('truck')}<div>Доставка 1–3 дня<span>по всей России бесплатно</span></div></div>
                <div class="product-benefit">${icon('refresh')}<div>Возврат 30 дней<span>без лишних вопросов</span></div></div>
                <div class="product-benefit">${icon('shield')}<div>Безопасная оплата<span>картой, онлайн или при получении</span></div></div>
              </div>

              <div class="seller-card">
                <span class="seller-card__avatar">${esc(initials(sellerName))}</span>
                <div>
                  <b>${esc(sellerName)}</b>
                  <span>Продавец SuperCart · товар прошёл проверку</span>
                </div>
              </div>
            </div>
          </div>

          ${related.length ? `
            <section class="section">
              <div class="section__head">
                <div>
                  <span class="section__kicker">${icon('sparkles')} Вам может понравиться</span>
                  <h2 class="section__title">Похожие товары</h2>
                </div>
                <a href="#/catalog?category=${encodeURIComponent(p.category)}" class="section__link">Смотреть ещё ${icon('arrowRight')}</a>
              </div>
              <div class="product-grid">${related.map(productCard).join('')}</div>
            </section>` : ''}
        </div>`;

      let qty = 1;
      const qtyValue = $('#qty-value');
      const minusBtn = $('[data-qty-minus]');
      const plusBtn = $('[data-qty-plus]');
      const addBtn = $('#detail-add');
      const buyBtn = $('#detail-buy');

      if (qtyValue && minusBtn && plusBtn) {
        minusBtn.addEventListener('click', () => {
          qty = Math.max(1, qty - 1);
          qtyValue.textContent = String(qty);
          minusBtn.disabled = qty <= 1;
          plusBtn.disabled = qty >= maxQty;
        });
        plusBtn.addEventListener('click', () => {
          qty = Math.min(maxQty, qty + 1);
          qtyValue.textContent = String(qty);
          minusBtn.disabled = qty <= 1;
          plusBtn.disabled = qty >= maxQty;
        });
      }
      if (addBtn) {
        addBtn.addEventListener('click', async () => {
          addBtn.disabled = true;
          await addToCart(p.id, qty);
          if (document.body.contains(addBtn)) addBtn.disabled = false;
        });
      }
      if (buyBtn) {
        buyBtn.addEventListener('click', () => addToCart(p.id, qty, { redirect: '/checkout' }));
      }
    } catch (err) {
      if (!isCurrent()) return;
      if (err.status === 404) {
        app.innerHTML = `<div class="container"><div class="empty" style="margin-top:32px">
          <div class="empty__icon">${icon('package')}</div>
          <h3>Товар не найден</h3>
          <p>Возможно, он был снят с продажи или ссылка устарела.</p>
          <a href="#/catalog" class="btn btn--primary">Перейти в каталог ${icon('arrowRight')}</a>
        </div></div>`;
      } else {
        app.innerHTML = errorHtml(err.message);
      }
    }
  };

  /* ---------------- Cart page ---------------- */

  const emptyCartHtml = () => `
    <div class="container fade-up">
      <nav class="breadcrumbs"><a href="#/">Главная</a><span class="sep">/</span><span class="current">Корзина</span></nav>
      <div class="empty" style="margin-top:24px">
        <div class="empty__icon">${icon('cart')}</div>
        <h3>Корзина пока пуста</h3>
        <p>Загляните в каталог — там много ярких вещей, которые так и просятся в корзину.</p>
        <a href="#/catalog" class="btn btn--primary btn--lg">Перейти в каталог ${icon('arrowRight')}</a>
      </div>
    </div>`;

  const renderCartView = () => {
    const cart = store.cart || emptyCart();
    if (!cart.items || !cart.items.length) {
      app.innerHTML = emptyCartHtml();
      return;
    }
    const itemWord = plural(cart.total_quantity || 0, 'товар', 'товара', 'товаров');
    const savings = cart.items.reduce((sum, item) => {
      const oldPrice = Number(item.product_old_price || 0);
      const price = Number(item.product_price || 0);
      return sum + (oldPrice > price ? (oldPrice - price) * item.quantity : 0);
    }, 0);

    app.innerHTML = `
      <div class="container fade-up">
        <nav class="breadcrumbs"><a href="#/">Главная</a><span class="sep">/</span><span class="current">Корзина</span></nav>
        <div class="page-head" style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap">
          <div>
            <h1>Корзина</h1>
            <p>${cart.total_quantity} ${itemWord} готовы к оформлению</p>
          </div>
          <button type="button" class="btn btn--ghost btn--sm" data-cart-clear>${icon('trash')} Очистить корзину</button>
        </div>

        <div class="cart-layout">
          <div class="cart-card">
            ${cart.items.map((item) => {
              const inactive = item.product_active === false;
              const lowStock = item.stock < 5 && item.quantity <= item.stock;
              const shortage = item.quantity > item.stock;
              return `
                <div class="cart-item">
                  <a class="cart-item__media ${categoryBg(item.product_category)}" href="#/product/${item.product}">
                    <img src="${esc(item.product_image || fallbackImg(item.product_category))}" alt="${esc(item.product_name)}"
                         onerror="this.onerror=null;this.src='${fallbackImg(item.product_category)}'">
                  </a>
                  <div>
                    <a class="cart-item__title" href="#/product/${item.product}">${esc(item.product_name)}</a>
                    <div class="cart-item__meta">Продавец: <b>${esc(item.seller)}</b> · ${esc(categoryLabel(item.product_category))}</div>
                    <div class="cart-item__controls">
                      <div class="qty-stepper qty-stepper--sm">
                        <button type="button" data-cart-dec="${item.id}" aria-label="Уменьшить количество" ${item.quantity <= 1 ? 'disabled' : ''}>${icon('minus')}</button>
                        <strong>${item.quantity}</strong>
                        <button type="button" data-cart-inc="${item.id}" aria-label="Увеличить количество" ${shortage || inactive ? 'disabled' : ''}>${icon('plus')}</button>
                      </div>
                      <span class="cart-item__unit">${money(item.product_price)} за шт.</span>
                      ${inactive ? '<span class="cart-item__hint cart-item__hint--red">Товар снят с продажи — удалите его из корзины</span>' : ''}
                      ${!inactive && shortage ? `<span class="cart-item__hint cart-item__hint--red">В наличии только ${item.stock} шт.</span>` : ''}
                      ${!inactive && !shortage && lowStock ? `<span class="cart-item__hint">Осталось всего ${item.stock} шт.</span>` : ''}
                    </div>
                  </div>
                  <div class="cart-item__price">
                    <span class="cart-item__subtotal">${money(item.subtotal)}</span>
                    <button type="button" class="icon-btn icon-btn--danger" data-cart-remove="${item.id}" aria-label="Удалить «${esc(item.product_name)}» из корзины" title="Удалить">${icon('trash')}</button>
                  </div>
                </div>`;
            }).join('')}
          </div>

          <aside class="summary">
            <h3>Ваш заказ</h3>
            <div class="summary__rows">
              <div class="summary__row"><span>Товары (${cart.total_quantity})</span><b>${money(cart.subtotal)}</b></div>
              <div class="summary__row summary__row--free"><span>Доставка</span><b>Бесплатно</b></div>
              ${savings > 0 ? `<div class="summary__row summary__row--free"><span>Ваша выгода</span><b>${money(savings)}</b></div>` : ''}
            </div>
            <div class="summary__total"><span>Итого</span><b>${money(cart.total)}</b></div>
            <a href="#/checkout" class="btn btn--primary btn--lg btn--block">Оформить заказ ${icon('arrowRight')}</a>
            <a href="#/catalog" class="btn btn--ghost btn--block" style="margin-top:10px">Продолжить покупки</a>
            <div class="summary__note">${icon('shield')} Безопасная оплата и защита покупателя</div>
          </aside>
        </div>
      </div>`;
  };

  const renderCart = async (route, isCurrent) => {
    if (!store.user) { authRequired('корзину'); return; }
    app.innerHTML = loadingHtml('Загружаем корзину…');
    try {
      await loadCart();
      if (!isCurrent()) return;
      renderCartView();
    } catch (err) {
      if (!isCurrent()) return;
      app.innerHTML = errorHtml(err.message);
    }
  };

  /* ---------------- Checkout page ---------------- */

  const renderOrderSuccess = (order, message) => {
    app.innerHTML = `
      <div class="container fade-up">
        <div class="order-success">
          <div class="order-success__check">${icon('check')}</div>
          <h1>Заказ оформлен!</h1>
          <p>${esc(message)} Спасибо за покупку! Мы уже собираем ваш заказ и передадим его в доставку в ближайшее время.</p>
          <div class="order-success__number">${icon('package')} Заказ №${order.id}</div>
          <div class="order-success__total">${money(order.total_price)} · ${order.items_count} ${plural(order.items_count, 'товар', 'товара', 'товаров')}</div>
          <p style="margin-top:6px;font-size:13.5px">Оплата: ${esc(order.payment_method_label)} · Доставка: бесплатно</p>
          <div class="order-success__actions">
            <a href="#/orders" class="btn btn--primary btn--lg">Мои заказы ${icon('arrowRight')}</a>
            <a href="#/catalog" class="btn btn--outline btn--lg">Продолжить покупки</a>
          </div>
        </div>
      </div>`;
  };

  const checkoutError = (message) => {
    const box = $('#checkout-error');
    if (!box) { toast(message, 'error'); return; }
    box.innerHTML = `<div class="form-error">${icon('alert')} ${esc(message)}</div>`;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const renderCheckout = async (route, isCurrent) => {
    if (!store.user) { authRequired('оформление заказа'); return; }
    app.innerHTML = loadingHtml('Готовим оформление…');
    try {
      await loadCart();
      if (!isCurrent()) return;
      const cart = store.cart || emptyCart();
      if (!cart.items.length) {
        app.innerHTML = emptyCartHtml();
        return;
      }
      const u = store.user;
      const fullName = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.display_name || '';

      app.innerHTML = `
        <div class="container fade-up">
          <nav class="breadcrumbs">
            <a href="#/">Главная</a><span class="sep">/</span>
            <a href="#/cart">Корзина</a><span class="sep">/</span>
            <span class="current">Оформление заказа</span>
          </nav>
          <div class="page-head">
            <h1>Оформление заказа</h1>
            <p>Проверьте контакты и адрес доставки — остался один шаг.</p>
          </div>

          <div class="checkout-layout">
            <form id="checkout-form" class="checkout-form" novalidate>
              <div id="checkout-error"></div>

              <section class="form-card">
                <div class="form-card__head">
                  <span class="form-card__step">1</span>
                  <h3>Контактные данные</h3>
                </div>
                <div class="form-grid">
                  <div class="field field--full">
                    <label for="co-fullname">Имя и фамилия получателя <span>*</span></label>
                    <input class="input" id="co-fullname" name="full_name" value="${esc(fullName)}" placeholder="Иван Петров" autocomplete="name" required>
                  </div>
                  <div class="field field--full">
                    <label for="co-phone">Телефон <span>*</span></label>
                    <input class="input" id="co-phone" name="phone" value="${esc(u.phone || '')}" placeholder="+7 900 123-45-67" autocomplete="tel" required>
                    <span class="field__hint">Позвоним только по вопросам доставки заказа.</span>
                  </div>
                </div>
              </section>

              <section class="form-card">
                <div class="form-card__head">
                  <span class="form-card__step">2</span>
                  <h3>Адрес доставки</h3>
                </div>
                <div class="form-grid">
                  <div class="field">
                    <label for="co-city">Город</label>
                    <input class="input" id="co-city" name="city" placeholder="Москва" autocomplete="address-level2">
                  </div>
                  <div class="field">
                    <label for="co-postal">Индекс</label>
                    <input class="input" id="co-postal" name="postal_code" placeholder="101000" autocomplete="postal-code" inputmode="numeric">
                  </div>
                  <div class="field field--full">
                    <label for="co-address">Улица, дом, квартира <span>*</span></label>
                    <input class="input" id="co-address" name="address" value="${esc(u.address || '')}" placeholder="ул. Арбат, 12, кв. 5" autocomplete="street-address" required>
                  </div>
                  <div class="field field--full">
                    <label for="co-comment">Комментарий к заказу</label>
                    <textarea class="input" id="co-comment" name="comment" placeholder="Например: позвонить за 30 минут до доставки"></textarea>
                  </div>
                </div>
              </section>

              <section class="form-card">
                <div class="form-card__head">
                  <span class="form-card__step">3</span>
                  <h3>Способ оплаты</h3>
                </div>
                <div class="payment-options">
                  <label class="payment-option">
                    <input type="radio" name="payment_method" value="card" checked>
                    <span class="payment-option__icon">${icon('card')}</span>
                    <span><b>Картой</b><span>при получении</span></span>
                  </label>
                  <label class="payment-option">
                    <input type="radio" name="payment_method" value="online">
                    <span class="payment-option__icon">${icon('online')}</span>
                    <span><b>Онлайн</b><span>на сайте</span></span>
                  </label>
                  <label class="payment-option">
                    <input type="radio" name="payment_method" value="cash">
                    <span class="payment-option__icon">${icon('cash')}</span>
                    <span><b>Наличными</b><span>курьеру</span></span>
                  </label>
                </div>
              </section>
            </form>

            <aside class="summary">
              <h3>Ваш заказ</h3>
              <div class="summary__items">
                ${cart.items.map((item) => `
                  <div class="summary__item">
                    <span class="summary__item-media ${categoryBg(item.product_category)}">
                      <img src="${esc(item.product_image || fallbackImg(item.product_category))}" alt="">
                    </span>
                    <span class="summary__item-info">
                      <b>${esc(item.product_name)}</b>
                      <span>${item.quantity} шт. × ${money(item.product_price)}</span>
                    </span>
                    <span class="summary__item-price">${money(item.subtotal)}</span>
                  </div>`).join('')}
              </div>
              <div class="summary__rows">
                <div class="summary__row"><span>Товары (${cart.total_quantity})</span><b>${money(cart.subtotal)}</b></div>
                <div class="summary__row summary__row--free"><span>Доставка</span><b>Бесплатно</b></div>
              </div>
              <div class="summary__total"><span>К оплате</span><b>${money(cart.total)}</b></div>
              <button type="submit" form="checkout-form" class="btn btn--primary btn--lg btn--block" id="checkout-submit">
                Подтвердить заказ ${icon('arrowRight')}
              </button>
              <a href="#/cart" class="btn btn--ghost btn--block" style="margin-top:10px">${icon('arrowLeft')} Вернуться в корзину</a>
              <div class="summary__note">${icon('shield')} Нажимая кнопку, вы соглашаетесь с условиями продажи</div>
            </aside>
          </div>
        </div>`;
    } catch (err) {
      if (!isCurrent()) return;
      app.innerHTML = errorHtml(err.message);
    }
  };

  const submitCheckout = async () => {
    const form = $('#checkout-form');
    const btn = $('#checkout-submit');
    if (!form || form.dataset.busy === '1') return;
    const fd = new FormData(form);
    const payload = {
      full_name: String(fd.get('full_name') || '').trim(),
      phone: String(fd.get('phone') || '').trim(),
      city: String(fd.get('city') || '').trim(),
      address: String(fd.get('address') || '').trim(),
      postal_code: String(fd.get('postal_code') || '').trim(),
      comment: String(fd.get('comment') || '').trim(),
      payment_method: fd.get('payment_method') || 'card',
    };

    if (payload.full_name.length < 2) {
      checkoutError('Укажите имя и фамилию получателя.');
      return;
    }
    if (payload.phone.replace(/\D/g, '').length < 10) {
      checkoutError('Введите корректный номер телефона, например +7 900 123-45-67.');
      return;
    }
    if (payload.address.length < 5) {
      checkoutError('Укажите улицу, дом и квартиру для доставки.');
      return;
    }

    form.dataset.busy = '1';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Оформляем заказ…';
    }
    const errorBox = $('#checkout-error');
    if (errorBox) errorBox.innerHTML = '';

    try {
      const res = await api('/cart/checkout/', { method: 'POST', body: payload });
      store.cart = emptyCart();
      setCartBadge(0);
      renderOrderSuccess(res.order, res.message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      checkoutError(err.message);
      form.dataset.busy = '';
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `Подтвердить заказ ${icon('arrowRight')}`;
      }
    }
  };

  /* ---------------- Orders page ---------------- */

  const orderItemsHtml = (order) => `
    <div class="order-items">
      ${(order.order_items || []).map((item) => `
        <div class="order-item">
          <span class="order-item__media ${categoryBg(item.product_category)}"
                style="${item.product ? `background:var(--surface)` : ''}">
            <img src="${esc(item.product_image || fallbackImg('electronics'))}" alt=""
                 onerror="this.onerror=null;this.src='${fallbackImg('electronics')}'">
          </span>
          <span class="order-item__info">
            <b>${item.product ? `<a href="#/product/${item.product}">${esc(item.product_name)}</a>` : esc(item.product_name)}</b>
            <span>${item.quantity} шт. × ${money(item.unit_price)}</span>
          </span>
          <span class="order-item__price">${money(item.subtotal)}</span>
        </div>`).join('')}
    </div>`;

  const orderCardHtml = (order) => `
    <article class="order-card fade-up">
      <div class="order-card__head">
        <div>
          <div class="order-card__id">Заказ №${order.id}</div>
          <div class="order-card__date">${formatDate(order.created_at)}</div>
        </div>
        <span class="status-pill status-pill--${esc(order.status)}">${esc(order.status_label || statusLabel(order.status))}</span>
      </div>
      <div class="order-card__body">
        ${orderItemsHtml(order)}
        <div class="order-card__meta">
          <div class="order-meta-item">
            <span>Получатель</span>
            <b>${esc(order.full_name || order.user_name || '—')}${order.phone ? `<br>${esc(order.phone)}` : ''}</b>
          </div>
          <div class="order-meta-item">
            <span>Адрес доставки</span>
            <b>${esc([order.postal_code, order.city, order.address].filter(Boolean).join(', ') || '—')}</b>
          </div>
          <div class="order-meta-item">
            <span>Оплата</span>
            <b>${esc(order.payment_method_label || '—')}${order.comment ? `<br><span style="font-weight:500;color:var(--muted)">Комментарий: ${esc(order.comment)}</span>` : ''}</b>
          </div>
        </div>
        <div class="order-card__foot">
          <div class="order-card__total">Итого к оплате: <b>${money(order.total_price)}</b></div>
          ${order.is_cancellable ? `<button type="button" class="btn btn--danger btn--sm" data-cancel-order="${order.id}">${icon('x')} Отменить заказ</button>` : ''}
        </div>
      </div>
    </article>`;

  const cancelOrder = async (id) => {
    const ok = await confirmDialog({
      title: `Отменить заказ №${id}?`,
      message: 'Товары вернутся на склад, а заказ получит статус «Отменён».',
      confirmText: 'Отменить заказ',
      cancelText: 'Оставить',
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await api(`/orders/${id}/cancel/`, { method: 'POST' });
      toast(res.message || 'Заказ отменён.', 'info');
      handleRoute();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const renderOrders = async (route, isCurrent) => {
    if (!store.user) { authRequired('мои заказы'); return; }
    app.innerHTML = loadingHtml('Загружаем заказы…');
    try {
      const data = await api('/orders/?page_size=24');
      if (!isCurrent()) return;
      const orders = data.results || data || [];
      app.innerHTML = `
        <div class="container fade-up">
          <nav class="breadcrumbs"><a href="#/">Главная</a><span class="sep">/</span><span class="current">Мои заказы</span></nav>
          <div class="page-head">
            <h1>Мои заказы</h1>
            <p>${orders.length ? 'Здесь собрана история ваших покупок и их текущий статус.' : 'История покупок появится здесь после первого заказа.'}</p>
          </div>
          ${orders.length ? `
            <div class="orders-list">${orders.map(orderCardHtml).join('')}</div>
          ` : `
            <div class="empty" style="margin-top:24px">
              <div class="empty__icon">${icon('package')}</div>
              <h3>У вас пока нет заказов</h3>
              <p>Самое время выбрать что-то классное в каталоге — доставка у нас бесплатная.</p>
              <a href="#/catalog" class="btn btn--primary btn--lg">Перейти в каталог ${icon('arrowRight')}</a>
            </div>`}
        </div>`;
    } catch (err) {
      if (!isCurrent()) return;
      app.innerHTML = errorHtml(err.message);
    }
  };

  /* ---------------- Profile page ---------------- */

  const profileError = (selector, message) => {
    const box = $(selector);
    if (box) box.innerHTML = `<div class="form-error">${icon('alert')} ${esc(message)}</div>`;
  };

  const submitProfileForm = async () => {
    const form = $('#profile-form');
    if (!form || form.dataset.busy === '1') return;
    const fd = new FormData(form);
    const payload = {
      first_name: String(fd.get('first_name') || '').trim(),
      last_name: String(fd.get('last_name') || '').trim(),
      email: String(fd.get('email') || '').trim(),
      phone: String(fd.get('phone') || '').trim(),
      address: String(fd.get('address') || '').trim(),
    };
    if (!payload.email) {
      profileError('#profile-error', 'Укажите e-mail.');
      return;
    }
    const btn = $('#profile-submit');
    form.dataset.busy = '1';
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Сохраняем…'; }
    try {
      const res = await api('/auth/me/', { method: 'PATCH', body: payload });
      store.user = res;
      updateAuthUI();
      toast('Профиль успешно обновлён.', 'success');
      form.dataset.busy = '';
      if (btn) { btn.disabled = false; btn.innerHTML = 'Сохранить изменения'; }
      handleRoute();
    } catch (err) {
      profileError('#profile-error', err.message);
      form.dataset.busy = '';
      if (btn) { btn.disabled = false; btn.innerHTML = 'Сохранить изменения'; }
    }
  };

  const submitPasswordForm = async () => {
    const form = $('#password-form');
    if (!form || form.dataset.busy === '1') return;
    const fd = new FormData(form);
    const oldPassword = String(fd.get('old_password') || '');
    const newPassword = String(fd.get('new_password') || '');
    const confirmPassword = String(fd.get('confirm_password') || '');
    if (!oldPassword || !newPassword) {
      profileError('#password-error', 'Заполните все поля.');
      return;
    }
    if (newPassword.length < 6) {
      profileError('#password-error', 'Новый пароль должен содержать минимум 6 символов.');
      return;
    }
    if (newPassword !== confirmPassword) {
      profileError('#password-error', 'Новый пароль и подтверждение не совпадают.');
      return;
    }
    const btn = $('#password-submit');
    form.dataset.busy = '1';
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Меняем пароль…'; }
    try {
      await api('/auth/change-password/', {
        method: 'POST',
        body: { old_password: oldPassword, new_password: newPassword },
      });
      toast('Пароль успешно изменён.', 'success');
      form.reset();
      const box = $('#password-error');
      if (box) box.innerHTML = '';
    } catch (err) {
      profileError('#password-error', err.message);
    } finally {
      form.dataset.busy = '';
      if (btn) { btn.disabled = false; btn.innerHTML = 'Изменить пароль'; }
    }
  };

  const renderProfile = async (route, isCurrent) => {
    if (!store.user) { authRequired('личный кабинет'); return; }
    app.innerHTML = loadingHtml('Загружаем профиль…');
    try {
      const [me, ordersData] = await Promise.all([
        api('/auth/me/'),
        api('/orders/?page_size=1').catch(() => ({ count: 0 })),
        loadCart().catch(() => null),
      ]);
      if (!isCurrent()) return;
      store.user = me;
      updateAuthUI();
      const u = store.user;
      const ordersCount = ordersData.count || 0;
      const cartCount = store.cart ? store.cart.total_quantity : 0;
      const roleLabel = ROLE_LABELS[u.role] || (u.is_staff ? 'Администратор' : 'Пользователь');

      app.innerHTML = `
        <div class="container fade-up">
          <nav class="breadcrumbs"><a href="#/">Главная</a><span class="sep">/</span><span class="current">Личный кабинет</span></nav>
          <div class="page-head">
            <h1>Личный кабинет</h1>
            <p>Управляйте контактами, адресом доставки и безопасностью аккаунта.</p>
          </div>

          <div class="profile-layout">
            <aside class="profile-card">
              <div class="profile-card__avatar">${esc(initials(u.display_name || u.username))}</div>
              <h3>${esc(u.display_name || u.username)}</h3>
              <div class="profile-card__email">${esc(u.email)}</div>
              <span class="badge ${u.is_staff ? 'badge--brand' : u.role === 'seller' ? 'badge--amber' : 'badge--green'}">${esc(u.is_staff ? 'Администратор' : roleLabel)}</span>
              <div class="profile-card__stats">
                <div class="profile-stat"><b>${ordersCount}</b><span>${plural(ordersCount, 'заказ', 'заказа', 'заказов')}</span></div>
                <div class="profile-stat"><b>${cartCount}</b><span>${plural(cartCount, 'товар', 'товара', 'товаров')} в корзине</span></div>
              </div>
              <div style="display:flex;flex-direction:column;gap:8px;margin-top:18px">
                <a href="#/orders" class="btn btn--outline btn--block btn--sm">${icon('orders')} Мои заказы</a>
                ${u.is_staff ? `<a href="#/admin" class="btn btn--dark btn--block btn--sm">${icon('grid')} Админ-панель</a>` : ''}
                <button type="button" class="btn btn--ghost btn--block btn--sm" data-action="logout">${icon('logout')} Выйти из аккаунта</button>
              </div>
            </aside>

            <div class="profile-forms">
              <section class="panel">
                <div class="panel__head">
                  <div><h3>Личные данные</h3><p>Эти данные видны только вам и используются для оформления заказов.</p></div>
                </div>
                <div id="profile-error"></div>
                <form id="profile-form" novalidate>
                  <div class="form-grid">
                    <div class="field">
                      <label for="pf-username">Имя пользователя</label>
                      <input class="input" id="pf-username" value="${esc(u.username)}" disabled>
                    </div>
                    <div class="field">
                      <label for="pf-email">E-mail <span>*</span></label>
                      <input class="input" id="pf-email" name="email" type="email" value="${esc(u.email || '')}" required>
                    </div>
                    <div class="field">
                      <label for="pf-first">Имя</label>
                      <input class="input" id="pf-first" name="first_name" value="${esc(u.first_name || '')}" placeholder="Иван" autocomplete="given-name">
                    </div>
                    <div class="field">
                      <label for="pf-last">Фамилия</label>
                      <input class="input" id="pf-last" name="last_name" value="${esc(u.last_name || '')}" placeholder="Петров" autocomplete="family-name">
                    </div>
                    <div class="field">
                      <label for="pf-phone">Телефон</label>
                      <input class="input" id="pf-phone" name="phone" value="${esc(u.phone || '')}" placeholder="+7 900 123-45-67" autocomplete="tel">
                    </div>
                    <div class="field">
                      <label for="pf-address">Адрес доставки по умолчанию</label>
                      <input class="input" id="pf-address" name="address" value="${esc(u.address || '')}" placeholder="Город, улица, дом, квартира" autocomplete="street-address">
                    </div>
                  </div>
                  <div class="form-actions">
                    <button type="submit" class="btn btn--primary" id="profile-submit">Сохранить изменения</button>
                  </div>
                </form>
              </section>

              <section class="panel">
                <div class="panel__head">
                  <div><h3>Безопасность</h3><p>Регулярно меняйте пароль, чтобы защитить аккаунт.</p></div>
                </div>
                <div id="password-error"></div>
                <form id="password-form" novalidate>
                  <div class="form-grid">
                    <div class="field field--full">
                      <label for="pw-old">Текущий пароль <span>*</span></label>
                      <input class="input" id="pw-old" name="old_password" type="password" autocomplete="current-password" required>
                    </div>
                    <div class="field">
                      <label for="pw-new">Новый пароль <span>*</span></label>
                      <input class="input" id="pw-new" name="new_password" type="password" autocomplete="new-password" minlength="6" required>
                      <span class="field__hint">Минимум 6 символов.</span>
                    </div>
                    <div class="field">
                      <label for="pw-confirm">Повторите новый пароль <span>*</span></label>
                      <input class="input" id="pw-confirm" name="confirm_password" type="password" autocomplete="new-password" required>
                    </div>
                  </div>
                  <div class="form-actions">
                    <button type="submit" class="btn btn--outline" id="password-submit">Изменить пароль</button>
                  </div>
                </form>
              </section>
            </div>
          </div>
        </div>`;
    } catch (err) {
      if (!isCurrent()) return;
      app.innerHTML = errorHtml(err.message);
    }
  };

  /* ---------------- Admin dashboard ---------------- */

  const adminState = { products: new Map(), orders: new Map() };

  const adminStatsHtml = (stats) => `
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-card__label">Выручка</div>
        <div class="stat-card__value">${money(stats.revenue)}</div>
        <div class="stat-card__hint">без учёта отменённых заказов</div>
        <div class="stat-card__icon">${icon('trend')}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card__label">Заказы</div>
        <div class="stat-card__value">${stats.orders}</div>
        <div class="stat-card__hint">продано ${stats.sold_items} ${plural(stats.sold_items, 'товар', 'товара', 'товаров')}</div>
        <div class="stat-card__icon">${icon('orders')}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card__label">Товары</div>
        <div class="stat-card__value">${stats.products}</div>
        <div class="stat-card__hint">${stats.out_of_stock ? `нет в наличии: ${stats.out_of_stock}` : 'все товары в наличии'}</div>
        <div class="stat-card__icon">${icon('package')}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card__label">Покупатели</div>
        <div class="stat-card__value">${stats.customers}</div>
        <div class="stat-card__hint">продавцов: ${stats.sellers}</div>
        <div class="stat-card__icon">${icon('users')}</div>
      </div>
    </div>`;

  const adminCategoryOptions = (selected = '') =>
    Object.entries(CATEGORIES).map(([slug, meta]) =>
      `<option value="${slug}" ${selected === slug ? 'selected' : ''}>${esc(meta.label)}</option>`).join('');

  const adminShellHtml = (tab, isStaff) => `
    <div class="container fade-up">
      <nav class="breadcrumbs"><a href="#/">Главная</a><span class="sep">/</span><span class="current">${isStaff ? 'Панель управления' : 'Мои товары'}</span></nav>
      <div class="admin-head">
        <div class="page-head">
          <h1>${isStaff ? 'Панель управления' : 'Мои товары'}</h1>
          <p>${isStaff ? 'Товары, заказы и ключевые показатели SuperCart в одном месте.' : 'Добавляйте товары, меняйте цены и остатки, управляйте видимостью в каталоге.'}</p>
        </div>
        <span class="badge badge--brand">${icon('shield')} ${isStaff ? 'Доступ администратора' : 'Кабинет продавца'}</span>
      </div>
      <div class="tabs">
        <a href="#/admin?tab=products" class="tab-btn ${tab === 'products' ? 'is-active' : ''}">${icon('package')} ${isStaff ? 'Товары' : 'Мои товары'}</a>
        ${isStaff ? `<a href="#/admin?tab=orders" class="tab-btn ${tab === 'orders' ? 'is-active' : ''}">${icon('orders')} Заказы</a>` : ''}
      </div>
      <div id="admin-stats">
        ${isStaff ? `<div class="stats-grid">
          ${Array.from({ length: 4 }).map(() => '<div class="skeleton" style="height:118px;border-radius:22px"></div>').join('')}
        </div>` : ''}
      </div>
      <div id="admin-content">${loadingHtml('Загружаем данные…')}</div>
    </div>`;

  const adminProductsContent = (data, params, page) => {
    const search = params.search || '';
    const category = params.category || '';
    const rows = data.results.map((p) => `
      <tr>
        <td>
          <div class="table-product">
            <span class="table-product__media ${categoryBg(p.category)}">
              <img src="${esc(productImage(p))}" alt="" onerror="this.onerror=null;this.src='${fallbackImg(p.category)}'">
            </span>
            <div>
              <b title="${esc(p.name)}">${esc(p.name)}</b>
              <span>${esc(p.category_label || categoryLabel(p.category))} · #${p.id}</span>
            </div>
          </div>
        </td>
        <td>
          <b>${money(p.price)}</b>
          ${p.old_price ? `<br><span class="price-old">${money(p.old_price)}</span>` : ''}
        </td>
        <td>
          <span class="stock-num ${p.quantity === 0 ? 'stock-num--out' : p.quantity < 5 ? 'stock-num--low' : ''}">${p.quantity} шт.</span>
        </td>
        <td>${esc(p.seller_name || p.seller_username || '—')}</td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${p.is_active ? '<span class="badge badge--green">Активен</span>' : '<span class="badge badge--gray">Скрыт</span>'}
            ${p.is_featured ? '<span class="badge badge--hit">Хит</span>' : ''}
          </div>
        </td>
        <td>
          <div class="table-actions">
            <button type="button" class="icon-btn" data-edit-product="${p.id}" title="Редактировать" aria-label="Редактировать «${esc(p.name)}»">${icon('edit')}</button>
            <button type="button" class="icon-btn icon-btn--danger" data-delete-product="${p.id}" title="Удалить" aria-label="Удалить «${esc(p.name)}»">${icon('trash')}</button>
          </div>
        </td>
      </tr>`).join('');

    return `
      <div class="admin-toolbar">
        <form id="admin-products-form" class="admin-toolbar__filters">
          <input class="input" type="search" name="search" value="${esc(search)}" placeholder="Поиск по названию, описанию…" aria-label="Поиск товаров">
          <select class="input" name="category" aria-label="Фильтр по категории">
            <option value="">Все категории</option>
            ${adminCategoryOptions(category)}
          </select>
        </form>
        <button type="button" class="btn btn--primary" id="admin-add-product">${icon('plus')} Добавить товар</button>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr><th>Товар</th><th>Цена</th><th>Остаток</th><th>Продавец</th><th>Статус</th><th></th></tr>
          </thead>
          <tbody>
            ${rows || '<tr><td colspan="6" class="table-empty">Товары не найдены. Попробуйте изменить запрос или добавьте новый товар.</td></tr>'}
          </tbody>
        </table>
      </div>
      ${renderPagination(data.count, page, 8, { tab: 'products', search, category }, '/admin')}`;
  };

  const renderAdminProducts = async (params, isCurrent) => {
    const page = Math.max(1, parseInt(params.page || '1', 10) || 1);
    const search = params.search || '';
    const category = params.category || '';
    const isStaff = !!(store.user && store.user.is_staff);
    const endpoint = isStaff ? '/products/' : '/products/mine/';
    const data = await api(`${endpoint}${buildQuery({
      include_inactive: 1, page, page_size: 8, search, category,
    })}`);
    if (!isCurrent()) return;
    adminState.products.clear();
    data.results.forEach((p) => adminState.products.set(p.id, p));
    const el = $('#admin-content');
    if (el) el.innerHTML = adminProductsContent(data, params, page);
  };

  const adminOrdersContent = (data, params, page) => {
    const search = params.search || '';
    const status = params.status || '';
    const rows = data.results.map((o) => `
      <tr>
        <td>
          <div class="table-order-id">№${o.id}</div>
          <div style="font-size:11.5px;color:var(--muted);font-weight:600">${formatDate(o.created_at)}</div>
        </td>
        <td>
          <div class="table-customer">
            <b>${esc(o.user_name || o.username)}</b>
            <span>${esc(o.user_email || '')}</span>
          </div>
        </td>
        <td>${o.items_count} ${plural(o.items_count, 'товар', 'товара', 'товаров')}</td>
        <td><b>${money(o.total_price)}</b></td>
        <td>${esc(o.payment_method_label || '—')}</td>
        <td>
          <select class="input status-select" data-order-status="${o.id}" aria-label="Статус заказа №${o.id}">
            ${ORDER_STATUSES.map(([value, label]) => `<option value="${value}" ${o.status === value ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
        </td>
        <td>
          <div class="table-actions">
            <button type="button" class="icon-btn" data-view-order="${o.id}" title="Подробнее" aria-label="Подробнее о заказе №${o.id}">${icon('eye')}</button>
          </div>
        </td>
      </tr>`).join('');

    return `
      <div class="admin-toolbar">
        <form id="admin-orders-form" class="admin-toolbar__filters">
          <input class="input" type="search" name="search" value="${esc(search)}" placeholder="Поиск: номер, имя, e-mail, телефон…" aria-label="Поиск заказов">
          <select class="input" name="status" aria-label="Фильтр по статусу">
            <option value="">Все статусы</option>
            ${ORDER_STATUSES.map(([value, label]) => `<option value="${value}" ${status === value ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
        </form>
        <span class="badge badge--brand">Всего заказов: ${data.count}</span>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr><th>Заказ</th><th>Покупатель</th><th>Товары</th><th>Сумма</th><th>Оплата</th><th>Статус</th><th></th></tr>
          </thead>
          <tbody>
            ${rows || '<tr><td colspan="7" class="table-empty">Заказы не найдены. Когда покупатели оформят заказы, они появятся здесь.</td></tr>'}
          </tbody>
        </table>
      </div>
      ${renderPagination(data.count, page, 8, { tab: 'orders', search, status }, '/admin')}`;
  };

  const renderAdminOrders = async (params, isCurrent) => {
    const page = Math.max(1, parseInt(params.page || '1', 10) || 1);
    const search = params.search || '';
    const status = params.status || '';
    const data = await api(`/orders/${buildQuery({ page, page_size: 8, search, status })}`);
    if (!isCurrent()) return;
    adminState.orders.clear();
    data.results.forEach((o) => adminState.orders.set(o.id, o));
    const el = $('#admin-content');
    if (el) el.innerHTML = adminOrdersContent(data, params, page);
  };

  const renderAdmin = async (route, isCurrent) => {
    if (!store.user) { authRequired('панель управления товарами'); return; }
    const isStaff = !!store.user.is_staff;
    if (!isStaff && !store.user.can_manage_products) {
      app.innerHTML = `<div class="container fade-up"><div class="empty" style="margin-top:32px">
        <div class="empty__icon" style="background:var(--coral-soft);color:#d92d2d">${icon('lock')}</div>
        <h3>Доступ только для продавцов и администраторов</h3>
        <p>У вашего аккаунта нет прав на управление товарами. Войдите как продавец или администратор либо вернитесь на главную.</p>
        <a href="#/" class="btn btn--primary">На главную</a>
      </div></div>`;
      return;
    }
    const params = { ...route.params };
    const tab = isStaff && params.tab === 'orders' ? 'orders' : 'products';
    app.innerHTML = adminShellHtml(tab, isStaff);
    try {
      if (isStaff) {
        const stats = await api('/products/stats/');
        if (!isCurrent()) return;
        const statsEl = $('#admin-stats');
        if (statsEl) statsEl.innerHTML = adminStatsHtml(stats);
      }
      if (tab === 'products') await renderAdminProducts(params, isCurrent);
      else await renderAdminOrders(params, isCurrent);
    } catch (err) {
      if (!isCurrent()) return;
      const el = $('#admin-content');
      if (el) el.innerHTML = inlineError(err.message);
    }
  };

  const updateOrderStatus = async (orderId, newStatus, selectEl) => {
    const order = adminState.orders.get(orderId);
    if (order && order.status === newStatus) return;
    if (selectEl) selectEl.disabled = true;
    try {
      const updated = await api(`/orders/${orderId}/status/`, { method: 'PATCH', body: { status: newStatus } });
      toast(`Заказ №${orderId}: ${updated.status_label || statusLabel(newStatus)}`, 'success');
      handleRoute();
    } catch (err) {
      toast(err.message, 'error');
      if (selectEl) {
        selectEl.disabled = false;
        if (order) selectEl.value = order.status;
      }
    }
  };

  const viewOrderModal = (orderId) => {
    const o = adminState.orders.get(orderId);
    if (!o) return;
    const itemsHtml = (o.order_items || []).map((item) => `
      <div class="order-item">
        <span class="order-item__media"><img src="${esc(item.product_image || `${STATIC}products/bag.svg`)}" alt=""
          onerror="this.onerror=null;this.src='${STATIC}products/bag.svg'"></span>
        <span class="order-item__info">
          <b>${esc(item.product_name)}</b>
          <span>${item.quantity} шт. × ${money(item.unit_price)}</span>
        </span>
        <span class="order-item__price">${money(item.subtotal)}</span>
      </div>`).join('');
    openModal(`
      <div class="modal__head">
        <div>
          <h3>Заказ №${o.id}</h3>
          <p style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px">
            <span>${formatDate(o.created_at)}</span>
            <span class="status-pill status-pill--${esc(o.status)}">${esc(o.status_label || statusLabel(o.status))}</span>
          </p>
        </div>
        <button type="button" class="modal__close" data-close-modal aria-label="Закрыть">${icon('x')}</button>
      </div>
      <div class="order-detail-grid">
        <div class="order-detail-box"><span>Покупатель</span><b>${esc(o.user_name || o.username)}<br>@${esc(o.username)}<br>${esc(o.user_email || '')}</b></div>
        <div class="order-detail-box"><span>Получатель</span><b>${esc(o.full_name || '—')}<br>${esc(o.phone || '')}</b></div>
        <div class="order-detail-box"><span>Адрес доставки</span><b>${esc([o.postal_code, o.city, o.address].filter(Boolean).join(', ') || '—')}</b></div>
        <div class="order-detail-box"><span>Оплата</span><b>${esc(o.payment_method_label || '—')}</b></div>
        ${o.comment ? `<div class="order-detail-box" style="grid-column:1/-1"><span>Комментарий</span><b>${esc(o.comment)}</b></div>` : ''}
      </div>
      <div class="order-items">${itemsHtml}</div>
      <div class="summary__total" style="margin-top:16px"><span>Итого</span><b>${money(o.total_price)}</b></div>
      <div class="modal__actions">
        <button type="button" class="btn btn--outline" data-close-modal>Закрыть</button>
      </div>
    `, 'modal--wide');
  };

  const showProductFormError = (message) => {
    const box = $('#product-form-error');
    if (!box) { toast(message, 'error'); return; }
    box.innerHTML = `<div class="form-error">${icon('alert')} ${esc(message)}</div>`;
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const openProductModal = async (product = null) => {
    const isEdit = !!product;
    const isStaff = !!(store.user && store.user.is_staff);
    let sellers = [];
    if (isStaff) {
      try {
        sellers = await api('/auth/sellers/');
      } catch (err) {
        sellers = [];
      }
    }
    if (!sellers.length && store.user) {
      sellers = [{ id: store.user.id, username: store.user.username, display_name: store.user.display_name }];
    }
    const p = product || {
      name: '', category: 'electronics', price: '', old_price: '', quantity: 0,
      description: '', image_url: '', is_featured: false, is_active: true,
    };
    const currentSeller = product ? product.seller : store.user.id;
    const preview = product ? productImage(product) : `${STATIC}products/bag.svg`;
    const sellerOptions = sellers.map((s) =>
      `<option value="${s.id}" ${Number(currentSeller) === s.id ? 'selected' : ''}>${esc(s.display_name)} (${esc(s.username)})</option>`).join('');

    openModal(`
      <div class="modal__head">
        <div>
          <h3>${isEdit ? 'Редактировать товар' : 'Новый товар'}</h3>
          <p>${isEdit ? 'Измените нужные поля и сохраните изменения.' : 'Заполните карточку — товар сразу появится в каталоге.'}</p>
        </div>
        <button type="button" class="modal__close" data-close-modal aria-label="Закрыть">${icon('x')}</button>
      </div>
      <div id="product-form-error"></div>
      <form id="product-form" novalidate>
        <div class="product-form-grid">
          <div class="field">
            <label for="pfp-name">Название <span>*</span></label>
            <input class="input" id="pfp-name" name="name" value="${esc(p.name)}" placeholder="Например, Беспроводные наушники" required>
          </div>
          <div class="field">
            <label for="pfp-category">Категория</label>
            <select class="input" id="pfp-category" name="category">${adminCategoryOptions(p.category)}</select>
          </div>
          <div class="field">
            <label for="pfp-price">Цена, ₽ <span>*</span></label>
            <input class="input" id="pfp-price" name="price" type="number" min="1" step="0.01" value="${p.price !== '' && p.price !== undefined && p.price !== null ? p.price : ''}" placeholder="4990" required>
          </div>
          <div class="field">
            <label for="pfp-old-price">Старая цена, ₽</label>
            <input class="input" id="pfp-old-price" name="old_price" type="number" min="0" step="0.01" value="${p.old_price || ''}" placeholder="Для бейджа скидки">
            <span class="field__hint">Необязательно. Должна быть выше текущей цены.</span>
          </div>
          <div class="field">
            <label for="pfp-quantity">Остаток, шт. <span>*</span></label>
            <input class="input" id="pfp-quantity" name="quantity" type="number" min="0" step="1" value="${p.quantity ?? 0}" required>
          </div>
          <div class="field">
            <label for="pfp-seller">Продавец</label>
            <select class="input" id="pfp-seller" name="seller_id" ${isStaff ? '' : 'disabled'}>${sellerOptions}</select>
          </div>
          <div class="field field--full">
            <label for="pfp-description">Описание</label>
            <textarea class="input" id="pfp-description" name="description" placeholder="Расскажите покупателям о товаре…">${esc(p.description || '')}</textarea>
          </div>
          <div class="field field--full">
            <label>Изображение товара</label>
            <div class="image-preview">
              <div class="image-preview__box"><img id="pfp-preview-img" src="${esc(preview)}" alt=""></div>
              <div class="image-preview__info">
                <b>Загрузите файл или вставьте ссылку</b>
                <span>PNG, JPG, WEBP или SVG. Если оставить пустым, останется текущая картинка.</span>
              </div>
            </div>
          </div>
          <div class="field">
            <label for="pfp-image-url">Ссылка на изображение</label>
            <input class="input" id="pfp-image-url" name="image_url" value="${esc(p.image_url || '')}" placeholder="https://…">
          </div>
          <div class="field">
            <label for="pfp-image-file">Файл изображения</label>
            <input class="file-input" id="pfp-image-file" name="image" type="file" accept="image/*">
          </div>
          <div class="field field--full checkbox-row">
            <label class="field-check"><input type="checkbox" name="is_featured" ${p.is_featured ? 'checked' : ''}><span>Хит продаж — показывать в подборке «Хиты недели»</span></label>
            <label class="field-check"><input type="checkbox" name="is_active" ${p.is_active !== false ? 'checked' : ''}><span>Показывать в каталоге</span></label>
          </div>
        </div>
        <div class="modal__actions">
          <button type="button" class="btn btn--outline" data-close-modal>Отмена</button>
          <button type="submit" class="btn btn--primary" id="product-submit">${isEdit ? 'Сохранить изменения' : 'Создать товар'}</button>
        </div>
      </form>
    `, 'modal--wide');

    const urlInput = $('#pfp-image-url');
    const fileInput = $('#pfp-image-file');
    const previewImg = $('#pfp-preview-img');
    const categorySelect = $('#pfp-category');
    urlInput.addEventListener('input', () => {
      const value = urlInput.value.trim();
      if (value) previewImg.src = value;
      else previewImg.src = isEdit ? (p.image_display || fallbackImg(categorySelect.value)) : fallbackImg(categorySelect.value);
    });
    categorySelect.addEventListener('change', () => {
      if (!urlInput.value.trim() && !(fileInput.files && fileInput.files[0])) {
        previewImg.src = isEdit && p.image_display ? p.image_display : fallbackImg(categorySelect.value);
      }
    });
    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (file) previewImg.src = URL.createObjectURL(file);
    });

    const form = $('#product-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (form.dataset.busy === '1') return;
      const errorBox = $('#product-form-error');
      errorBox.innerHTML = '';

      const name = String(form.name.value || '').trim();
      const priceRaw = String(form.price.value || '').trim();
      const oldPriceRaw = String(form.old_price.value || '').trim();
      const quantityRaw = String(form.quantity.value || '').trim();
      if (name.length < 2) { showProductFormError('Укажите название товара (минимум 2 символа).'); return; }
      if (!priceRaw || Number(priceRaw) <= 0) { showProductFormError('Укажите цену больше нуля.'); return; }
      if (quantityRaw === '' || !Number.isInteger(Number(quantityRaw)) || Number(quantityRaw) < 0) {
        showProductFormError('Остаток должен быть целым неотрицательным числом.'); return;
      }
      if (oldPriceRaw && Number(oldPriceRaw) <= Number(priceRaw)) {
        showProductFormError('Старая цена должна быть выше текущей цены.'); return;
      }
      const file = fileInput.files && fileInput.files[0];
      if (file && file.size > 5 * 1024 * 1024) {
        showProductFormError('Файл слишком большой. Максимальный размер изображения — 5 МБ.'); return;
      }

      const payload = new FormData();
      payload.append('name', name);
      payload.append('category', form.category.value || 'electronics');
      payload.append('price', priceRaw);
      payload.append('old_price', oldPriceRaw);
      payload.append('quantity', quantityRaw);
      payload.append('description', String(form.description.value || '').trim());
      payload.append('image_url', String(form.image_url.value || '').trim());
      payload.append('is_featured', form.is_featured.checked ? 'true' : 'false');
      payload.append('is_active', form.is_active.checked ? 'true' : 'false');
      if (isStaff && form.seller_id && form.seller_id.value) payload.append('seller_id', form.seller_id.value);
      if (file && file.size > 0) payload.append('image', file);

      const btn = $('#product-submit');
      form.dataset.busy = '1';
      if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Сохраняем…'; }
      try {
        if (isEdit) {
          await api(`/products/${product.id}/manage/`, { method: 'PATCH', body: payload });
        } else {
          await api('/products/create/', { method: 'POST', body: payload });
        }
        closeModal();
        toast(isEdit ? 'Товар успешно обновлён.' : 'Товар успешно создан.', 'success');
        handleRoute();
      } catch (err) {
        showProductFormError(err.message);
        form.dataset.busy = '';
        if (btn) { btn.disabled = false; btn.innerHTML = isEdit ? 'Сохранить изменения' : 'Создать товар'; }
      }
    });
  };

  const deleteProduct = async (id) => {
    const p = adminState.products.get(id);
    const ok = await confirmDialog({
      title: 'Удалить товар?',
      message: `«${p ? p.name : 'Товар'}» исчезнет из каталога и корзин покупателей. История заказов сохранится.`,
      confirmText: 'Удалить',
      danger: true,
    });
    if (!ok) return;
    try {
      await api(`/products/${id}/manage/`, { method: 'DELETE' });
      toast('Товар удалён.', 'info');
      const route = parseRoute();
      const page = parseInt(route.params.page || '1', 10) || 1;
      if (adminState.products.size <= 1 && page > 1 && route.path === '/admin') {
        const next = { ...route.params, page: page - 1 > 1 ? page - 1 : '' };
        goParams('/admin', next);
      } else {
        handleRoute();
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  /* ---------------- Router & navigation chrome ---------------- */

  const NAV_ROUTES = ['/catalog', '/cart', '/orders', '/profile'];

  const updateNavState = (route) => {
    const { path, params } = route;
    let navKey = '';
    if (path === '/catalog') {
      if (params.on_sale) navKey = 'sale';
      else if (params.ordering === 'popular' && !params.category && !params.search) navKey = 'popular';
      else navKey = 'catalog';
    } else if (path === '/orders') {
      navKey = 'orders';
    }
    $$('[data-nav]').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.nav === navKey);
    });
    let mnavKey = '';
    if (path === '/') mnavKey = 'home';
    else if (path === '/catalog') mnavKey = 'catalog';
    else if (path === '/cart' || path === '/checkout') mnavKey = 'cart';
    else if (path === '/orders') mnavKey = 'orders';
    else if (path === '/profile') mnavKey = 'profile';
    $$('[data-mnav]').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.mnav === mnavKey);
    });
    const catalogNav = $('[data-nav="catalog"]');
    if (catalogNav) catalogNav.classList.toggle('is-active', navKey === 'catalog' || path.startsWith('/product'));
    const ordersNav = $('[data-nav="orders"]');
    if (ordersNav) ordersNav.classList.toggle('is-active', path === '/orders');
  };

  const notFoundHtml = () => `
    <div class="container fade-up">
      <div class="empty" style="margin-top:32px">
        <div class="empty__icon">${icon('search')}</div>
        <h3>Страница не найдена</h3>
        <p>Кажется, такая страница потерялась по дороге. Вернитесь на главную или откройте каталог.</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <a href="#/" class="btn btn--primary">На главную ${icon('arrowRight')}</a>
          <a href="#/catalog" class="btn btn--outline">В каталог</a>
        </div>
      </div>
    </div>`;

  let routeSeq = 0;

  const handleRoute = async () => {
    const seq = ++routeSeq;
    const isCurrent = () => seq === routeSeq;
    const route = parseRoute();
    closeUserMenu();
    closeMobileFilters();

    if (route.path === '/register-seller') {
      if (store.user) {
        go('/profile');
        return;
      }
      openAuthModal('register', { role: 'seller' });
      go('/');
      return;
    }

    updateNavState(route);
    const { path } = route;

    if (path === '/' || path === '') {
      updateActiveSearch('');
      window.scrollTo({ top: 0 });
      await renderHome(route, isCurrent);
    } else if (path === '/catalog') {
      window.scrollTo({ top: 0 });
      await renderCatalog(route, isCurrent);
    } else if (path.startsWith('/product/')) {
      window.scrollTo({ top: 0 });
      await renderProductDetail(route, isCurrent);
    } else if (path === '/cart') {
      updateActiveSearch('');
      window.scrollTo({ top: 0 });
      await renderCart(route, isCurrent);
    } else if (path === '/checkout') {
      updateActiveSearch('');
      window.scrollTo({ top: 0 });
      await renderCheckout(route, isCurrent);
    } else if (path === '/orders') {
      updateActiveSearch('');
      window.scrollTo({ top: 0 });
      await renderOrders(route, isCurrent);
    } else if (path === '/profile') {
      updateActiveSearch('');
      window.scrollTo({ top: 0 });
      await renderProfile(route, isCurrent);
    } else if (path === '/admin') {
      updateActiveSearch('');
      window.scrollTo({ top: 0 });
      await renderAdmin(route, isCurrent);
    } else {
      updateActiveSearch('');
      updateNavState({ path: '', params: {} });
      app.innerHTML = notFoundHtml();
    }
  };

  const updateActiveSearch = (value) => {
    const input = $('#header-search-input');
    if (input && document.activeElement !== input) input.value = value;
  };

  const closeMobileFilters = () => {
    const panel = $('#filters-panel');
    if (panel) panel.classList.remove('is-open');
  };

  /* ---------------- Delegated event handlers ---------------- */

  const onDocumentClick = async (e) => {
    const target = e.target;

    // Modal overlay / close buttons
    if (target.matches('[data-modal-overlay]')) {
      closeModal();
      return;
    }
    const closeBtn = target.closest('[data-close-modal]');
    if (closeBtn) {
      closeModal();
      return;
    }

    // Auth openers
    const registerBtn = target.closest('[data-open-register]');
    if (registerBtn) {
      e.preventDefault();
      if (store.user) { go('/profile'); return; }
      openAuthModal('register', { role: registerBtn.dataset.openRegister || 'buyer' });
      return;
    }
    const authBtn = target.closest('[data-open-auth]');
    if (authBtn) {
      e.preventDefault();
      openAuthModal('login');
      return;
    }

    // Auth modal tabs, switchers and demo accounts
    const authTab = target.closest('[data-auth-tab]');
    if (authTab) {
      store.auth.mode = authTab.dataset.authTab;
      renderAuthBody();
      return;
    }
    const authSwitch = target.closest('[data-auth-switch]');
    if (authSwitch) {
      store.auth.mode = authSwitch.dataset.authSwitch;
      renderAuthBody();
      return;
    }
    const demoAcc = target.closest('[data-demo-user]');
    if (demoAcc) {
      store.auth.mode = 'login';
      renderAuthBody();
      const form = $('#auth-form');
      if (form) {
        form.username.value = demoAcc.dataset.demoUser;
        form.password.value = demoAcc.dataset.demoPass;
        await submitAuthForm();
      }
      return;
    }

    // User menu
    const chip = target.closest('#user-chip');
    if (chip) {
      const menu = $('#user-menu');
      if (menu) {
        const isOpen = menu.classList.toggle('is-open');
        chip.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      }
      return;
    }
    if (!target.closest('#user-menu') && !target.closest('#user-chip')) closeUserMenu();

    const logoutBtn = target.closest('[data-action="logout"]');
    if (logoutBtn) {
      e.preventDefault();
      doLogout();
      return;
    }

    // Add to cart buttons
    const addBtn = target.closest('[data-add-to-cart]');
    if (addBtn) {
      e.preventDefault();
      if (addBtn.disabled) return;
      const id = Number(addBtn.dataset.addToCart);
      if (!id) return;
      addBtn.disabled = true;
      await addToCart(id, 1);
      if (document.body.contains(addBtn)) addBtn.disabled = false;
      return;
    }

    // Cart controls
    const incBtn = target.closest('[data-cart-inc]');
    if (incBtn) {
      const item = (store.cart && store.cart.items || []).find((i) => i.id === Number(incBtn.dataset.cartInc));
      if (item) updateCartItem(item.id, item.quantity + 1);
      return;
    }
    const decBtn = target.closest('[data-cart-dec]');
    if (decBtn) {
      const item = (store.cart && store.cart.items || []).find((i) => i.id === Number(decBtn.dataset.cartDec));
      if (item && item.quantity > 1) updateCartItem(item.id, item.quantity - 1);
      return;
    }
    const removeBtn = target.closest('[data-cart-remove]');
    if (removeBtn) {
      removeCartItem(Number(removeBtn.dataset.cartRemove));
      return;
    }
    const clearBtn = target.closest('[data-cart-clear]');
    if (clearBtn) {
      clearCart();
      return;
    }

    // Orders
    const cancelBtn = target.closest('[data-cancel-order]');
    if (cancelBtn) {
      cancelOrder(Number(cancelBtn.dataset.cancelOrder));
      return;
    }

    // Catalog filters
    const removeFilterBtn = target.closest('[data-remove-filter]');
    if (removeFilterBtn) {
      updateCatalogParams({ [removeFilterBtn.dataset.removeFilter]: '' });
      return;
    }
    const clearFiltersBtn = target.closest('[data-clear-filters]');
    if (clearFiltersBtn) {
      const route = parseRoute();
      if (route.path === '/catalog') {
        updateCatalogParams({
          category: '', on_sale: '', in_stock: '', min_price: '', max_price: '', search: '',
        });
      }
      return;
    }
    const filtersToggle = target.closest('#filters-toggle');
    if (filtersToggle) {
      const panel = $('#filters-panel');
      if (panel) panel.classList.toggle('is-open');
      return;
    }

    // Admin actions
    const addProductBtn = target.closest('#admin-add-product');
    if (addProductBtn) {
      openProductModal();
      return;
    }
    const editProductBtn = target.closest('[data-edit-product]');
    if (editProductBtn) {
      const product = adminState.products.get(Number(editProductBtn.dataset.editProduct));
      if (product) openProductModal(product);
      return;
    }
    const deleteProductBtn = target.closest('[data-delete-product]');
    if (deleteProductBtn) {
      await deleteProduct(Number(deleteProductBtn.dataset.deleteProduct));
      return;
    }
    const viewOrderBtn = target.closest('[data-view-order]');
    if (viewOrderBtn) {
      viewOrderModal(Number(viewOrderBtn.dataset.viewOrder));
      return;
    }
  };

  const onDocumentChange = (e) => {
    const target = e.target;

    if (target.matches('[data-filter-category]')) {
      updateCatalogParams({ category: target.value || '' });
      return;
    }
    if (target.matches('[data-filter-check]')) {
      updateCatalogParams({ [target.dataset.filterCheck]: target.checked ? '1' : '' });
      return;
    }
    if (target.matches('[data-order-status]')) {
      updateOrderStatus(Number(target.dataset.orderStatus), target.value, target);
      return;
    }
    if (target.closest('#admin-products-form') && target.name === 'category') {
      const form = target.closest('#admin-products-form');
      goParams('/admin', {
        tab: 'products',
        search: form.search.value.trim(),
        category: form.category.value,
      });
      return;
    }
    if (target.closest('#admin-orders-form') && target.name === 'status') {
      const form = target.closest('#admin-orders-form');
      goParams('/admin', {
        tab: 'orders',
        search: form.search.value.trim(),
        status: form.status.value,
      });
      return;
    }
    if (target.matches('#catalog-sort')) {
      // handled in renderCatalog, kept here as a fallback
      updateCatalogParams({ ordering: target.value === 'new' ? '' : target.value });
    }
  };

  const onDocumentSubmit = (e) => {
    const form = e.target;

    if (form.id === 'header-search') {
      e.preventDefault();
      const input = $('#header-search-input');
      const value = String(input ? input.value : (form.search ? form.search.value : '')).trim();
      goParams('/catalog', { search: value });
      if (input) input.blur();
      return;
    }
    if (form.id === 'price-form') {
      e.preventDefault();
      const min = String(form.min_price.value || '').trim();
      const max = String(form.max_price.value || '').trim();
      if (min && Number(min) < 0) { toast('Минимальная цена не может быть отрицательной.', 'error'); return; }
      if (max && Number(max) < 0) { toast('Максимальная цена не может быть отрицательной.', 'error'); return; }
      if (min && max && Number(min) > Number(max)) {
        toast('Минимальная цена не может быть больше максимальной.', 'error');
        return;
      }
      updateCatalogParams({ min_price: min, max_price: max });
      return;
    }
    if (form.id === 'checkout-form') {
      e.preventDefault();
      submitCheckout();
      return;
    }
    if (form.id === 'profile-form') {
      e.preventDefault();
      submitProfileForm();
      return;
    }
    if (form.id === 'password-form') {
      e.preventDefault();
      submitPasswordForm();
      return;
    }
    if (form.id === 'admin-products-form') {
      e.preventDefault();
      goParams('/admin', {
        tab: 'products',
        search: form.search.value.trim(),
        category: form.category.value,
      });
      return;
    }
    if (form.id === 'admin-orders-form') {
      e.preventDefault();
      goParams('/admin', {
        tab: 'orders',
        search: form.search.value.trim(),
        status: form.status.value,
      });
      return;
    }
  };

  const onDocumentKeydown = (e) => {
    if (e.key !== 'Escape') return;
    if (modalRoot.querySelector('.modal-overlay')) {
      closeModal();
      return;
    }
    closeUserMenu();
    closeMobileFilters();
  };

  const onScroll = () => {
    const header = $('#site-header');
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
  };

  /* ---------------- Session & bootstrap ---------------- */

  const restoreSession = async () => {
    if (!store.access) {
      if (store.refresh) {
        const ok = await refreshAccess();
        if (!ok) { logoutLocal(); return; }
      } else {
        return;
      }
    }
    try {
      store.user = await api('/auth/me/');
    } catch (err) {
      logoutLocal();
      return;
    }
    try {
      await loadCart();
    } catch (err) {
      store.cart = null;
    }
  };

  const init = async () => {
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('change', onDocumentChange);
    document.addEventListener('submit', onDocumentSubmit);
    document.addEventListener('keydown', onDocumentKeydown);
    window.addEventListener('scroll', onScroll, { passive: true });

    updateAuthUI();
    setCartBadge(0);
    onScroll();

    await Promise.all([loadCategories(), restoreSession()]);
    updateAuthUI();
    if (store.cart) setCartBadge(store.cart.total_quantity);

    if (!location.hash || location.hash === '#') {
      history.replaceState(null, '', `${location.pathname}${location.search}#/`);
    }
    window.addEventListener('hashchange', handleRoute);
    await handleRoute();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
