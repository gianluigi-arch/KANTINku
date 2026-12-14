// Membaca konfigurasi lingkungan dari config.js (Twelve-Factor App — Factor III: Config).
// Saat di-deploy statis di Vercel (PaaS), otomatis beralih ke Mode Demo JSON interaktif.
const APP_CONFIG = window.KANTINKU_CONFIG || {};
const API_BASE = window.KANTINKU_API_URL || APP_CONFIG.API_BASE_URL || "http://localhost:8000";
const APP_ENV = APP_CONFIG.APP_ENV || "development";
const ENABLE_DEMO_FALLBACK = APP_CONFIG.ENABLE_DEMO_FALLBACK !== false;
const TOKEN_KEY = "kantinku_auth_token";
const IS_LOCAL_HOST =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1" ||
  window.location.protocol === "file:";

const state = {
  demoMode: ENABLE_DEMO_FALLBACK && !window.KANTINKU_API_URL && !IS_LOCAL_HOST,
  token: localStorage.getItem(TOKEN_KEY) || null,
  user: null,    // null (Pengunjung) | { id, name, role: "customer"|"admin", nim?, username? }
  customers: [], // hanya diisi jika Admin
  menu: [],
  orders: [],    // hanya diisi jika Admin
  historyOrders: [],
  selectedHistoryId: null,
  historyQuery: "",
  cart: {},      // { menu_id: { qty, note } }
  openNoteIds: {}, // { menu_id: true } untuk toggle input catatan per item
  activeCategory: "Semua",
  searchQuery: "",
  orderType: "Makan di Tempat",
  pendingAction: null,
};

// ============================================================================
// MODE DEMO PAAS (IN-MEMORY JSON FALLBACK UNTUK DEPLOY STATIS VERCEL)
// ============================================================================
const demoStore = {
  counters: { CUST: 4, MENU: 6, ORD: 2 },
  sessions: {},
  customers: [
    { id: "CUST-001", name: "Gianluigi Andreas Putra Butarbutar", nim: "103112430245", phone: "081234567001", password: "123456" },
    { id: "CUST-002", name: "Jeky Sebayang", nim: "103112430160", phone: "081234567002", password: "123456" },
    { id: "CUST-003", name: "Denna Wahyu Setyobudi", nim: "103112430206", phone: "081234567003", password: "123456" },
    { id: "CUST-004", name: "Eikel Prinst Sukatendel", nim: "103112430232", phone: "081234567004", password: "123456" },
  ],
  menu: [
    { id: "MENU-001", name: "Nasi Ayam Geprek", category: "Makanan", price: 15000, stock: 12, image: "assets/nasi-geprek.png" },
    { id: "MENU-002", name: "Mie Goreng Spesial", category: "Makanan", price: 12000, stock: 8, image: "assets/mie-goreng.png" },
    { id: "MENU-003", name: "Soto Ayam Kampus", category: "Makanan", price: 14000, stock: 10, image: "assets/soto-ayam.png" },
    { id: "MENU-004", name: "Es Teh Manis", category: "Minuman", price: 5000, stock: 20, image: "assets/es-teh.png" },
    { id: "MENU-005", name: "Es Kopi Susu", category: "Minuman", price: 10000, stock: 9, image: "assets/es-kopi.png" },
    { id: "MENU-006", name: "Risoles Mayo", category: "Camilan", price: 6000, stock: 4, image: "assets/risoles-mayo.png" },
  ],
  orders: [
    {
      id: "ORD-001",
      customer_id: "CUST-001",
      order_type: "Makan di Tempat",
      table_no: "B1",
      items: [
        { menu_id: "MENU-001", menu_name: "Nasi Ayam Geprek", price: 15000, qty: 1, subtotal: 15000, note: "Sambal sedang", image: "assets/nasi-geprek.png" },
        { menu_id: "MENU-004", menu_name: "Es Teh Manis", price: 5000, qty: 1, subtotal: 5000, note: "Sedikit gula", image: "assets/es-teh.png" },
      ],
      total_price: 20000,
      status: "Selesai",
      created_at: "2026-12-14 10:30",
    },
    {
      id: "ORD-002",
      customer_id: "CUST-002",
      order_type: "Bawa Pulang",
      table_no: "-",
      items: [
        { menu_id: "MENU-002", menu_name: "Mie Goreng Spesial", price: 12000, qty: 1, subtotal: 12000, note: "Telur setengah matang", image: "assets/mie-goreng.png" },
        { menu_id: "MENU-005", menu_name: "Es Kopi Susu", price: 10000, qty: 1, subtotal: 10000, note: "Es normal", image: "assets/es-kopi.png" },
      ],
      total_price: 22000,
      status: "Siap Diambil",
      created_at: "2026-12-14 11:45",
    },
  ],
};

function demoNextId(prefix) {
  demoStore.counters[prefix] += 1;
  return `${prefix}-${String(demoStore.counters[prefix]).padStart(3, "0")}`;
}

function demoSafeCustomer(c) {
  const { password, ...rest } = c;
  return { ...rest };
}

function demoSessionUser() {
  if (!state.token) return null;
  if (demoStore.sessions[state.token]) return demoStore.sessions[state.token];
  if (state.token === "demo-admin") {
    return { id: "ADMIN-001", username: "admin", name: "Staf Kantin (Admin)", role: "admin" };
  }
  if (state.token.startsWith("demo-cust-")) {
    const cid = state.token.replace("demo-cust-", "");
    const c = demoStore.customers.find((x) => x.id === cid);
    if (c) return { id: c.id, name: c.name, nim: c.nim, phone: c.phone, role: "customer" };
  }
  return null;
}

