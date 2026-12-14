import hashlib
import os
import secrets
from datetime import datetime
from pathlib import Path
from typing import List, Optional
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# ==============================================================================
# TWELVE-FACTOR APP (FACTOR III: CONFIG) — MUAT VARIABEL LINGKUNGAN (.env)
# ==============================================================================
load_dotenv(dotenv_path=Path(__file__).resolve().parent / ".env")

APP_NAME = os.getenv("APP_NAME", "KantinKu API")
APP_ENV = os.getenv("APP_ENV", "development")
APP_VERSION = os.getenv("APP_VERSION", "2.1.0")
APP_HOST = os.getenv("APP_HOST", "0.0.0.0")
APP_PORT = int(os.getenv("APP_PORT", "8000"))
CORS_ORIGINS_RAW = os.getenv("CORS_ORIGINS", "*")
CORS_ORIGINS = [o.strip() for o in CORS_ORIGINS_RAW.split(",") if o.strip()] or ["*"]
SECRET_SALT = os.getenv("SECRET_SALT", "kantinku_salt")
ADMIN_USERNAME = os.getenv("ADMIN_USERNAME", "admin")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "admin123")
DEFAULT_CUSTOMER_PASSWORD = os.getenv("DEFAULT_CUSTOMER_PASSWORD", "123456")

