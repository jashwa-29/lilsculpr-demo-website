/**
 * WorkshopCard - Dynamic Slide-In Panel
 * ======================================
 * Reusable component that fetches active workshops from the backend
 * and renders them as beautiful cards in a slide-in side panel.
 *
 * USAGE (add to any page):
 *
 *   <link rel="stylesheet" href="assets/css/workshop-card.css" />
 *   <script src="assets/js/workshop-card.js" defer></script>
 *
 * OPTIONAL CONFIGURATION via window object before the script loads:
 *
 *   <script>
 *     window.workshopCardConfig = {
 *       apiBase:      'https://backend.lilsculpr.com',   // default
 *       title:        'Upcoming Workshops',              // panel heading
 *       subtitle:     'Register before spots fill up!', // panel subheading
 *       tabLabel:     'Workshops',                       // tab text (shown on hover)
 *       tabIcon:      '??',                              // tab emoji icon
 *       footerLink:   '/work-shops.html',                // "see all" link
 *       footerText:   'See all workshops ?',
 *       autoOpen:     false,                             // auto-open on load
 *       autoOpenDelay: 3000,                             // ms delay for auto-open
 *       filterStatus: 'active',                          // 'active' | 'all'
 *     };
 *   </script>
 */

(function () {
  'use strict';

  /* =====================================================
     1. CONFIG
     ===================================================== */
  const cfg = Object.assign({
    // apiBase:    'https://backend.lilsculpr.com',   // 🌐 Live
    apiBase:       (window.LS_CONFIG && window.LS_CONFIG.BACKEND_BASE) || 'https://backend.lilsculpr.com',
    title:         '<span>Upcoming</span> Workshops 🎨',
    subtitle:      'Limited spots — register before they fill up!',
    tabLabel:      'Workshops',
    tabIcon:       '🎨',
    footerLink:    '/work-shops.html',
    footerText:    'View all workshops →',
    autoOpen:      true,
    openDelay:     1500,
    filterStatus:  'active',
  }, window.workshopCardConfig || {});

  const WORKSHOPS_API = cfg.apiBase.replace(/\/$/, '') + '/api/workshops/active';
  const SLOTS_API     = cfg.apiBase.replace(/\/$/, '') + '/api/special-course/check-slots';
  const BODY_CLASS    = 'wc-panel-open';

  /* =====================================================
     2. STATE
     ===================================================== */
  let isOpen     = false;
  let workshops  = [];
  let loaded     = false;
  let built      = false;

  /* =====================================================
     3. INJECT DOM
     ===================================================== */
  function buildDOM() {
    // overlay
    const overlay = document.createElement('div');
    overlay.className = 'wc-overlay';
    overlay.id = 'wc-overlay';
    overlay.setAttribute('role', 'presentation');
    overlay.addEventListener('click', closePanel);

    // panel
    const panel = document.createElement('aside');
    panel.className = 'wc-panel';
    panel.id = 'wc-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Workshops panel');
    panel.innerHTML = `
      <div class="wc-panel-header">
        <button class="wc-close-btn" id="wc-close-btn" aria-label="Close workshops panel">&#10005;</button>
        <div class="wc-header-eyebrow"><span class="wc-header-eyebrow-dot"></span> Lil Sculpr Academy</div>
        <h2 class="wc-header-title">${cfg.title}</h2>
        <p class="wc-header-subtitle">${cfg.subtitle}</p>
      </div>
      <div class="wc-panel-body" id="wc-panel-body">
        <div class="wc-loading" id="wc-loading">
          <div class="wc-spinner"></div>
          <div class="wc-loading-text">Loading workshops...</div>
        </div>
      </div>
      <div class="wc-panel-footer">
        <a href="${cfg.footerLink}" class="wc-footer-link">${cfg.footerText}</a>
      </div>
    `;

    // tab trigger
    const tab = document.createElement('button');
    tab.className = 'wc-tab';
    tab.id = 'wc-tab';
    tab.setAttribute('aria-label', 'Open workshops panel');
    tab.setAttribute('aria-expanded', 'false');
    tab.innerHTML = `
      <span class="wc-tab-badge"></span>
      <span class="wc-tab-icon">${cfg.tabIcon}</span>
      <span class="wc-tab-label">${cfg.tabLabel}</span>
    `;
    tab.addEventListener('click', openPanel);

    document.body.appendChild(overlay);
    document.body.appendChild(panel);
    document.body.appendChild(tab);

    document.getElementById('wc-close-btn').addEventListener('click', closePanel);

    trackHeaderHeight();

    // Keyboard: Escape to close
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen) closePanel();
    });
  }

  // Keep the panel below the fixed site header, whose height changes with
  // screen size and when it shrinks on scroll.
  function trackHeaderHeight() {
    const header = document.getElementById('mainHeader');
    if (!header) return;
    const update = function () {
      const h = Math.max(0, Math.round(header.getBoundingClientRect().bottom));
      document.documentElement.style.setProperty('--wc-header-h', h + 'px');
    };
    update();
    if ('ResizeObserver' in window) new ResizeObserver(update).observe(header);
    window.addEventListener('resize', update);
  }

  /* =====================================================
     4. OPEN / CLOSE
     ===================================================== */
  function openPanel() {
    if (!built) return;
    isOpen = true;
    document.body.classList.add(BODY_CLASS);
    const tab = document.getElementById('wc-tab');
    if (tab) tab.setAttribute('aria-expanded', 'true');
    if (!loaded) {
      loaded = true;
      fetchWorkshops();
    }
  }

  function closePanel() {
    isOpen = false;
    document.body.classList.remove(BODY_CLASS);
    const tab = document.getElementById('wc-tab');
    if (tab) tab.setAttribute('aria-expanded', 'false');
  }

  /* =====================================================
     5. FETCH WORKSHOPS
     ===================================================== */
  async function fetchWorkshops() {
    loaded = true;
    try {
      const res = await fetch(WORKSHOPS_API);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();

      // The /api/workshops/active endpoint returns an array directly
      workshops = Array.isArray(data) ? data : (data.workshops || data.data || []);

      if (cfg.filterStatus === 'active') {
        workshops = workshops.filter(w => !w.status || w.status === 'active');
      }

      // No active workshops → keep the whole panel hidden.
      if (!workshops.length) {
        hidePanel();
        return;
      }

      if (!built) {
        built = true;
        buildDOM();
        renderWorkshops();
        if (cfg.autoOpen) {
          setTimeout(openPanel, cfg.autoOpenDelay || 3000);
        }
      } else {
        renderWorkshops();
      }
    } catch (err) {
      console.warn('[WorkshopCard] Failed to fetch workshops; panel stays hidden:', err);
      hidePanel();
    }
  }

  /* =====================================================
     6. RENDER
     ===================================================== */
  function renderWorkshops() {
    const body = document.getElementById('wc-panel-body');
    if (!body) return;

    if (!workshops.length) {
      hidePanel();
      return;
    }

    body.innerHTML = '';
    workshops.forEach(function (workshop, idx) {
      const card = buildCard(workshop, idx);
      body.appendChild(card);
    });
  }

  function hidePanel() {
    if (isOpen) closePanel();
    if (!built) return;
    const overlay = document.getElementById('wc-overlay');
    const panel   = document.getElementById('wc-panel');
    const tab     = document.getElementById('wc-tab');
    if (overlay) overlay.remove();
    if (panel)   panel.remove();
    if (tab)     tab.remove();
    built = false;
  }

  /* =====================================================
     7. BUILD CARD
     ===================================================== */
  function buildCard(ws, idx) {
    const card = document.createElement('div');
    card.className = 'wc-card';
    card.style.animationDelay = (idx * 0.07) + 's';

    // --- image or emoji placeholder ---
    let imgHTML = '';
    if (ws.image) {
      imgHTML = `<img src="${ws.image}" alt="${escHtml(ws.name)}" class="wc-card-img" loading="lazy" onerror="this.parentElement.innerHTML='<div class=&quot;wc-card-img-placeholder&quot;>${escHtml(ws.emoji || '🎨')}</div>'">`;
    } else {
      imgHTML = `<div class="wc-card-img-placeholder">${ws.emoji || '🎨'}</div>`;
    }

    // --- date formatting ---
    const dateStr = ws.date ? new Date(ws.date).toLocaleDateString('en-IN', {
      weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
    }) : '';

    // --- time ---
    const timeStr = (ws.timeStart && ws.timeEnd)
      ? ws.timeStart + ' – ' + ws.timeEnd
      : (ws.timeStart || '');

    // --- age range ---
    const ageStr = (ws.ageMin && ws.ageMax)
      ? ws.ageMin + '–' + ws.ageMax + ' yrs'
      : '';

    // --- badge ---
    const badgeName  = ws.badge || 'New';
    const badgeColor = ws.badgeColor || '#9c29b2';
    const badgeBg    = hexToRgba(badgeColor, 0.12);

    // --- price ---
    const price = ws.price != null ? ws.price : '';

    // --- CTA ---
    const ctaHref = ws.registrationPageUrl || cfg.footerLink;
    const isOver  = ws.status === 'over' || ws.status === 'cancelled';

    // --- card ID for slot target ---
    const slotId = 'wc-slot-' + (ws._id || idx);

    card.innerHTML = `
      <div class="wc-card-compact-layout">
        <div class="wc-card-left">
          ${imgHTML}
        </div>
        <div class="wc-card-right">
          <div class="wc-card-badges">
            <span class="wc-badge" style="background:${badgeBg};color:${badgeColor};">${escHtml(badgeName)}</span>
            ${isOver ? '<span class="wc-badge wc-badge-full">Closed</span>' : ''}
          </div>
          <h3 class="wc-card-name">${escHtml(ws.name)}</h3>
          <div class="wc-card-meta-line">
            ${dateStr ? `<span><i class="fas fa-calendar-alt"></i> ${escHtml(dateStr)}</span>` : ''}
            ${timeStr ? `<span><i class="fas fa-clock"></i> ${escHtml(timeStr)}</span>` : ''}
          </div>
          <div class="wc-card-bottom">
            <div class="wc-price"><sup>₹</sup>${price}</div>
            <div class="wc-slots" id="${slotId}">
              <div class="wc-slots-dot available"></div>
              <span class="wc-slots-text available">Checking...</span>
            </div>
            <a href="${escHtml(ctaHref)}"
               class="wc-cta-btn-sm ${isOver ? 'wc-cta-disabled' : ''}"
               id="wc-cta-${idx}"
               ${isOver ? 'aria-disabled="true"' : ''}>
              ${isOver ? 'Closed' : 'Register'}
            </a>
          </div>
        </div>
      </div>`;

    // Async slot check (only for active, non-online workshops)
    if (!isOver && ws.name && ws.date) {
      checkSlotsFor(ws, slotId);
    }

    return card;
  }

  /* =====================================================
     8. SLOT CHECK
     ===================================================== */
  async function checkSlotsFor(ws, slotId) {
    try {
      // Build a generic batch string using the workshop time
      const batchStr = ws.timeStart && ws.timeEnd
        ? `${ws.name} \u23f0 ${ws.timeStart} - ${ws.timeEnd}`
        : ws.name;

      const dateStr = ws.date
        ? new Date(ws.date).toISOString().split('T')[0]
        : '';

      if (!dateStr) return;

      const params = new URLSearchParams({
        carnivalName: ws.name,
        batch:        batchStr,
        date:         dateStr
      });

      const res  = await fetch(SLOTS_API + '?' + params);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();

      if (!data.success) throw new Error('API error');

      const avail  = data.data.availableSlots;
      const isFull = data.data.isFull;
      const slotEl = document.getElementById(slotId);

      if (!slotEl) return;

      let dotClass, textClass, label;
      if (isFull || avail === 0) {
        dotClass = textClass = 'full';
        label = 'Sold Out';
      } else if (avail <= 5) {
        dotClass = textClass = 'limited';
        label = avail + ' spot' + (avail === 1 ? '' : 's') + ' left!';
      } else {
        dotClass = textClass = 'available';
        label = avail + ' slots open';
      }

      slotEl.innerHTML = `
        <div class="wc-slots-dot ${dotClass}"></div>
        <span class="wc-slots-text ${textClass}">${label}</span>`;

      // Also disable CTA if full
      if (isFull) {
        const cardBody  = slotEl.closest('.wc-card-body');
        const ctaBtn    = cardBody && cardBody.querySelector('.wc-cta-btn');
        const slotBadge = cardBody && cardBody.querySelector('.wc-card-badges');
        if (ctaBtn) { ctaBtn.classList.add('wc-cta-disabled'); ctaBtn.textContent = 'Sold Out'; ctaBtn.setAttribute('aria-disabled', 'true'); }
        if (slotBadge) {
          const fullBadge = document.createElement('span');
          fullBadge.className = 'wc-badge wc-badge-full';
          fullBadge.textContent = 'Full';
          slotBadge.appendChild(fullBadge);
        }
      }
    } catch (e) {
      // Silently fail - slot display stays as "Checking..."
    }
  }

  /* =====================================================
     9. UTILITIES
     ===================================================== */
  function escHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function hexToRgba(hex, alpha) {
    if (!hex || !hex.startsWith('#')) return 'rgba(156,41,178,' + alpha + ')';
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  /* =====================================================
     10. INIT
     ===================================================== */
  function init() {
    // The tab/panel are only built once the API confirms active workshops.
    fetchWorkshops();

    // Public API
    window.WorkshopCard = { open: openPanel, close: closePanel, reload: fetchWorkshops };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