function demoApi(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const user = demoSessionUser();
  const requireAuth = () => {
    if (!user) throw new Error("Silakan masuk terlebih dahulu.");
    return user;
  };
  const requireAdmin = () => {
    const u = requireAuth();
    if (u.role !== "admin") throw new Error("Akses ditolak: khusus Admin Kantin.");
    return u;
  };

  if (path === "/api/health" && method === "GET") {
    return {
      status: "ok",
      storage: "demo-in-memory-json",
      counts: { customers: demoStore.customers.length, menu: demoStore.menu.length, orders: demoStore.orders.length },
      next_order_id: `ORD-${String(demoStore.counters.ORD + 1).padStart(3, "0")}`,
    };
  }

  if (path === "/api/auth/me" && method === "GET") {
    const u = requireAuth();
    return { user: u };
  }

  if (path === "/api/auth/logout" && method === "POST") {
    if (state.token) delete demoStore.sessions[state.token];
    return { message: "Berhasil keluar" };
  }

  if (path === "/api/auth/login" && method === "POST") {
    const idf = (body.identifier || "").trim();
    const pw = body.password || "";
    if (idf.toLowerCase() === "admin" && pw === "admin123") {
      const u = { id: "ADMIN-001", username: "admin", name: "Staf Kantin (Admin)", role: "admin" };
      const token = "demo-admin";
      demoStore.sessions[token] = u;
      return { token, user: u };
    }
    const cust = demoStore.customers.find((c) => c.nim === idf);
    if (!cust || cust.password !== pw) {
      throw new Error("NIM/username atau kata sandi salah.");
    }
    const u = { id: cust.id, name: cust.name, nim: cust.nim, phone: cust.phone, role: "customer" };
    const token = `demo-cust-${cust.id}`;
    demoStore.sessions[token] = u;
    return { token, user: u };
  }

  if (path === "/api/auth/register" && method === "POST") {
    const nim = (body.nim || "").trim();
    if (demoStore.customers.some((c) => c.nim === nim)) {
      throw new Error(`NIM ${nim} sudah terdaftar.`);
    }
    const cust = {
      id: demoNextId("CUST"),
      name: (body.name || "").trim(),
      nim,
      phone: (body.phone || "").trim(),
      password: body.password || "123456",
    };
    demoStore.customers.push(cust);
    const u = { id: cust.id, name: cust.name, nim: cust.nim, phone: cust.phone, role: "customer" };
    const token = `demo-cust-${cust.id}`;
    demoStore.sessions[token] = u;
    return { token, user: u };
  }

  if (path === "/api/menu" && method === "GET") {
    return demoStore.menu.map((m) => ({ ...m }));
  }

  if (path === "/api/menu" && method === "POST") {
    requireAdmin();
    const item = {
      id: demoNextId("MENU"),
      name: body.name,
      category: body.category,
      price: Number(body.price),
      stock: Number(body.stock),
      image: FALLBACK_IMG[body.category] || "assets/nasi-geprek.png",
    };
    demoStore.menu.push(item);
    return { ...item };
  }

  const menuMatch = path.match(/^\/api\/menu\/([^/]+)$/);
  if (menuMatch) {
    requireAdmin();
    const idx = demoStore.menu.findIndex((m) => m.id === menuMatch[1]);
    if (idx === -1) throw new Error("Menu tidak ditemukan.");
    if (method === "PUT") {
      demoStore.menu[idx] = { ...demoStore.menu[idx], ...body };
      return { ...demoStore.menu[idx] };
    }
    if (method === "DELETE") {
      demoStore.menu.splice(idx, 1);
      return { message: "Menu dihapus" };
    }
  }

  if (path === "/api/customers" && method === "GET") {
    requireAdmin();
    return demoStore.customers.map(demoSafeCustomer);
  }

  if (path === "/api/customers" && method === "POST") {
    requireAdmin();
    if (demoStore.customers.some((c) => c.nim === body.nim)) {
      throw new Error(`NIM ${body.nim} sudah terdaftar.`);
    }
    const cust = { id: demoNextId("CUST"), ...body, password: body.password || "123456" };
    demoStore.customers.push(cust);
    return demoSafeCustomer(cust);
  }

  const custOrdersMatch = path.match(/^\/api\/customers\/([^/]+)\/orders$/);
  if (custOrdersMatch && method === "GET") {
    const u = requireAuth();
    const cid = custOrdersMatch[1];
    if (u.role !== "admin" && u.id !== cid) throw new Error("Akses ditolak.");
    const customer = demoStore.customers.find((c) => c.id === cid);
    if (!customer) throw new Error("Pelanggan tidak ditemukan.");
    const orders = demoStore.orders
      .filter((o) => o.customer_id === cid)
      .slice()
      .reverse();
    const total_spent = orders
      .filter((o) => o.status !== "Dibatalkan")
      .reduce((acc, o) => acc + o.total_price, 0);
    return { customer: demoSafeCustomer(customer), total_orders: orders.length, total_spent, orders };
  }

  const custMatch = path.match(/^\/api\/customers\/([^/]+)$/);
  if (custMatch) {
    requireAdmin();
    const idx = demoStore.customers.findIndex((c) => c.id === custMatch[1]);
    if (idx === -1) throw new Error("Pelanggan tidak ditemukan.");
    if (method === "PUT") {
      demoStore.customers[idx] = { ...demoStore.customers[idx], ...body };
      return demoSafeCustomer(demoStore.customers[idx]);
    }
    if (method === "DELETE") {
      demoStore.customers.splice(idx, 1);
      return { message: "Pelanggan dihapus" };
    }
  }

  if (path === "/api/orders" && method === "GET") {
    requireAdmin();
    return demoStore.orders
      .slice()
      .reverse()
      .map((o) => {
        const c = demoStore.customers.find((x) => x.id === o.customer_id);
        return { ...o, customer_name: c ? c.name : o.customer_id };
      });
  }

  if (path === "/api/orders/checkout" && method === "POST") {
    const u = requireAuth();
    const cid = u.role === "admin" ? body.customer_id : u.id;
    const customer = demoStore.customers.find((c) => c.id === cid);
    if (!customer) throw new Error("Pelanggan tidak ditemukan.");
    const builtItems = [];
    let total = 0;
    for (const reqItem of body.items || []) {
      const m = demoStore.menu.find((x) => x.id === reqItem.menu_id);
      if (!m) throw new Error(`Menu ${reqItem.menu_id} tidak ditemukan.`);
      if (m.stock < reqItem.qty) throw new Error(`Stok ${m.name} tidak mencukupi (tersisa ${m.stock}).`);
    }
    for (const reqItem of body.items || []) {
      const m = demoStore.menu.find((x) => x.id === reqItem.menu_id);
      m.stock -= reqItem.qty;
      const subtotal = m.price * reqItem.qty;
      total += subtotal;
      builtItems.push({
        menu_id: m.id,
        menu_name: m.name,
        price: m.price,
        qty: reqItem.qty,
        subtotal,
        note: reqItem.note || "",
        image: m.image,
      });
    }
    const now = new Date();
    const ts = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const order = {
      id: demoNextId("ORD"),
      customer_id: cid,
      order_type: body.order_type || "Makan di Tempat",
      table_no: body.table_no || "-",
      items: builtItems,
      total_price: total,
      status: "Menunggu",
      created_at: ts,
    };
    demoStore.orders.push(order);
    return { ...order, customer_name: customer.name };
  }

  const cancelMatch = path.match(/^\/api\/orders\/([^/]+)\/cancel$/);
  if (cancelMatch && method === "POST") {
    const u = requireAuth();
    const order = demoStore.orders.find((o) => o.id === cancelMatch[1]);
    if (!order) throw new Error("Pesanan tidak ditemukan.");
    if (u.role !== "admin" && order.customer_id !== u.id) throw new Error("Akses ditolak.");
    if (order.status !== "Menunggu") throw new Error("Hanya pesanan berstatus 'Menunggu' yang dapat dibatalkan.");
    order.items.forEach((it) => {
      const m = demoStore.menu.find((x) => x.id === it.menu_id);
      if (m) m.stock += it.qty;
    });
    order.status = "Dibatalkan";
    return { ...order };
  }

  const ordMatch = path.match(/^\/api\/orders\/([^/]+)$/);
  if (ordMatch) {
    requireAdmin();
    const idx = demoStore.orders.findIndex((o) => o.id === ordMatch[1]);
    if (idx === -1) throw new Error("Pesanan tidak ditemukan.");
    if (method === "PUT") {
      demoStore.orders[idx] = { ...demoStore.orders[idx], status: body.status };
      return { ...demoStore.orders[idx] };
    }
    if (method === "DELETE") {
      demoStore.orders.splice(idx, 1);
      return { message: "Pesanan dihapus" };
    }
  }

  throw new Error(`Endpoint demo tidak dikenali: ${method} ${path}`);
}