app = FastAPI(
    title=APP_NAME,
    description="Backend REST API Aplikasi Pemesanan Kantin dengan Auth, RBAC & Twelve-Factor Config (Penyimpanan In-Memory JSON/Dictionary tanpa Database)",
    version=APP_VERSION,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==============================================================================
# UTILITAS HASH & PENYIMPANAN DATA HARDCODED (TANPA DATABASE - PYTHON DICT)
# ==============================================================================

VALID_STATUSES = ["Menunggu", "Diproses", "Siap Diambil", "Selesai", "Dibatalkan"]

def hash_pw(raw: str) -> str:
    return hashlib.sha256(f"{SECRET_SALT}::{raw}".encode("utf-8")).hexdigest()

def safe_customer(c: dict) -> dict:
    return {k: v for k, v in c.items() if k != "password_hash"}

def get_initial_data():
    admins = {
        ADMIN_USERNAME: {
            "id": "ADMIN-001",
            "username": ADMIN_USERNAME,
            "name": "Staf Kantin (Admin)",
            "role": "admin",
            "password_hash": hash_pw(ADMIN_PASSWORD),
        }
    }

    customers = {
        "CUST-001": {
            "id": "CUST-001",
            "name": "Gianluigi Andreas Putra Butarbutar",
            "nim": "103112430245",
            "phone": "081234567001",
            "password_hash": hash_pw(DEFAULT_CUSTOMER_PASSWORD),
        },
        "CUST-002": {
            "id": "CUST-002",
            "name": "Jeky Sebayang",
            "nim": "103112430160",
            "phone": "081234567002",
            "password_hash": hash_pw(DEFAULT_CUSTOMER_PASSWORD),
        },
        "CUST-003": {
            "id": "CUST-003",
            "name": "Denna Wahyu Setyobudi",
            "nim": "103112430206",
            "phone": "081234567003",
            "password_hash": hash_pw(DEFAULT_CUSTOMER_PASSWORD),
        },
        "CUST-004": {
            "id": "CUST-004",
            "name": "Eikel Prinst Sukatendel",
            "nim": "103112430232",
            "phone": "081234567004",
            "password_hash": hash_pw(DEFAULT_CUSTOMER_PASSWORD),
        },
    }

    menu_items = {
        "MENU-001": {
            "id": "MENU-001",
            "name": "Nasi Ayam Geprek",
            "category": "Makanan",
            "price": 15000,
            "stock": 12,
            "image": "assets/nasi-geprek.png",
        },
        "MENU-002": {
            "id": "MENU-002",
            "name": "Mie Goreng Spesial",
            "category": "Makanan",
            "price": 12000,
            "stock": 8,
            "image": "assets/mie-goreng.png",
        },
        "MENU-003": {
            "id": "MENU-003",
            "name": "Soto Ayam Kampus",
            "category": "Makanan",
            "price": 14000,
            "stock": 10,
            "image": "assets/soto-ayam.png",
        },
        "MENU-004": {
            "id": "MENU-004",
            "name": "Es Teh Manis",
            "category": "Minuman",
            "price": 5000,
            "stock": 20,
            "image": "assets/es-teh.png",
        },
        "MENU-005": {
            "id": "MENU-005",
            "name": "Es Kopi Susu",
            "category": "Minuman",
            "price": 10000,
            "stock": 9,
            "image": "assets/es-kopi.png",
        },
        "MENU-006": {
            "id": "MENU-006",
            "name": "Risoles Mayo",
            "category": "Camilan",
            "price": 6000,
            "stock": 4,
            "image": "assets/risoles-mayo.png",
        },
    }

    orders = {
        "ORD-001": {
            "id": "ORD-001",
            "customer_id": "CUST-001",
            "order_type": "Makan di Tempat",
            "table_no": "B1",
            "items": [
                {"menu_id": "MENU-001", "menu_name": "Nasi Ayam Geprek", "price": 15000, "qty": 1, "subtotal": 15000, "note": "Sambal sedang", "image": "assets/nasi-geprek.png"},
                {"menu_id": "MENU-004", "menu_name": "Es Teh Manis", "price": 5000, "qty": 1, "subtotal": 5000, "note": "Sedikit gula", "image": "assets/es-teh.png"},
            ],
            "total_price": 20000,
            "status": "Selesai",
            "created_at": "2026-12-14 10:30",
        },
        "ORD-002": {
            "id": "ORD-002",
            "customer_id": "CUST-002",
            "order_type": "Bawa Pulang",
            "table_no": "-",
            "items": [
                {"menu_id": "MENU-002", "menu_name": "Mie Goreng Spesial", "price": 12000, "qty": 1, "subtotal": 12000, "note": "Telur setengah matang", "image": "assets/mie-goreng.png"},
                {"menu_id": "MENU-005", "menu_name": "Es Kopi Susu", "price": 10000, "qty": 1, "subtotal": 10000, "note": "Es normal", "image": "assets/es-kopi.png"},
            ],
            "total_price": 22000,
            "status": "Siap Diambil",
            "created_at": "2026-12-14 11:45",
        },
    }
    return admins, customers, menu_items, orders

admins_db, customers_db, menu_items_db, orders_db = get_initial_data()
sessions_db: dict[str, dict] = {}
counters = {"CUST": 4, "MENU": 6, "ORD": 2}

def next_id(prefix: str) -> str:
    counters[prefix] += 1
    return f"{prefix}-{counters[prefix]:03d}"

def reset_data():
    global admins_db, customers_db, menu_items_db, orders_db, sessions_db
    admins_db, customers_db, menu_items_db, orders_db = get_initial_data()
    sessions_db = {}
    counters["CUST"] = 4
    counters["MENU"] = 6
    counters["ORD"] = 2

def create_session(user_info: dict) -> str:
    token = secrets.token_hex(24)
    sessions_db[token] = user_info
    return token

def extract_token(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.split()
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1]
    return None

def require_auth(authorization: Optional[str] = Header(None)) -> dict:
    token = extract_token(authorization)
    if not token or token not in sessions_db:
        raise HTTPException(status_code=401, detail="Silakan login terlebih dahulu")
    return sessions_db[token]

def require_admin(user: dict = Depends(require_auth)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Akses ditolak: khusus Staf Kantin (Admin)")
    return user

# ==============================================================================
# SKEMA VALIDASI REQUEST (PYDANTIC)
# ==============================================================================

class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2)
    nim: str = Field(..., min_length=4)
    phone: str = Field(..., min_length=8)
    password: str = Field(..., min_length=4)

class LoginRequest(BaseModel):
    identifier: str = Field(..., min_length=2)  # NIM pelanggan atau 'admin'
    password: str = Field(..., min_length=4)

class CustomerCreate(BaseModel):
    name: str = Field(..., min_length=2)
    nim: str = Field(..., min_length=4)
    phone: str = Field(..., min_length=8)
    password: Optional[str] = Field("123456", min_length=4)

class CustomerUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2)
    nim: Optional[str] = Field(None, min_length=4)
    phone: Optional[str] = Field(None, min_length=8)

