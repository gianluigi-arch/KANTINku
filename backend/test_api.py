from fastapi.testclient import TestClient
from app import app, reset_data

client = TestClient(app)


def auth_hdr(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def run_all_tests():
    reset_data()

    # 1. Guest (tanpa login): boleh akses health & lihat menu, DILARANG checkout atau akses admin
    assert client.get("/api/health").status_code == 200
    assert len(client.get("/api/menu").json()) == 6
    assert client.post("/api/orders/checkout", json={"items": [{"menu_id": "MENU-001", "qty": 1}]}).status_code == 401
    assert client.get("/api/customers").status_code == 401
    assert client.post("/api/menu", json={"name": "Hack", "category": "Makanan", "price": 1000, "stock": 1}).status_code == 401

    # 2. Register pelanggan baru (auto-login)
    r = client.post("/api/auth/register", json={
        "name": "Siti Rahma",
        "nim": "103112438888",
        "phone": "081288887777",
        "password": "rahasia123",
    })
    assert r.status_code == 201
    cust_token = r.json()["token"]
    cust_id = r.json()["user"]["id"]
    assert r.json()["user"]["role"] == "customer"

    # Duplicate NIM ditolak
    assert client.post("/api/auth/register", json={
        "name": "Duplikat",
        "nim": "103112438888",
        "phone": "081200001111",
        "password": "abcd",
    }).status_code == 409

    # 3. Customer DILARANG akses endpoint Admin CRUD (403 Forbidden) & tidak boleh intip riwayat orang lain
    assert client.get("/api/customers", headers=auth_hdr(cust_token)).status_code == 403
    assert client.post("/api/menu", json={"name": "Hack", "category": "Makanan", "price": 1000, "stock": 1}, headers=auth_hdr(cust_token)).status_code == 403
    assert client.get("/api/orders", headers=auth_hdr(cust_token)).status_code == 403
    assert client.get("/api/customers/CUST-001/orders", headers=auth_hdr(cust_token)).status_code == 403

    # 4. Customer Checkout (Multi-Entity 1) -> stok berkurang
    stock_before = client.get("/api/menu/MENU-001").json()["stock"]
    r = client.post("/api/orders/checkout", json={
        "order_type": "Makan di Tempat",
        "table_no": "A4",
        "items": [{"menu_id": "MENU-001", "qty": 2}, {"menu_id": "MENU-004", "qty": 1}],
    }, headers=auth_hdr(cust_token))
    assert r.status_code == 201
    order = r.json()
    oid = order["id"]
    assert order["customer_id"] == cust_id
    assert order["total_price"] == 35000
    assert client.get("/api/menu/MENU-001").json()["stock"] == stock_before - 2

    # 5. Customer lihat riwayat sendiri (Multi-Entity 3) & Batalkan + Restock (Multi-Entity 2)
    hist = client.get(f"/api/customers/{cust_id}/orders", headers=auth_hdr(cust_token)).json()
    assert hist["total_orders"] == 1
    assert client.post(f"/api/orders/{oid}/cancel", headers=auth_hdr(cust_token)).status_code == 200
    assert client.get("/api/menu/MENU-001").json()["stock"] == stock_before
    # Double cancel ditolak
    assert client.post(f"/api/orders/{oid}/cancel", headers=auth_hdr(cust_token)).status_code == 400

    # 6. Login sebagai Admin & uji full CRUD Customer, MenuItem, Order
    r_adm = client.post("/api/auth/login", json={"identifier": "admin", "password": "admin123"})
    assert r_adm.status_code == 200
    adm_token = r_adm.json()["token"]
    assert r_adm.json()["user"]["role"] == "admin"

    # Admin CRUD Customer
    r = client.post("/api/customers", json={"name": "Budi", "nim": "103112439999", "phone": "081299998888"}, headers=auth_hdr(adm_token))
    assert r.status_code == 201
    cid = r.json()["id"]
    assert client.put(f"/api/customers/{cid}", json={"name": "Budi Updated"}, headers=auth_hdr(adm_token)).json()["name"] == "Budi Updated"
    assert client.delete(f"/api/customers/{cid}", headers=auth_hdr(adm_token)).status_code == 200

    # Admin CRUD MenuItem
    r = client.post("/api/menu", json={"name": "Jus Alpukat", "category": "Minuman", "price": 12000, "stock": 10}, headers=auth_hdr(adm_token))
    assert r.status_code == 201
    mid = r.json()["id"]
    assert client.put(f"/api/menu/{mid}", json={"price": 13000}, headers=auth_hdr(adm_token)).json()["price"] == 13000
    assert client.delete(f"/api/menu/{mid}", headers=auth_hdr(adm_token)).status_code == 200

    # Admin CRUD Order
    assert client.put(f"/api/orders/{oid}", json={"status": "Selesai"}, headers=auth_hdr(adm_token)).json()["status"] == "Selesai"
    assert client.delete(f"/api/orders/{oid}", headers=auth_hdr(adm_token)).status_code == 200

    # 7. Logout invalidates token
    assert client.post("/api/auth/logout", headers=auth_hdr(cust_token)).status_code == 200
    assert client.get("/api/auth/me", headers=auth_hdr(cust_token)).status_code == 401

    print("ALL 7 AUTH + RBAC + CRUD + MULTI-ENTITY TEST SUITES PASSED!")


if __name__ == "__main__":
    run_all_tests()
