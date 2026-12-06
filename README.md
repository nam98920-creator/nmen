# NMEN — Website Bán Hàng Thời Trang Nam (Đồ án Tốt nghiệp)

> **Sinh viên thực hiện:** Nguyễn Văn Nam – Mã SV: `2210900046` – Lớp: `K22 CNTT 2`  
> **Giảng viên hướng dẫn:** ThS. Lê Trọng Nhất  
> **Kiến trúc:** Front-end Next.js (`frontend/`) + Back-end Node.js/Express (`backend/`) + MongoDB (`nmen_db`, 14 Collections).

---

## Hướng dẫn chạy Back-end cục bộ

### 1. Bật MongoDB cục bộ trên `127.0.0.1:27017`
Nếu dịch vụ hệ thống `mongod` chưa bật, chạy với thư mục dữ liệu nội bộ:

```bash
mkdir -p backend/.mongodb-data
mongod --dbpath backend/.mongodb-data --bind_ip 127.0.0.1 --port 27017
```

### 2. Cài đặt thư viện & cấu hình `.env`
```bash
cd backend
cp .env.example .env
# Mở .env và đặt JWT_SECRET là chuỗi ngẫu nhiên bảo mật
npm install
```

### 3. Khởi tạo dữ liệu mẫu (14 Collections)
```bash
cd backend
npm run seed
```

### 4. Khởi động máy chủ Back-end (`http://127.0.0.1:5000`)
```bash
cd backend
npm run dev
```

Kiểm tra nhanh máy chủ: mở `http://127.0.0.1:5000/api/health`.

---

## Hướng dẫn chạy Front-end cục bộ (Next.js)

Mở một cửa sổ terminal mới (giữ nguyên MongoDB và Back-end đang chạy):

```bash
cd frontend
npm install
npm run dev
```

Truy cập website tại:
- **Trang Khách hàng (Storefront):** `http://127.0.0.1:3000`
- **Trang Quản trị (Admin Dashboard):** `http://127.0.0.1:3000/admin` (đăng nhập bằng `admin@nmen.vn`)

> Ghi chú: `frontend/next.config.mjs` đã cấu hình sẵn `rewrites` chuyển tiếp `/api/*` sang `http://127.0.0.1:5000/api/*` nên Cookie đăng nhập, CSRF và ảnh upload hoạt động đồng bộ ngay trên cùng origin `http://127.0.0.1:3000`.

---

## Tài khoản thử nghiệm (sau khi chạy `npm run seed`)
| Vai trò | Email | Mật khẩu | Ghi chú |
| :--- | :--- | :--- | :--- |
| Quản trị viên (Admin) | `admin@nmen.vn` | `Nmen@2026` | Toàn quyền `/api/admin/*` |
| Khách hàng | `khachhang@nmen.vn` | `Nmen@2026` | Có sẵn đơn hàng hoàn thành & Wishlist |
| Khách hàng | `nam.nguyen@email.com` | `Nmen@2026` | Có đơn hàng chờ xác nhận (`pending`) |
| Tài khoản bị khóa | `son.le@email.com` | `Nmen@2026` | Dùng để kiểm thử khóa tài khoản (`403`) |