class MenuItemCreate(BaseModel):
    name: str = Field(..., min_length=2)
    category: str = Field(..., min_length=2)
    price: int = Field(..., gt=0)
    stock: int = Field(..., ge=0)
    image: Optional[str] = None

class MenuItemUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2)
    category: Optional[str] = Field(None, min_length=2)
    price: Optional[int] = Field(None, gt=0)
    stock: Optional[int] = Field(None, ge=0)
    image: Optional[str] = None

class OrderItemInput(BaseModel):
    menu_id: str
    qty: int = Field(..., gt=0)
    note: Optional[str] = ""

class CheckoutRequest(BaseModel):
    customer_id: Optional[str] = None  # Otomatis diisi dari sesi jika login sebagai customer
    order_type: str = "Makan di Tempat"
    table_no: str = "B1"
    items: List[OrderItemInput] = Field(..., min_length=1)

class OrderDirectCreate(BaseModel):
    customer_id: str
    items: List[dict]
    total_price: int = Field(..., ge=0)
    status: str = "Menunggu"

class OrderUpdate(BaseModel):
    status: str

# ==============================================================================
# HEALTH CHECK (PUBLIC - Untuk Monitoring & AWS Load Balancer)
# ==============================================================================

@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": APP_NAME,
        "environment": APP_ENV,
        "version": APP_VERSION,
        "storage": "In-Memory JSON/Dictionary (No Database)",
        "counts": {
            "customers": len(customers_db),
            "menu_items": len(menu_items_db),
            "orders": len(orders_db),
        },
        "next_order_id": f"ORD-{counters['ORD'] + 1:03d}",
    }

# ==============================================================================
# AUTENTIKASI: REGISTER, LOGIN, ME, LOGOUT (IN-MEMORY DICT)
# ==============================================================================

@app.post("/api/auth/register", status_code=201)
def register_customer(payload: RegisterRequest):
    nim_clean = payload.nim.strip()
    if nim_clean.lower() == "admin":
        raise HTTPException(status_code=400, detail="NIM tidak boleh menggunakan kata 'admin'")
    if any(c["nim"].lower() == nim_clean.lower() for c in customers_db.values()):
        raise HTTPException(status_code=409, detail="NIM sudah terdaftar, silakan langsung login")

    cid = next_id("CUST")
    record = {
        "id": cid,
        "name": payload.name.strip(),
        "nim": nim_clean,
        "phone": payload.phone.strip(),
        "password_hash": hash_pw(payload.password),
    }
    customers_db[cid] = record

    user_info = {
        "id": cid,
        "name": record["name"],
        "nim": record["nim"],
        "phone": record["phone"],
        "role": "customer",
    }
    token = create_session(user_info)
    return {"message": "Registrasi berhasil", "token": token, "user": user_info}

@app.post("/api/auth/login")
def login(payload: LoginRequest):
    ident = payload.identifier.strip()
    pw_hash = hash_pw(payload.password)

    # 1. Cek akun Admin
    admin = admins_db.get(ident.lower())
    if admin and admin["password_hash"] == pw_hash:
        user_info = {
            "id": admin["id"],
            "name": admin["name"],
            "username": admin["username"],
            "role": "admin",
        }
        token = create_session(user_info)
        return {"message": "Login Admin berhasil", "token": token, "user": user_info}

    # 2. Cek akun Pelanggan berdasarkan NIM
    for c in customers_db.values():
        if c["nim"].lower() == ident.lower() and c["password_hash"] == pw_hash:
            user_info = {
                "id": c["id"],
                "name": c["name"],
                "nim": c["nim"],
                "phone": c["phone"],
                "role": "customer",
            }
            token = create_session(user_info)
            return {"message": "Login berhasil", "token": token, "user": user_info}

    raise HTTPException(status_code=401, detail="NIM/Username atau password salah")