const rp = (n) => "Rp" + Number(n || 0).toLocaleString("id-ID");

const CATEGORY_ICONS = {
  Semua: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
  Makanan: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13h16a8 8 0 0 1-16 0Z"/><path d="M8 9c0-1.5 1-2.5 1-4M12 9c0-1.5 1-2.5 1-4M16 9c0-1.5 1-2.5 1-4"/></svg>`,
  Minuman: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l-1.5 13h-9L6 7Z"/><path d="M5 7h14"/><path d="M14 3l-1.5 4"/></svg>`,
  Camilan: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16a8 8 0 0 1 16 0H4Z"/><path d="M9 9.5 10.5 16M15 9.5 13.5 16"/></svg>`,
};

const FALLBACK_IMG = {
  Makanan: "assets/nasi-geprek.png",
  Minuman: "assets/es-kopi.png",
  Camilan: "assets/risoles-mayo.png",
};

function getImg(item) {
  return item.image || FALLBACK_IMG[item.category] || "assets/nasi-geprek.png";
}

function getInitials(name) {
  return (name || "P")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

function setLiveDate() {
  const formatted = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  document.getElementById("liveDate").textContent = formatted;
}

function showToast(msg, type = "ok") {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.className = `toast ${type}`;
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.add("hidden"), 3400);
}

async function api(path, options = {}) {
  if (state.demoMode) {
    return demoApi(path, options);
  }
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (state.token) {
    headers["Authorization"] = `Bearer ${state.token}`;
  }
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    state.demoMode = true;
    return demoApi(path, options);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && state.token && !path.startsWith("/api/auth/login")) {
      clearSession();
    }
    throw new Error(data.detail || `Terjadi kesalahan HTTP ${res.status}`);
  }
  return data;
}

// ============================================================================
// SESI AUTENTIKASI & MODAL MASUK / DAFTAR
// ============================================================================

function saveSession(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem(TOKEN_KEY, token);
  updateAuthUI();
}

function clearSession() {
  state.token = null;
  state.user = null;
  state.customers = [];
  state.orders = [];
  localStorage.removeItem(TOKEN_KEY);
  updateAuthUI();
  switchView("menu");
}

function updateAuthUI() {
  const isLoggedIn = Boolean(state.user);
  const isAdmin = state.user?.role === "admin";
  const isCustomer = state.user?.role === "customer";

  document.getElementById("openAuthBtn").classList.toggle("hidden", isLoggedIn);
  document.getElementById("userChip").classList.toggle("hidden", !isLoggedIn);
  document.getElementById("navAdminBtn").classList.toggle("hidden", !isAdmin);
  document.getElementById("nextOrderNumber").classList.toggle("hidden", !isAdmin);
  document.getElementById("navMenuLabel").textContent = isAdmin ? "Kasir" : "Menu";

  if (isLoggedIn) {
    document.getElementById("userInitials").textContent = isAdmin ? "AD" : getInitials(state.user.name);
    document.getElementById("userDisplayName").textContent = state.user.name.split(" ")[0];
    document.getElementById("userDisplayRole").textContent = isAdmin ? "Admin Kantin" : `NIM ${state.user.nim}`;
  }

  // Nama Pemesan: teks statis untuk Pengunjung/Pelanggan, dropdown untuk Admin
  const custBox = document.getElementById("loggedCustomerBox");
  const custNameEl = document.getElementById("loggedCustomerName");
  custBox.classList.toggle("hidden", isAdmin);
  custBox.classList.toggle("guest-text", !isLoggedIn);
  document.getElementById("checkoutCustomer").classList.toggle("hidden", !isAdmin);
  document.getElementById("guestCheckoutHint").classList.toggle("hidden", isLoggedIn);

  if (isCustomer) {
    custNameEl.textContent = state.user.name;
    custBox.title = `${state.user.name} (${state.user.nim})`;
  } else if (!isLoggedIn) {
    custNameEl.textContent = "Pengunjung";
    custBox.title = "Belum masuk akun";
  }

  document.getElementById("historyFilterWrap").classList.toggle("hidden", !isAdmin);

  renderCart();
}

window.openAuthModal = function (mode = "login", reason = "", pendingAction = null) {
  state.pendingAction = pendingAction;
  document.getElementById("authReasonText").textContent =
    reason || "Masuk untuk memesan makanan atau daftar akun pelanggan baru.";
  setAuthMode(mode);
  document.getElementById("authModal").classList.remove("hidden");
};

function closeAuthModal() {
  document.getElementById("authModal").classList.add("hidden");
  state.pendingAction = null;
}

function setAuthMode(mode) {
  document.querySelectorAll(".auth-tab").forEach((t) => {
    t.classList.toggle("active", t.dataset.mode === mode);
  });
  document.getElementById("loginForm").classList.toggle("hidden", mode !== "login");
  document.getElementById("registerForm").classList.toggle("hidden", mode !== "register");
}

window.fillDemo = function (identifier, password) {
  document.getElementById("loginIdentifier").value = identifier;
  document.getElementById("loginPassword").value = password;
};

window.switchView = function (viewName) {
  if (viewName === "orders" && !state.user) {
    openAuthModal("login", "Masuk atau daftar terlebih dahulu untuk melihat riwayat pesananmu.", "orders");
    return;
  }
  if (viewName === "admin") {
    if (!state.user || state.user.role !== "admin") {
      showToast("Akses ditolak: Halaman Kelola Admin khusus Staf Kantin.", "err");
      return;
    }
  }

  document.querySelectorAll(".pill-nav").forEach((b) => {
    b.classList.toggle("active", b.dataset.view === viewName);
  });
  const ftBtn = document.getElementById("footerTeamBtn");
  if (ftBtn) ftBtn.classList.toggle("active", viewName === "team");
  document.querySelectorAll(".view").forEach((v) => {
    v.classList.toggle("active", v.id === `view-${viewName}`);
  });
  if (viewName === "orders") loadCustomerHistory();
};

