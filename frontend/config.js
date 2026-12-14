// ============================================================================
// Twelve-Factor App — Factor III: Config (Konfigurasi Lingkungan Front-end)
// Memisahkan parameter lingkungan (API URL, mode runtime, versi) dari kode app.js.
// ============================================================================
(function () {
  const isLocal =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.protocol === "file:";

  window.KANTINKU_CONFIG = {
    APP_ENV: isLocal ? "development" : "production",
    API_BASE_URL: window.KANTINKU_API_URL || "http://localhost:8000",
    ENABLE_DEMO_FALLBACK: true,
    APP_VERSION: "2.1.0",
  };
})();
