# KantinKu — Aplikasi Pemesanan Menu Kantin

Proyek aplikasi web **Kelompok Mondar Mandir (IF-12-07)** untuk mata kuliah *Komputasi Awan dan Terdistribusi* (Universitas Telkom Purwokerto).

## Arsitektur & Spesifikasi
- **Frontend:** HTML, CSS, Vanilla JavaScript (`frontend/`) — gaya POS *warm-cream & forest-green* lengkap dengan logo vektor khusus (`assets/logo-kantinku.svg`) dan 6 foto produk studio.
- **Backend:** Python FastAPI (`backend/app.py`) — REST API + dokumentasi interaktif otomatis di `/docs`.
- **Penyimpanan Data:** Tanpa database — seluruh data (termasuk akun & sesi login) disimpan hardcoded menggunakan struktur **Python Dictionary / JSON** di memori backend.
- **Role & Autentikasi (RBAC):**
  - **Pengunjung (Guest):** Bebas melihat katalog menu, filter kategori, mencari menu, dan mengisi keranjang tanpa akun.
  - **Pelanggan (Register / Login via NIM):** Wajib login/daftar saat checkout, dapat melihat riwayat pesanan pribadi, dan membatalkan pesanan berstatus `Menunggu`. Akun demo: `103112430245` / `123456`.
  - **Staf Kantin (Admin):** Login menggunakan `admin` / `admin123` untuk membuka tab **Admin CRUD** (kelola penuh `MenuItem`, `Customer`, dan `Order` + proteksi token backend).
- **3 Entitas (CRUD Lengkap):** `Customer`, `MenuItem`, `Order`.
- **3 Fitur Backend Multi-Entitas:**
  1. `POST /api/orders/checkout` (`Customer` + `MenuItem` + `Order`) — validasi pelanggan & stok, hitung total harga, kurangi stok, buat pesanan.
  2. `POST /api/orders/{id}/cancel` (`Order` + `MenuItem`) — batalkan pesanan berstatus `Menunggu` & kembalikan stok otomatis.
  3. `GET /api/customers/{id}/orders` (`Customer` + `Order` + `MenuItem`) — riwayat pesanan lengkap beserta ringkasan belanja pelanggan.

---

## Penerapan 3 Prinsip Twelve-Factor App (Tugas 13 — SaaS)
1. **Factor I — Codebase:** Satu basis kode terpusat pada repositori GitHub (`https://github.com/gianluigi-arch/KANTINku`) dilengkapi `.gitignore` agar berkas rahasia (`.env`), cache Python (`__pycache__/`), dan `node_modules/` tidak terlacak.
2. **Factor II — Dependencies:**
   - **Back-end (Python):** Seluruh pustaka dideklarasikan secara eksplisit dengan versi terkunci (*pinned*) di `backend/requirements.txt` (`fastapi==0.168.0`, `uvicorn[standard]==0.57.0`, `pydantic==2.14.4`, `python-dotenv==1.2.4`, `httpx==0.29.0`) dan dijalankan di dalam *virtual environment* (`python -m venv .venv`).
   - **Front-end (JavaScript):** Metadata proyek, skrip pengembangan, dan dependensi dideklarasikan pada `frontend/package.json`.
3. **Factor III — Config (Development Configuration):**
   - **Back-end:** Parameter lingkungan (`APP_ENV`, `APP_HOST`, `APP_PORT`, `CORS_ORIGINS`, `SECRET_SALT`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`) dimuat dari berkas `.env` (template di `backend/.env.example`) melalui `python-dotenv` dan `os.getenv()`.
   - **Front-end:** Parameter lingkungan (`APP_ENV`, `API_BASE_URL`, `ENABLE_DEMO_FALLBACK`, `APP_VERSION`) dipisahkan pada `frontend/config.js` (template di `frontend/config.example.js` & `frontend/.env.example`) sehingga pergantian lingkungan *development* ↔ *production* (Vercel: https://kantinku-tan.vercel.app) tidak memerlukan perubahan pada logika `app.js`.

---

## Cara Menjalankan di Komputer Lokal

### 1. Jalankan Backend (Terminal 1)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
copy .env.example .env
pip install -r requirements.txt
python app.py
```
- Backend aktif di: `http://localhost:8000`
- Dokumentasi interaktif Swagger UI (untuk demo/uji API): `http://localhost:8000/docs`

### 2. Jalankan Frontend (Terminal 2)
```bash
cd frontend
python -m http.server 5500
```
- Buka di browser: `http://localhost:5500`

### 3. Menjalankan Uji Otomatis API
```bash
cd backend
python test_api.py
```

---

## Panduan Singkat Deploy ke AWS (Untuk Tugas Berikutnya)

### A. Deploy Backend di AWS EC2 (Ubuntu / Amazon Linux)
1. Buat instance **EC2** (misal `t2.micro` / `t3.micro` Free Tier).
2. Buka **Inbound Rules** pada Security Group:
   - `SSH (22)` untuk akses terminal
   - `Custom TCP (8000)` dari `0.0.0.0/0` untuk API Backend
3. Upload folder `backend/` ke EC2 (via `scp` atau `git clone`), lalu jalankan:
   ```bash
   sudo apt update && sudo apt install -y python3-pip
   cd backend
   pip3 install -r requirements.txt
   nohup python3 -m uvicorn app:app --host 0.0.0.0 --port 8000 &
   ```
4. Cek health endpoint di browser: `http://<PUBLIC_IP_EC2>:8000/api/health`

### B. Deploy Frontend di AWS S3 Static Website (atau EC2 / Amplify)
1. Edit baris pertama `frontend/app.js`, ubah URL backend ke Public IP EC2:
   ```javascript
   const API_BASE = window.KANTINKU_API_URL || "http://<PUBLIC_IP_EC2>:8000";
   ```
2. Upload file `index.html`, `styles.css`, dan `app.js` ke **AWS S3 Bucket** yang sudah diaktifkan fitur **Static website hosting** (atau jalankan di port `80` EC2 / AWS Amplify).