// ============================================================================
// MEMUAT DATA DARI BACKEND
// ============================================================================

async function checkHealth() {
  const btn = document.getElementById("apiStatus");
  const modeEl = document.getElementById("teamRuntimeMode");
  try {
    const h = await api("/api/health");
    btn.classList.add("ok");
    btn.classList.remove("err");
    if (state.demoMode) {
      btn.title = "Mode Demo PaaS Aktif (Penyimpanan JSON In-Memory Browser)";
      if (modeEl) modeEl.textContent = "Mode Demo PaaS (JSON)";
    } else {
      btn.title = "Server Backend Aktif (Penyimpanan JSON/Dictionary)";
      if (modeEl) modeEl.textContent = "Server FastAPI Aktif";
    }
    document.getElementById("totalOrdersCount").textContent = `${h.counts.orders} Pesanan`;
    if (h.next_order_id) {
      document.getElementById("nextOrderNumber").textContent = `#${h.next_order_id}`;
    }
  } catch {
    btn.classList.add("err");
    btn.classList.remove("ok");
    btn.title = "Server Backend Tidak Aktif — jalankan uvicorn pada port 8000";
    if (modeEl) modeEl.textContent = "Offline";
  }
}

async function restoreSession() {
  if (!state.token) {
    updateAuthUI();
    return;
  }
  try {
    const res = await api("/api/auth/me");
    state.user = res.user;
  } catch {
    state.token = null;
    state.user = null;
    localStorage.removeItem(TOKEN_KEY);
  }
  updateAuthUI();
}

async function refreshAll() {
  try {
    const [menu] = await Promise.all([api("/api/menu"), checkHealth()]);
    state.menu = menu;

    if (state.user?.role === "admin") {
      const [customers, orders] = await Promise.all([api("/api/customers"), api("/api/orders")]);
      state.customers = customers;
      state.orders = orders;
      renderAdminCustomerSelects();
      renderAdminTables();
    }

    renderCategoryCards();
    renderMenuGrid();
    renderCart();

    if (state.user && document.getElementById("view-orders").classList.contains("active")) {
      await loadCustomerHistory();
    }
  } catch (err) {
    showToast("Gagal memuat data server: " + err.message, "err");
  }
}

function renderAdminCustomerSelects() {
  const sel1 = document.getElementById("checkoutCustomer");
  const sel2 = document.getElementById("historyCustomer");
  const prev1 = sel1.value;
  const prev2 = sel2.value;

  sel1.innerHTML = state.customers.map((c) => `<option value="${c.id}">${c.name}</option>`).join("");
  sel2.innerHTML = state.customers.map((c) => `<option value="${c.id}">${c.name} (${c.nim})</option>`).join("");

  if (prev1 && state.customers.some((c) => c.id === prev1)) sel1.value = prev1;
  if (prev2 && state.customers.some((c) => c.id === prev2)) sel2.value = prev2;
}

// ============================================================================
// HALAMAN 1: KATEGORI KOMPAK, KATALOG MENU, & DETAIL PESANAN
// ============================================================================

function renderCategoryCards() {
  const container = document.getElementById("categoryCards");
  const cats = ["Semua", "Makanan", "Minuman", "Camilan"];
  const isAdmin = state.user?.role === "admin";

  container.innerHTML = cats
    .map((cat) => {
      const list = cat === "Semua" ? state.menu : state.menu.filter((m) => m.category === cat);
      const totalStock = list.reduce((sum, m) => sum + m.stock, 0);
      // Indikator restock khusus akun Kasir/Admin; disembunyikan dari tampilan Pembeli
      const lowStock = isAdmin && cat !== "Semua" && list.some((m) => m.stock <= 5);
      const isActive = state.activeCategory === cat;

      return `
        <div class="cat-card ${isActive ? "active" : ""}" onclick="selectCategory('${cat}')">
          <div class="cat-ico-box">${CATEGORY_ICONS[cat] || CATEGORY_ICONS.Semua}</div>
          <div class="cat-body">
            <div class="cat-top-line">
              <span class="cat-title">${cat}</span>
              ${lowStock ? `<span class="cat-badge-restock">Perlu Restock</span>` : ""}
            </div>
            <div class="cat-count">${isAdmin ? `${totalStock} stok &bull; ${list.length} menu` : `${list.length} menu`}</div>
          </div>
        </div>
      `;
    })
    .join("");
}

window.selectCategory = function (cat) {
  state.activeCategory = cat;
  renderCategoryCards();
  renderMenuGrid();
};

function renderMenuGrid() {
  const grid = document.getElementById("menuGrid");
  const q = state.searchQuery.trim().toLowerCase();
  const filtered = state.menu.filter((m) => {
    const catOk = state.activeCategory === "Semua" || m.category === state.activeCategory;
    const qOk = !q || m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q);
    return catOk && qOk;
  });

  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-cart-state" style="grid-column:1/-1;">Menu tidak ditemukan.</div>`;
    return;
  }

  const isAdmin = state.user?.role === "admin";
  grid.innerHTML = filtered
    .map((m) => {
      const inCart = state.cart[m.id]?.qty || 0;
      const remain = m.stock - inCart;
      const isLow = m.stock <= 5;
      const stockLabel =
        m.stock === 0
          ? "Habis"
          : isLow
          ? isAdmin
            ? `Restock • ${m.stock}`
            : `Sisa ${m.stock}`
          : `Stok ${m.stock}`;
      const isMaxed = remain <= 0 && m.stock > 0;
      const actionHtml =
        m.stock === 0
          ? `<span class="max-limit-tag">Habis</span>`
          : isMaxed
          ? `<span class="max-limit-tag tnum" title="Seluruh stok yang tersedia sudah ada di keranjang">Maks. ${m.stock}</span>`
          : `<button
              class="add-circle-btn"
              onclick="addToCart('${m.id}')"
              title="Tambah ke pesanan"
            >+</button>`;
      return `
        <div class="prod-card ${inCart > 0 ? "in-cart" : ""}">
          <div class="prod-img-wrap" data-item="${m.id}">
            <div class="prod-badges">
              <span class="stock-chip ${isLow ? "low" : ""}">${stockLabel}</span>
              ${inCart > 0 ? `<span class="qty-bubble">${inCart}</span>` : ""}
            </div>
            <img src="${getImg(m)}" alt="${m.name}" loading="lazy" />
          </div>
          <div class="prod-bottom">
            <div class="prod-text">
              <div class="prod-name">${m.name}</div>
              <div class="prod-price">${rp(m.price)}</div>
            </div>
            ${actionHtml}
          </div>
        </div>
      `;
    })
    .join("");
}

