/**
 * ============================================================
 *  LIL SCULPR — API CONFIGURATION (single source of truth)
 * ============================================================
 *
 *  Include this file FIRST on any page that talks to the API:
 *
 *      <script src="assets/js/config.js"></script>
 *
 *  It creates:
 *      window.LS_CONFIG          -> { API_BASE, BACKEND_BASE, isLocal, ... }
 *      window.LS_API_BASE        -> e.g. "https://backend.lilsculpr.com/api"
 *      window.LS_BACKEND_BASE    -> e.g. "https://backend.lilsculpr.com"
 *
 *  ── HOW TO SWITCH ENVIRONMENTS ──────────────────────────────
 *
 *  MODE = 'auto'  (default)
 *      Opened from localhost / 127.0.0.1 / a file:// page
 *          -> LOCAL backend   (http://localhost:5000)
 *      Opened from lilsculpr.com (or any other host)
 *          -> PRODUCTION      (https://backend.lilsculpr.com)
 *
 *  MODE = 'local'  -> always use the local backend
 *  MODE = 'prod'   -> always use the production backend
 *
 *  ── TEMPORARY OVERRIDE (no code edit needed) ────────────────
 *  In the browser console, run one of these then reload:
 *
 *      localStorage.setItem('ls_api_env', 'local');
 *      localStorage.setItem('ls_api_env', 'prod');
 *      localStorage.removeItem('ls_api_env');   // back to MODE
 *
 *  You can also force it for one URL with ?api=local or ?api=prod
 *  (the choice is remembered for the rest of the session).
 * ============================================================
 */
(function (window) {
  'use strict';

  // ↓↓↓ CHANGE THIS ONE LINE TO FORCE AN ENVIRONMENT ↓↓↓
  var MODE = 'auto'; // 'auto' | 'local' | 'prod'

  var LOCAL = {
    backend: 'http://localhost:5000',
    api: 'http://localhost:5000/api'
  };

  var PRODUCTION = {
    backend: 'https://backend.lilsculpr.com',
    api: 'https://backend.lilsculpr.com/api'
  };

  // ─── Resolve mode (URL param > localStorage > MODE) ─────────
  var mode = MODE;

  try {
    var params = new URLSearchParams(window.location.search);
    var qsMode = params.get('api');
    if (qsMode === 'local' || qsMode === 'prod') {
      mode = qsMode;
      // Remember for this browser session so you don't need the param everywhere.
      try { window.sessionStorage.setItem('ls_api_env', qsMode); } catch (e) { /* ignore */ }
    } else {
      var stored = window.localStorage.getItem('ls_api_env') ||
                   window.sessionStorage.getItem('ls_api_env');
      if (stored === 'local' || stored === 'prod') mode = stored;
    }
  } catch (e) {
    // Storage can throw in private mode / file:// on some browsers — ignore.
  }

  var host = window.location.hostname;
  var isLocalHost =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '' ||
    window.location.protocol === 'file:';

  var useLocal = mode === 'local' || (mode !== 'prod' && isLocalHost);
  var env = useLocal ? LOCAL : PRODUCTION;

  window.LS_CONFIG = {
    mode: mode,
    isLocal: useLocal,
    BACKEND_BASE: env.backend,
    API_BASE: env.api,
    LOCAL: LOCAL,
    PRODUCTION: PRODUCTION,
    /** Build a full URL for an API path, e.g. LS_CONFIG.api('/products') */
    api: function (path) {
      return env.api + (path.charAt(0) === '/' ? path : '/' + path);
    },
    /** Build a full URL for a backend asset, e.g. LS_CONFIG.asset('/uploads/x.jpg') */
    asset: function (path) {
      return env.backend + (path.charAt(0) === '/' ? path : '/' + path);
    }
  };

  // Convenience globals used by the individual scripts.
  window.LS_BACKEND_BASE = env.backend;
  window.LS_API_BASE = env.api;

  // Small console hint while developing.
  if (host === 'localhost' || host === '127.0.0.1' || host === '') {
    console.log('[LS] API environment: ' + (useLocal ? 'LOCAL' : 'PRODUCTION') +
      ' → ' + env.api);
  }
})(window);
