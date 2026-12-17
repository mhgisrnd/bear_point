(function (window) {
  "use strict";

  window.BEAR_RUNTIME_CONFIG = Object.freeze({
    env: "dev",
    realtimeApiBase: "https://wild-proxy.duckdns.org/api/realtime",
    movementApiUrl: "https://wild-proxy.duckdns.org/api/realtime/movement-tracks"
  });

  window.BEAR_API_BASE = window.BEAR_RUNTIME_CONFIG.realtimeApiBase;
})(window);