window.addToCart = function (menuId) {
  const item = state.menu.find((m) => m.id === menuId);
  if (!item) return;
  const current = state.cart[menuId]?.qty || 0;
  if (current >= item.stock) return showToast("Stok tidak mencukupi!", "err");
  state.cart[menuId] = { qty: current + 1, note: state.cart[menuId]?.note || "" };
  renderMenuGrid();
  renderCart();
};

window.changeCartQty = function (menuId, delta) {
  const item = state.menu.find((m) => m.id === menuId);
  const current = state.cart[menuId]?.qty || 0;
  const next = current + delta;
  if (next <= 0) {
    delete state.cart[menuId];
  } else if (item && next <= item.stock) {
    state.cart[menuId].qty = next;
  } else {
    showToast("Melebihi stok tersedia!", "err");
  }
  renderMenuGrid();
  renderCart();
};

window.updateCartNote = function (menuId, val) {
  if (state.cart[menuId]) state.cart[menuId].note = val;
};

window.toggleCartNote = function (menuId) {
  state.openNoteIds[menuId] = true;
  renderCart();
  const inp = document.getElementById(`note-input-${menuId}`);
  if (inp) {
    inp.focus();
    const len = inp.value.length;
    inp.setSelectionRange(len, len);
  }
};

window.closeCartNote = function (menuId) {
  if (state.cart[menuId]) {
    state.cart[menuId].note = (state.cart[menuId].note || "").trim();
  }
  state.openNoteIds[menuId] = false;
  renderCart();
};

function renderCart() {
  const container = document.getElementById("cartItems");
  const totalLabelEl = document.getElementById("cartTotalLabel");
  const totalEl = document.getElementById("cartTotal");
  const checkoutBtn = document.getElementById("checkoutBtn");

  const entries = Object.entries(state.cart)
    .map(([id, entry]) => ({ item: state.menu.find((m) => m.id === id), ...entry }))
    .filter((e) => e.item);

  if (!entries.length) {
    state.openNoteIds = {};
    container.innerHTML = `<div class="empty-cart-state">Keranjang masih kosong. Pilih menu di sebelah kiri.</div>`;
    if (totalLabelEl) totalLabelEl.textContent = "Total";
    totalEl.textContent = "Rp0";
    checkoutBtn.disabled = true;
    checkoutBtn.textContent = state.user ? "Proses Pesanan Sekarang" : "Masuk / Daftar untuk Memesan";
    return;
  }

  let total = 0;
  let totalQty = 0;
  container.innerHTML = entries
    .map(({ item, qty, note }) => {
      const sub = item.price * qty;
      total += sub;
      totalQty += qty;
      const isNoteOpen = Boolean(state.openNoteIds[item.id]);
      const cleanNote = (note || "").trim();
      const hasNote = Boolean(cleanNote);
      const atMax = qty >= item.stock;
      const priceHtml =
        qty > 1
          ? `${rp(sub)} <span class="cart-unit-price">&middot; ${qty} &times; ${rp(item.price)}</span>`
          : rp(sub);
      return `
        <div class="cart-row">
          <div class="cart-row-main">
            <div class="cart-thumb">
              <img src="${getImg(item)}" alt="${item.name}" />
            </div>
            <div class="cart-meta">
              <div class="cart-item-name">${item.name}</div>
              <div class="cart-item-price">${priceHtml}</div>
              ${
                !isNoteOpen
                  ? `<button type="button" class="note-toggle-btn ${hasNote ? "has-note" : ""}" onclick="toggleCartNote('${item.id}')" title="${hasNote ? "Klik untuk mengubah catatan" : "Tambahkan catatan pesanan"}">
                      ${hasNote ? `Catatan: ${cleanNote.replace(/</g, "&lt;")}` : "+ Catatan"}
                    </button>`
                  : ""
              }
            </div>
            <div class="mini-stepper">
              <button class="step-btn" onclick="changeCartQty('${item.id}', -1)" title="Kurangi jumlah">&minus;</button>
              <span class="step-qty">${qty}</span>
              <button class="step-btn" ${atMax ? "disabled" : ""} onclick="changeCartQty('${item.id}', 1)" title="${atMax ? `Maks. ${item.stock}` : "Tambah jumlah"}">+</button>
            </div>
          </div>
          ${
            isNoteOpen
              ? `<input
                  id="note-input-${item.id}"
                  type="text"
                  class="cart-note-input"
                  placeholder="Contoh: pisah kuah, sedikit es... (Enter untuk simpan)"
                  value="${(note || "").replace(/"/g, "&quot;")}"
                  oninput="updateCartNote('${item.id}', this.value)"
                  onkeydown="if(event.key==='Enter'||event.key==='Escape'){event.preventDefault();closeCartNote('${item.id}');}"
                  onblur="closeCartNote('${item.id}')"
                />`
              : ""
          }
        </div>
      `;
    })
    .join("");

  if (totalLabelEl) totalLabelEl.textContent = `Total (${totalQty} item)`;
  totalEl.textContent = rp(total);
  checkoutBtn.disabled = false;
  checkoutBtn.textContent = state.user
    ? "Proses Pesanan Sekarang"
    : "Masuk / Daftar untuk Memesan";
}

async function handleCheckout() {
  const items = Object.entries(state.cart).map(([menu_id, entry]) => ({
    menu_id,
    qty: entry.qty,
    note: entry.note || "",
  }));
  if (!items.length) return;

  if (!state.user) {
    openAuthModal(
      "register",
      "Silakan daftar atau masuk terlebih dahulu untuk menyelesaikan pesanan (isi keranjang tetap tersimpan).",
      "checkout"
    );
    return;
  }

  const tableNo = document.getElementById("tableInput").value.trim() || "-";
  const customerId =
    state.user.role === "admin"
      ? document.getElementById("checkoutCustomer").value
      : state.user.id;

  try {
    const order = await api("/api/orders/checkout", {
      method: "POST",
      body: JSON.stringify({
        customer_id: customerId,
        order_type: state.orderType,
        table_no: state.orderType === "Bawa Pulang" ? "-" : tableNo,
        items,
      }),
    });
    state.cart = {};
    showToast(`Pesanan ${order.id} berhasil diproses! Total ${rp(order.total_price)}`);
    await refreshAll();
  } catch (err) {
    showToast(err.message, "err");
  }
}

// ============================================================================
// HALAMAN 2: RIWAYAT PESANAN PELANGGAN (2 KOLOM IDENTIK + DETAIL KANAN)
// ============================================================================

