/**
 * shop-shared.js — shared helpers for the Lil Sculpr shop
 * (cart, checkout, account, order tracking)
 *
 * The Razorpay webhook is the single source of truth for payment status.
 * These pages never mark an order paid — they only poll until the backend
 * confirms it.
 */
(function (window, document) {
  'use strict';

  // API base comes from assets/js/config.js (falls back to production).
  var API_BASE = (window.LS_CONFIG && window.LS_CONFIG.API_BASE) ||
                 'https://backend.lilsculpr.com/api';
  var SHOP_API = API_BASE + '/shop';

  var TOKEN_KEY = 'lilsculpr_token';
  var CUSTOMER_KEY = 'lilsculpr_customer';
  var CART_COUNT_KEY = 'lilsculpr_cart_count';

  // ─── Session ──────────────────────────────────────────
  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
  }
  function getCustomer() {
    try { return JSON.parse(localStorage.getItem(CUSTOMER_KEY) || 'null'); } catch (e) { return null; }
  }
  function setSession(token, customer) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      if (customer) localStorage.setItem(CUSTOMER_KEY, JSON.stringify(customer));
    } catch (e) { /* storage unavailable */ }
  }
  function clearSession() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(CUSTOMER_KEY);
      localStorage.removeItem(CART_COUNT_KEY);
    } catch (e) { /* ignore */ }
    updateCartBadge(0);
  }
  function isLoggedIn() { return !!getToken(); }

  // ─── API wrapper ──────────────────────────────────────
  function api(path, options) {
    options = options || {};
    var headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    var token = getToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;

    var fetchOpts = Object.assign({}, options, { headers: headers });

    return fetch(SHOP_API + path, fetchOpts).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        if (res.status === 401) {
          clearSession();
        }
        if (!res.ok) {
          var msg = (data && (data.error || data.message)) || ('Request failed (' + res.status + ')');
          var err = new Error(msg);
          err.status = res.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  // ─── Formatting ───────────────────────────────────────
  function formatINR(n) {
    return '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }
  function productImageUrl(imageUrl) {
    if (!imageUrl) return 'assets/img/gallery/gallery-1.jpg';
    return imageUrl.indexOf('http') === 0 ? imageUrl : API_BASE.replace(/\/api$/, '') + imageUrl;
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ─── Cart badge ───────────────────────────────────────
  function updateCartBadge(count) {
    var n = Number(count) || 0;
    try { localStorage.setItem(CART_COUNT_KEY, String(n)); } catch (e) { /* ignore */ }
    document.querySelectorAll('[data-cart-count]').forEach(function (el) {
      el.textContent = String(n);
      el.style.display = n > 0 ? '' : 'none';
    });
  }

  function cachedCartCount() {
    try { return Number(localStorage.getItem(CART_COUNT_KEY)) || 0; } catch (e) { return 0; }
  }

  function refreshCartBadge() {
    updateCartBadge(cachedCartCount());
    if (!isLoggedIn()) return;
    return api('/cart').then(function (d) {
      updateCartBadge((d.items || []).length);
    }).catch(function () { /* ignore */ });
  }

  // ─── Auth guard ───────────────────────────────────────
  function currentPage() {
    var parts = (window.location.pathname || '').split('/');
    return parts[parts.length - 1] || 'index.html';
  }

  function loginUrl(redirectTo) {
    return 'account.html?redirect=' + encodeURIComponent(redirectTo || currentPage());
  }

  function requireLogin(redirectTo) {
    if (isLoggedIn()) return true;
    window.location.href = loginUrl(redirectTo);
    return false;
  }

  // ─── Toast ────────────────────────────────────────────
  function toast(message, type) {
    var wrap = document.getElementById('shopToastWrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'shopToastWrap';
      wrap.className = 'shop-toast-wrap';
      document.body.appendChild(wrap);
    }
    var el = document.createElement('div');
    el.className = 'shop-toast ' + (type || 'info');
    el.textContent = message;
    wrap.appendChild(el);
    // force reflow then show
    void el.offsetWidth;
    el.classList.add('show');
    setTimeout(function () {
      el.classList.remove('show');
      setTimeout(function () { el.remove(); }, 320);
    }, 4200);
  }

  // ─── Poll order status until the webhook confirms ─────
  function pollOrderStatus(orderId, opts) {
    opts = opts || {};
    var timeoutMs = opts.timeoutMs || 90000;
    var intervalMs = opts.intervalMs || 2000;
    var start = Date.now();

    return new Promise(function (resolve, reject) {
      function tick() {
        if (Date.now() - start >= timeoutMs) {
          resolve({ status: 'timeout' });
          return;
        }
        api('/orders/' + encodeURIComponent(orderId) + '/status')
          .then(function (d) {
            var o = d && d.order;
            if (!o) { setTimeout(tick, intervalMs); return; }
            if (o.paymentStatus === 'paid') { resolve({ status: 'paid', order: o }); return; }
            if (o.paymentStatus === 'failed') { resolve({ status: 'failed', order: o }); return; }
            if (o.paymentStatus === 'refunded') { resolve({ status: 'refunded', order: o }); return; }
            setTimeout(tick, intervalMs);
          })
          .catch(function (err) {
            // A 401 mid-poll means the session expired — stop and report.
            if (err && err.status === 401) { reject(err); return; }
            setTimeout(tick, intervalMs);
          });
      }
      setTimeout(tick, intervalMs);
    });
  }

  window.Shop = {
    API_BASE: API_BASE,
    SHOP_API: SHOP_API,
    getToken: getToken,
    getCustomer: getCustomer,
    setSession: setSession,
    clearSession: clearSession,
    isLoggedIn: isLoggedIn,
    api: api,
    formatINR: formatINR,
    productImageUrl: productImageUrl,
    escapeHtml: escapeHtml,
    updateCartBadge: updateCartBadge,
    refreshCartBadge: refreshCartBadge,
    requireLogin: requireLogin,
    loginUrl: loginUrl,
    currentPage: currentPage,
    toast: toast,
    pollOrderStatus: pollOrderStatus,
  };

  // Keep the header badge in sync on every page that loads this script.
  document.addEventListener('DOMContentLoaded', function () {
    updateCartBadge(cachedCartCount());
    refreshCartBadge();
  });
})(window, document);