@app.get("/api/auth/me")
def get_me(user: dict = Depends(require_auth)):
    return {"user": user}

@app.post("/api/auth/logout")
def logout(authorization: Optional[str] = Header(None)):
    token = extract_token(authorization)
    if token and token in sessions_db:
        sessions_db.pop(token)
    return {"message": "Berhasil keluar"}

# ==============================================================================
# 1. CRUD ENTITAS CUSTOMER (KHUSUS ADMIN)
# ==============================================================================

@app.get("/api/customers")
def list_customers(_: dict = Depends(require_admin)):
    return [safe_customer(c) for c in customers_db.values()]

@app.get("/api/customers/{customer_id}")
def get_customer(customer_id: str, user: dict = Depends(require_auth)):
    if user["role"] != "admin" and user["id"] != customer_id:
        raise HTTPException(status_code=403, detail="Tidak memiliki izin melihat data pelanggan lain")
    customer = customers_db.get(customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="Pelanggan tidak ditemukan")
    return safe_customer(customer)

@app.post("/api/customers", status_code=201)
def create_customer(payload: CustomerCreate, _: dict = Depends(require_admin)):
    if any(c["nim"].lower() == payload.nim.strip().lower() for c in customers_db.values()):
        raise HTTPException(status_code=409, detail="NIM sudah digunakan")
    cid = next_id("CUST")
    record = {
        "id": cid,
        "name": payload.name.strip(),
        "nim": payload.nim.strip(),
        "phone": payload.phone.strip(),
        "password_hash": hash_pw(payload.password or "123456"),
    }
    customers_db[cid] = record
    return safe_customer(record)

@app.put("/api/customers/{customer_id}")
def update_customer(customer_id: str, payload: CustomerUpdate, _: dict = Depends(require_admin)):
    customer = customers_db.get(customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="Pelanggan tidak ditemukan")
    for k, v in payload.model_dump(exclude_none=True).items():
        customer[k] = v.strip() if isinstance(v, str) else v
    return safe_customer(customer)

@app.delete("/api/customers/{customer_id}")
def delete_customer(customer_id: str, _: dict = Depends(require_admin)):
    if customer_id not in customers_db:
        raise HTTPException(status_code=404, detail="Pelanggan tidak ditemukan")
    deleted = customers_db.pop(customer_id)
    return {"message": "Pelanggan berhasil dihapus", "deleted": safe_customer(deleted)}

# ==============================================================================
# 2. CRUD ENTITAS MENU ITEM (READ PUBLIC UNTUK GUEST, WRITE KHUSUS ADMIN)
# ==============================================================================

@app.get("/api/menu")
def list_menu(category: Optional[str] = None, search: Optional[str] = None):
    items = list(menu_items_db.values())
    if category and category != "Semua":
        items = [m for m in items if m["category"].lower() == category.lower()]
    if search:
        q = search.lower()
        items = [m for m in items if q in m["name"].lower() or q in m["category"].lower()]
    return items

@app.get("/api/menu/{menu_id}")
def get_menu_item(menu_id: str):
    item = menu_items_db.get(menu_id)
    if not item:
        raise HTTPException(status_code=404, detail="Menu tidak ditemukan")
    return item

@app.post("/api/menu", status_code=201)
def create_menu_item(payload: MenuItemCreate, _: dict = Depends(require_admin)):
    mid = next_id("MENU")
    record = {"id": mid, **payload.model_dump()}
    menu_items_db[mid] = record
    return record