async function loadCustomerHistory() {
  if (!state.user) return;
  const cid =
    state.user.role === "admin"
      ? document.getElementById("historyCustomer").value
      : state.user.id;

  const statsEl = document.getElementById("historyStats");
  const listEl = document.getElementById("historyList");
  if (!cid) {
    statsEl.innerHTML = "";
    listEl.innerHTML = `<div class="empty-cart-state" style="grid-column:1/-1;">Pilih pelanggan terlebih dahulu.</div>`;
    renderHistoryDetail(null);
    return;
  }

  try {
    const data = await api(`/api/customers/${cid}/orders`);
    state.historyOrders = data.orders;
    if (!state.selectedHistoryId || !data.orders.some((o) => o.id === state.selectedHistoryId)) {
      state.selectedHistoryId = data.orders[0]?.id || null;
    }

    statsEl.innerHTML = `
      <div class="kpi-card">
        <div class="cat-ico-box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
        <div class="kpi-body">
          <div class="kpi-lbl">Pelanggan</div>
          <div class="kpi-val" title="${data.customer.name}">${data.customer.name}</div>
        </div>
      </div>
      <div class="kpi-card">
        <div class="cat-ico-box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></div>
        <div class="kpi-body">
          <div class="kpi-lbl">Total Pesanan</div>
          <div class="kpi-val">${data.total_orders} Transaksi</div>
        </div>
      </div>
      <div class="kpi-card accent">
        <div class="cat-ico-box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg></div>
        <div class="kpi-body">
          <div class="kpi-lbl">Total Belanja</div>
          <div class="kpi-val">${rp(data.total_spent)}</div>
        </div>
      </div>
    `;

    renderHistoryList();
  } catch (err) {
    listEl.innerHTML = `<div class="empty-cart-state" style="grid-column:1/-1;">Gagal memuat riwayat: ${err.message}</div>`;
  }
}

function renderHistoryList() {
  const listEl = document.getElementById("historyList");
  const q = state.historyQuery.trim().toLowerCase();
  const filtered = state.historyOrders.filter((o) => {
    if (!q) return true;
    const inId = o.id.toLowerCase().includes(q) || o.status.toLowerCase().includes(q);
    const inItems = o.items.some((i) => i.menu_name.toLowerCase().includes(q));
    return inId || inItems;
  });

  if (!filtered.length) {
    listEl.innerHTML = `<div class="empty-cart-state" style="grid-column:1/-1;">Belum ada riwayat pesanan yang cocok.</div>`;
    renderHistoryDetail(null);
    return;
  }

  if (!filtered.some((o) => o.id === state.selectedHistoryId)) {
    state.selectedHistoryId = filtered[0].id;
  }

  listEl.innerHTML = filtered
    .map((o) => {
      const badgeCls = "st-" + o.status.split(" ")[0];
      const isSelected = o.id === state.selectedHistoryId;
      const itemsHtml = o.items
        .map(
          (it) =>
            `<li><b>${it.qty}x</b> ${it.menu_name} &mdash; ${rp(it.subtotal)}${it.note ? ` <span class="ord-note">(${it.note})</span>` : ""
            }</li>`
        )
        .join("");
      const tipe = o.order_type || "Makan di Tempat";
      return `
        <div class="order-card ${isSelected ? "selected" : ""}" onclick="selectHistoryOrder('${o.id}')">
          <div class="order-card-head">
            <div>
              <div class="ord-id">#${o.id}</div>
              <div class="ord-sub">${o.created_at}</div>
            </div>
            <span class="status-pill ${badgeCls}">${o.status}</span>
          </div>
          <ul class="ord-items">${itemsHtml}</ul>
          <div class="order-card-foot">
            <strong>Total: ${rp(o.total_price)}</strong>
            <span class="ord-sub">${tipe}${o.table_no && o.table_no !== "-" ? ` &bull; Meja ${o.table_no}` : ""}</span>
          </div>
        </div>
      `;
    })
    .join("");

  const activeOrder = filtered.find((o) => o.id === state.selectedHistoryId) || filtered[0];
  renderHistoryDetail(activeOrder);
}

window.selectHistoryOrder = function (orderId) {
  state.selectedHistoryId = orderId;
  renderHistoryList();
};

function renderHistoryDetail(order) {
  const idBadge = document.getElementById("detailOrderId");
  const bodyEl = document.getElementById("historyDetailBody");
  const footEl = document.getElementById("historyDetailFoot");

  if (!order) {
    idBadge.textContent = "-";
    bodyEl.innerHTML = `<div class="empty-cart-state">Pilih salah satu kartu pesanan di samping untuk melihat rincian lengkap.</div>`;
    footEl.innerHTML = `<button type="button" class="btn-checkout" onclick="switchView('menu')">Buat Pesanan Baru</button>`;
    return;
  }

  const badgeCls = "st-" + order.status.split(" ")[0];
  idBadge.textContent = `#${order.id}`;

  const rowsHtml = order.items
    .map(
      (it) => `
      <div class="cart-row">
        <div class="cart-thumb"><img src="${getImg(it)}" alt="${it.menu_name}" /></div>
        <div class="cart-meta">
          <div class="cart-item-name">${it.menu_name}</div>
          <div class="cart-item-price">${rp(it.price)} &times; ${it.qty} &bull; <b>${rp(it.subtotal)}</b></div>
          ${it.note ? `<div class="ord-note" style="margin-top:3px;">Catatan: ${it.note}</div>` : ""}
        </div>
      </div>`
    )
    .join("");

  bodyEl.innerHTML = `
    <div class="detail-meta-block">
      <div class="detail-kv"><span>Status</span><span class="status-pill ${badgeCls}">${order.status}</span></div>
      <div class="detail-kv"><span>Waktu Pesan</span><b class="tnum">${order.created_at}</b></div>
      <div class="detail-kv"><span>Tipe Layanan</span><b>${order.order_type || "Makan di Tempat"}</b></div>
      <div class="detail-kv"><span>Nomor Meja</span><b class="tnum">${order.table_no || "-"}</b></div>
    </div>
    ${rowsHtml}
  `;

  const cancelBtn =
    order.status === "Menunggu"
      ? `<button type="button" class="btn-coral" style="width:100%;padding:11px;font-size:14px;margin-bottom:8px;" onclick="cancelOrder('${order.id}')">Batalkan &amp; Kembalikan Stok</button>`
      : "";

  footEl.innerHTML = `
    <div class="pay-row pay-total tnum">
      <span>Total Transaksi</span>
      <strong>${rp(order.total_price)}</strong>
    </div>
    ${cancelBtn}
    <button type="button" class="btn-checkout" onclick="switchView('menu')">Pesan Menu Lagi</button>
  `;
}

window.cancelOrder = async function (orderId) {
  try {
    const res = await api(`/api/orders/${orderId}/cancel`, { method: "POST" });
    showToast(res.message);
    await refreshAll();
  } catch (err) {
    showToast(err.message, "err");
  }
};

