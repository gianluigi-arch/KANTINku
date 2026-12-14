// ============================================================================
// Twelve-Factor App — Factor III: Config (Template Konfigurasi Front-end)
// Salin berkas ini menjadi `config.js` lalu sesuaikan untuk Development/Production.
// ============================================================================
window.KANTINKU_CONFIG = {
  APP_ENV: "development",           // "development" | "production"
  API_BASE_URL: "http://localhost:8000",
  ENABLE_DEMO_FALLBACK: true,       // Otomatis aktif pada deploy statis PaaS (Vercel)
  APP_VERSION: "2.1.0",
};
