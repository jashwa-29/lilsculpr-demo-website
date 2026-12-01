(function() {
  'use strict';

  var cfg = {
    apiBase: (window.LS_CONFIG && window.LS_CONFIG.BACKEND_BASE) || 'https://backend.lilsculpr.com'
  };
  if (window.workshopPopupConfig) {
    for (var key in window.workshopPopupConfig) {
      if (Object.prototype.hasOwnProperty.call(window.workshopPopupConfig, key)) {
        cfg[key] = window.workshopPopupConfig[key];
      }
    }
  }

  var API_URL = cfg.apiBase.replace(/\/$/, '') + '/api/workshops/active';

  function injectPopup() {
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', 'assets/html/workshop-popup.html', false);
      xhr.overrideMimeType('text/html');
      xhr.send();
      if (xhr.status === 200) {
        document.body.insertAdjacentHTML('beforeend', xhr.responseText);

        var popup = document.querySelector('.popup-container');
        var closeBtn = document.querySelector('.close-btn');
        var tab = document.querySelector('.popup-tab');

        if (closeBtn) {
          closeBtn.addEventListener('click', function() {
            if (popup) popup.classList.add('collapsed');
          });
        }

        if (tab) {
          tab.addEventListener('click', function() {
            if (popup) popup.classList.remove('collapsed');
          });
        }
      } else {
        console.error('Failed to load workshop popup: HTTP ' + xhr.status);
      }
    } catch (e) {
      console.error('Failed to load workshop popup:', e);
    }
  }

  // Show the workshop popup only when at least one active workshop exists.
  fetch(API_URL)
    .then(function(res) {
      return res.json();
    })
    .then(function(data) {
      var list = Array.isArray(data)
        ? data
        : (data && (data.workshops || data.data)) || [];
      if (list.length > 0) {
        injectPopup();
      }
    })
    .catch(function(err) {
      console.warn('Workshop popup active-check failed; popup stays hidden:', err);
    });
})();