// ============================================================================
// HALAMAN 3: KELOLA ADMIN (KHUSUS ADMIN)
// ============================================================================

function renderAdminTables() {
  if (state.user?.role !== "admin") return;

  document.getElementById("adminMenuTable").innerHTML = state.menu
    .map(
      (m) => `
      <tr>
        <td>
          <div class="td-menu">
            <img src="${getImg(m)}" alt="${m.name}" />
            <div><b>${m.name}</b><br><span class="ord-sub">${m.id}</span></div>
          </div>
        </td>
        <td>${m.category}</td>
        <td>${rp(m.price)}</td>
        <td><b>${m.stock}</b></td>
        <td>
          <div class="act-group">
            <button class="btn-soft btn-mini" onclick="editMenu('${m.id}')">Ubah</button>
            <button class="btn-coral btn-mini" onclick="deleteMenu('${m.id}')">Hapus</button>
          </div>
        </td>
      </tr>`
    )
    .join("");

  document.getElementById("adminCustomerTable").innerHTML = state.customers
    .map(
      (c) => `
      <tr>
        <td><code>${c.id}</code></td>
        <td><b>${c.name}</b></td>
        <td>${c.nim}</td>
        <td>${c.phone}</td>
        <td>
          <div class="act-group">
            <button class="btn-soft btn-mini" onclick="editCustomer('${c.id}')">Ubah</button>
            <button class="btn-coral btn-mini" onclick="deleteCustomer('${c.id}')">Hapus</button>
          </div>
        </td>
      </tr>`
    )
    .join("");

  const filterVal = document.getElementById("adminOrderFilter").value;
  const filtered = state.orders.filter((o) => filterVal === "Semua" || o.status === filterVal);

  document.getElementById("adminOrderTable").innerHTML =
    filtered
      .map((o) => {
        const badgeCls = "st-" + o.status.split(" ")[0];
        const itemsText = o.items.map((i) => `${i.qty}x ${i.menu_name}`).join(", ");
        let nextBtns = "";
        if (o.status === "Menunggu") {
          nextBtns = `<button class="btn-forest btn-mini" onclick="setOrderStatus('${o.id}', 'Diproses')">Proses</button>
                      <button class="btn-coral btn-mini" onclick="cancelOrder('${o.id}')">Batal</button>`;
        } else if (o.status === "Diproses") {
          nextBtns = `<button class="btn-forest btn-mini" onclick="setOrderStatus('${o.id}', 'Siap Diambil')">Siap</button>`;
        } else if (o.status === "Siap Diambil") {
          nextBtns = `<button class="btn-soft btn-mini" onclick="setOrderStatus('${o.id}', 'Selesai')">Selesai</button>`;
        }
        return `
          <tr>
            <td><b>${o.id}</b><br><span class="ord-sub">${o.created_at}</span></td>
            <td>${o.customer_name}</td>
            <td>${o.order_type || "Makan di Tempat"}<br><span class="ord-sub">Meja: ${o.table_no || "-"}</span></td>
            <td>${itemsText}</td>
            <td><b>${rp(o.total_price)}</b></td>
            <td><span class="status-pill ${badgeCls}">${o.status}</span></td>
            <td>
              <div class="act-group">
                ${nextBtns}
                <button class="btn-soft btn-mini" onclick="deleteOrder('${o.id}')">Hapus</button>
              </div>
            </td>
          </tr>`;
      })
      .join("") || `<tr><td colspan="7" style="text-align:center;color:#64748b;">Tidak ada pesanan.</td></tr>`;

  // Ringkasan antrean di panel kanan tab Data Pesanan
  const sumEl = document.getElementById("adminOrderSummary");
  if (sumEl) {
    const counts = { Menunggu: 0, Diproses: 0, "Siap Diambil": 0, Selesai: 0, Dibatalkan: 0 };
    let omzet = 0;
    state.orders.forEach((o) => {
      if (counts[o.status] !== undefined) counts[o.status] += 1;
      if (o.status !== "Dibatalkan") omzet += o.total_price;
    });
    sumEl.innerHTML = `
      <div class="admin-summary-row"><span>Total Pesanan</span><strong>${state.orders.length}</strong></div>
      <div class="admin-summary-row"><span>Menunggu</span><strong>${counts["Menunggu"]}</strong></div>
      <div class="admin-summary-row"><span>Diproses</span><strong>${counts["Diproses"]}</strong></div>
      <div class="admin-summary-row"><span>Siap Diambil</span><strong>${counts["Siap Diambil"]}</strong></div>
      <div class="admin-summary-row"><span>Selesai</span><strong>${counts["Selesai"]}</strong></div>
      <div class="admin-summary-row"><span>Dibatalkan</span><strong>${counts["Dibatalkan"]}</strong></div>
      <div class="admin-summary-row"><span>Total Omzet Aktif</span><strong>${rp(omzet)}</strong></div>
    `;
  }
}

// Aksi CRUD Admin
window.editMenu = function (id) {
  const m = state.menu.find((x) => x.id === id);
  if (!m) return;
  document.getElementById("menuEditId").value = m.id;
  document.getElementById("menuName").value = m.name;
  document.getElementById("menuCategory").value = m.category;
  document.getElementById("menuPrice").value = m.price;
  document.getElementById("menuStock").value = m.stock;
  document.getElementById("menuFormTitle").textContent = `Ubah Menu (${m.id})`;
  document.getElementById("menuCancelEdit").classList.remove("hidden");
};

function resetMenuForm() {
  document.getElementById("menuForm").reset();
  document.getElementById("menuEditId").value = "";
  document.getElementById("menuFormTitle").textContent = "Tambah Menu Baru";
  document.getElementById("menuCancelEdit").classList.add("hidden");
}

window.deleteMenu = async function (id) {
  if (!confirm(`Hapus menu ${id}?`)) return;
  try {
    await api(`/api/menu/${id}`, { method: "DELETE" });
    delete state.cart[id];
    showToast("Menu berhasil dihapus");
    await refreshAll();
  } catch (err) {
    showToast(err.message, "err");
  }
};

window.editCustomer = function (id) {
  const c = state.customers.find((x) => x.id === id);
  if (!c) return;
  document.getElementById("customerEditId").value = c.id;
  document.getElementById("customerName").value = c.name;
  document.getElementById("customerNim").value = c.nim;
  document.getElementById("customerPhone").value = c.phone;
  document.getElementById("customerFormTitle").textContent = `Ubah Pelanggan (${c.id})`;
  document.getElementById("customerCancelEdit").classList.remove("hidden");
};

function resetCustomerForm() {
  document.getElementById("customerForm").reset();
  document.getElementById("customerEditId").value = "";
  document.getElementById("customerFormTitle").textContent = "Tambah Pelanggan";
  document.getElementById("customerCancelEdit").classList.add("hidden");
}