@app.put("/api/menu/{menu_id}")
def update_menu_item(menu_id: str, payload: MenuItemUpdate, _: dict = Depends(require_admin)):
    item = menu_items_db.get(menu_id)
    if not item:
        raise HTTPException(status_code=404, detail="Menu tidak ditemukan")
    for k, v in payload.model_dump(exclude_none=True).items():
        item[k] = v
    return item

@app.delete("/api/menu/{menu_id}")
def delete_menu_item(menu_id: str, _: dict = Depends(require_admin)):
    if menu_id not in menu_items_db:
        raise HTTPException(status_code=404, detail="Menu tidak ditemukan")
    deleted = menu_items_db.pop(menu_id)
    return {"message": "Menu berhasil dihapus", "deleted": deleted}

# ==============================================================================
# 3. CRUD ENTITAS ORDER (KHUSUS ADMIN)
# ==============================================================================

@app.get("/api/orders")
def list_orders(status: Optional[str] = None, _: dict = Depends(require_admin)):
    result = []
    for o in reversed(list(orders_db.values())):
        if status and status != "Semua" and o["status"] != status:
            continue
        cust = customers_db.get(o["customer_id"])
        result.append({
            **o,
            "customer_name": cust["name"] if cust else "(Pelanggan Dihapus)",
        })
    return result

