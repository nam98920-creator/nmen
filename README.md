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
- **Trang Khách hàng (Storefront):** `http://127.0.0.1:3000` (đăng nhập khách hàng tại `/login`)
- **Trang Quản trị (Admin Dashboard):** `http://127.0.0.1:3000/admin` (cổng đăng nhập quản trị riêng tại `http://127.0.0.1:3000/admin/login`, dùng tài khoản `admin@nmen.vn`)

> Ghi chú:
> - `frontend/next.config.mjs` đã cấu hình sẵn `rewrites` chuyển tiếp `/api/*` sang `http://127.0.0.1:5000/api/*` nên Cookie đăng nhập, CSRF và ảnh upload hoạt động đồng bộ ngay trên cùng origin `http://127.0.0.1:3000`.
> - Hệ thống tách biệt hoàn toàn phiên đăng nhập giữa Khách hàng (`nmen_token`, `Path=/`) và Quản trị viên (`nmen_admin_token`, `Path=/api/admin`). Admin không thể đăng nhập ở `/login`, Khách hàng không thể đăng nhập ở `/admin/login`, và có thể mở song song 2 tab đăng nhập cả hai vai trò cùng lúc trên cùng một trình duyệt.

---

## Tài khoản thử nghiệm (sau khi chạy `npm run seed`)
| Vai trò | Cổng đăng nhập | Email | Mật khẩu | Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| Quản trị viên (Admin) | `/admin/login` | `admin@nmen.vn` | `Nmen@2026` | Toàn quyền `/api/admin/*` |
| Khách hàng | `/login` | `khachhang@nmen.vn` | `Nmen@2026` | Có sẵn đơn hàng hoàn thành & Wishlist |
| Khách hàng | `/login` | `nam.nguyen@email.com` | `Nmen@2026` | Có đơn hàng chờ xác nhận (`pending`) |
| Tài khoản bị khóa | `/login` | `son.le@email.com` | `Nmen@2026` | Dùng để kiểm thử khóa tài khoản (`403`) |