window.deleteCustomer = async function (id) {
  if (!confirm(`Hapus pelanggan ${id}?`)) return;
  try {
    await api(`/api/customers/${id}`, { method: "DELETE" });
    showToast("Pelanggan berhasil dihapus");
    await refreshAll();
  } catch (err) {
    showToast(err.message, "err");
  }
};

window.setOrderStatus = async function (id, status) {
  try {
    await api(`/api/orders/${id}`, { method: "PUT", body: JSON.stringify({ status }) });
    showToast(`Status pesanan ${id} diubah ke '${status}'`);
    await refreshAll();
  } catch (err) {
    showToast(err.message, "err");
  }
};

window.deleteOrder = async function (id) {
  if (!confirm(`Hapus data pesanan ${id}?`)) return;
  try {
    await api(`/api/orders/${id}`, { method: "DELETE" });
    showToast("Pesanan berhasil dihapus");
    await refreshAll();
  } catch (err) {
    showToast(err.message, "err");
  }
};

// ============================================================================
// EVENT LISTENERS & INISIALISASI
// ============================================================================

document.querySelectorAll(".pill-nav").forEach((btn) => {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
});

document.querySelectorAll(".seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll(".seg-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tab);
    });
    document.querySelectorAll(".admin-panel").forEach((p) => p.classList.remove("active"));
    document.getElementById(`admin-tab-${tab}`).classList.add("active");
  });
});

document.getElementById("historySearch").addEventListener("input", (e) => {
  state.historyQuery = e.target.value;
  renderHistoryList();
});

document.querySelectorAll(".auth-tab").forEach((btn) => {
  btn.addEventListener("click", () => setAuthMode(btn.dataset.mode));
});

document.getElementById("openAuthBtn").addEventListener("click", () => openAuthModal("login"));
document.getElementById("closeAuthBtn").addEventListener("click", closeAuthModal);
document.getElementById("authModal").addEventListener("click", (e) => {
  if (e.target.id === "authModal") closeAuthModal();
});

document.getElementById("logoutBtn").addEventListener("click", async () => {
  try {
    await api("/api/auth/logout", { method: "POST" });
  } catch { }
  clearSession();
  showToast("Berhasil keluar dari akun");
  await refreshAll();
});

document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const res = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        identifier: document.getElementById("loginIdentifier").value.trim(),
        password: document.getElementById("loginPassword").value,
      }),
    });
    const pending = state.pendingAction;
    saveSession(res.token, res.user);
    document.getElementById("loginForm").reset();
    closeAuthModal();
    showToast(`Halo, ${res.user.name}!`);
    await refreshAll();
    if (pending === "orders") switchView("orders");
    if (pending === "checkout") showToast("Silakan klik 'Proses Pesanan Sekarang' untuk konfirmasi.");
  } catch (err) {
    showToast(err.message, "err");
  }
});

document.getElementById("registerForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const res = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: document.getElementById("regName").value.trim(),
        nim: document.getElementById("regNim").value.trim(),
        phone: document.getElementById("regPhone").value.trim(),
        password: document.getElementById("regPassword").value,
      }),
    });
    const pending = state.pendingAction;
    saveSession(res.token, res.user);
    document.getElementById("registerForm").reset();
    closeAuthModal();
    showToast(`Akun berhasil dibuat! Selamat datang, ${res.user.name}`);
    await refreshAll();
    if (pending === "orders") switchView("orders");
    if (pending === "checkout") showToast("Akun siap! Klik 'Proses Pesanan Sekarang' untuk memesan.");
  } catch (err) {
    showToast(err.message, "err");
  }
});

document.querySelectorAll(".toggle-opt").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".toggle-opt").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.orderType = btn.dataset.type;
    const tbl = document.getElementById("tableInput");
    if (state.orderType === "Bawa Pulang") {
      tbl.value = "-";
      tbl.disabled = true;
    } else {
      tbl.disabled = false;
      if (tbl.value === "-") tbl.value = "B1";
    }
  });
});

document.getElementById("menuSearch").addEventListener("input", (e) => {
  state.searchQuery = e.target.value;
  renderMenuGrid();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "/" && document.activeElement.tagName !== "INPUT") {
    e.preventDefault();
    document.getElementById("menuSearch").focus();
  }
  if (e.key === "Escape") closeAuthModal();
});

document.getElementById("clearCartBtn").addEventListener("click", () => {
  if (!Object.keys(state.cart).length) return;
  state.cart = {};
  renderMenuGrid();
  renderCart();
  showToast("Keranjang dikosongkan");
});

document.getElementById("checkoutBtn").addEventListener("click", handleCheckout);
document.getElementById("historyCustomer").addEventListener("change", loadCustomerHistory);
document.getElementById("adminOrderFilter").addEventListener("change", renderAdminTables);
document.getElementById("menuCancelEdit").addEventListener("click", resetMenuForm);
document.getElementById("customerCancelEdit").addEventListener("click", resetCustomerForm);

document.getElementById("menuForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const editId = document.getElementById("menuEditId").value;
  const payload = {
    name: document.getElementById("menuName").value.trim(),
    category: document.getElementById("menuCategory").value,
    price: Number(document.getElementById("menuPrice").value),
    stock: Number(document.getElementById("menuStock").value),
  };
  try {
    if (editId) {
      await api(`/api/menu/${editId}`, { method: "PUT", body: JSON.stringify(payload) });
      showToast(`Menu ${editId} berhasil diperbarui`);
    } else {
      await api("/api/menu", { method: "POST", body: JSON.stringify(payload) });
      showToast("Menu baru berhasil ditambahkan");
    }
    resetMenuForm();
    await refreshAll();
  } catch (err) {
    showToast(err.message, "err");
  }
});

document.getElementById("customerForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const editId = document.getElementById("customerEditId").value;
  const payload = {
    name: document.getElementById("customerName").value.trim(),
    nim: document.getElementById("customerNim").value.trim(),
    phone: document.getElementById("customerPhone").value.trim(),
  };
  try {
    if (editId) {
      await api(`/api/customers/${editId}`, { method: "PUT", body: JSON.stringify(payload) });
      showToast(`Pelanggan ${editId} berhasil diperbarui`);
    } else {
      await api("/api/customers", { method: "POST", body: JSON.stringify(payload) });
      showToast("Pelanggan baru berhasil ditambahkan");
    }
    resetCustomerForm();
    await refreshAll();
  } catch (err) {
    showToast(err.message, "err");
  }
});

(async function init() {
  setLiveDate();
  await restoreSession();
  await refreshAll();
  const initialView = new URLSearchParams(window.location.search).get("view") || window.location.hash.replace("#", "");
  if (initialView === "team") {
    switchView("team");
  }
})();