@app.get("/api/orders/{order_id}")
def get_order(order_id: str, user: dict = Depends(require_auth)):
    order = orders_db.get(order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Pesanan tidak ditemukan")
    if user["role"] != "admin" and order["customer_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Tidak memiliki izin melihat pesanan orang lain")
    cust = customers_db.get(order["customer_id"])
    return {**order, "customer_name": cust["name"] if cust else "(Pelanggan Dihapus)"}

@app.post("/api/orders", status_code=201)
def create_order_direct(payload: OrderDirectCreate, _: dict = Depends(require_admin)):
    if payload.status not in VALID_STATUSES:
        raise HTTPException(status_code=400, detail=f"Status tidak valid. Pilih: {VALID_STATUSES}")
    oid = next_id("ORD")
    record = {
        "id": oid,
        "customer_id": payload.customer_id,
        "order_type": "Makan di Tempat",
        "table_no": "-",
        "items": payload.items,
        "total_price": payload.total_price,
        "status": payload.status,
        "created_at": datetime.now().strftime("%Y-%m-%d %H:%M"),
    }
    orders_db[oid] = record
    return record

@app.put("/api/orders/{order_id}")
def update_order_status(order_id: str, payload: OrderUpdate, _: dict = Depends(require_admin)):
    order = orders_db.get(order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Pesanan tidak ditemukan")
    if payload.status not in VALID_STATUSES:
        raise HTTPException(status_code=400, detail=f"Status tidak valid. Pilih: {VALID_STATUSES}")
    order["status"] = payload.status
    return order

@app.delete("/api/orders/{order_id}")
def delete_order(order_id: str, _: dict = Depends(require_admin)):
    if order_id not in orders_db:
        raise HTTPException(status_code=404, detail="Pesanan tidak ditemukan")
    deleted = orders_db.pop(order_id)
    return {"message": "Pesanan berhasil dihapus", "deleted": deleted}

# ==============================================================================
# 4. FITUR BACKEND MULTI-ENTITAS (>= 2 ENTITAS, WAJIB LOGIN)
# ==============================================================================

# Fitur Multi-Entitas 1: Checkout (Customer + MenuItem + Order)
@app.post("/api/orders/checkout", status_code=201)
def checkout_order(payload: CheckoutRequest, user: dict = Depends(require_auth)):
    # Pelanggan hanya boleh checkout untuk akunnya sendiri; Admin boleh pilih customer_id
    target_cid = user["id"] if user["role"] == "customer" else (payload.customer_id or "")
    customer = customers_db.get(target_cid)
    if not customer:
        raise HTTPException(status_code=404, detail="Pelanggan tidak terdaftar")

    merged_qty: dict[str, int] = {}
    merged_notes: dict[str, str] = {}
    for entry in payload.items:
        merged_qty[entry.menu_id] = merged_qty.get(entry.menu_id, 0) + entry.qty
        if entry.note:
            merged_notes[entry.menu_id] = entry.note

    order_items = []
    total_price = 0
    for mid, qty in merged_qty.items():
        menu = menu_items_db.get(mid)
        if not menu:
            raise HTTPException(status_code=404, detail=f"Menu {mid} tidak ditemukan")
        if menu["stock"] < qty:
            raise HTTPException(
                status_code=400,
                detail=f"Stok '{menu['name']}' tidak cukup (tersisa {menu['stock']}, diminta {qty})",
            )
        subtotal = menu["price"] * qty
        total_price += subtotal
        order_items.append({
            "menu_id": mid,
            "menu_name": menu["name"],
            "price": menu["price"],
            "qty": qty,
            "subtotal": subtotal,
            "note": merged_notes.get(mid, ""),
            "image": menu.get("image") or "",
        })

    for mid, qty in merged_qty.items():
        menu_items_db[mid]["stock"] -= qty

    oid = next_id("ORD")
    order_record = {
        "id": oid,
        "customer_id": customer["id"],
        "order_type": payload.order_type or "Makan di Tempat",
        "table_no": payload.table_no or "-",
        "items": order_items,
        "total_price": total_price,
        "status": "Menunggu",
        "created_at": datetime.now().strftime("%Y-%m-%d %H:%M"),
    }
    orders_db[oid] = order_record
    return {**order_record, "customer_name": customer["name"]}


# Fitur Multi-Entitas 2: Batalkan Pesanan & Restock (Order + MenuItem)
@app.post("/api/orders/{order_id}/cancel")
def cancel_order_and_restock(order_id: str, user: dict = Depends(require_auth)):
    order = orders_db.get(order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Pesanan tidak ditemukan")
    if user["role"] != "admin" and order["customer_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Anda hanya dapat membatalkan pesanan milik sendiri")
    if order["status"] != "Menunggu":
        raise HTTPException(
            status_code=400,
            detail=f"Hanya pesanan berstatus 'Menunggu' yang dapat dibatalkan (status saat ini: '{order['status']}')",
        )

    restocked = []
    for item in order["items"]:
        menu = menu_items_db.get(item["menu_id"])
        if menu:
            menu["stock"] += item["qty"]
            restocked.append({"menu_id": menu["id"], "name": menu["name"], "new_stock": menu["stock"]})

    order["status"] = "Dibatalkan"
    return {
        "message": "Pesanan dibatalkan dan stok menu telah dikembalikan",
        "order": order,
        "restocked_items": restocked,
    }


# Fitur Multi-Entitas 3: Riwayat Pesanan Pelanggan (Customer + Order + MenuItem)
@app.get("/api/customers/{customer_id}/orders")
def get_customer_order_history(customer_id: str, user: dict = Depends(require_auth)):
    if user["role"] != "admin" and user["id"] != customer_id:
        raise HTTPException(status_code=403, detail="Anda hanya dapat melihat riwayat pesanan milik sendiri")
    customer = customers_db.get(customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="Pelanggan tidak ditemukan")

    cust_orders = []
    total_spent = 0
    for o in reversed(list(orders_db.values())):
        if o["customer_id"] != customer_id:
            continue
        enriched_items = []
        for it in o["items"]:
            live_menu = menu_items_db.get(it["menu_id"])
            enriched_items.append({
                **it,
                "current_stock": live_menu["stock"] if live_menu else 0,
                "category": live_menu["category"] if live_menu else "-",
            })
        if o["status"] != "Dibatalkan":
            total_spent += o["total_price"]
        cust_orders.append({**o, "items": enriched_items})

    return {
        "customer": safe_customer(customer),
        "total_orders": len(cust_orders),
        "total_spent": total_spent,
        "orders": cust_orders,
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host=APP_HOST, port=APP_PORT, reload=(APP_ENV == "development"))
