/**
 * @file server.js
 * @module EntryPoint (Back-end Express Server)
 * @description Điểm khởi chạy chính của máy chủ Back-end NMEN (Node.js + Express + MongoDB).
 * Chịu trách nhiệm cấu hình các tầng Middleware bảo mật, CORS, parse JSON/Cookie,
 * kiểm tra sức khỏe hệ thống (Health Check), gắn 12 cụm RESTful API Route,
 * xử lý 404 và bắt lỗi tập trung (Centralized Error Handler).
 *
 * Luồng xử lý Request tổng quát:
 *   Request -> Security Headers & Chặn TRACE -> Cache-Control no-store (route nhạy cảm)
 *           -> CORS Whitelist -> express.json(1mb) -> cookieParser
 *           -> Health Check / 12 cụm API Routes -> 404 Handler -> Error Handler
 *
 * Hàm chính:
 * - startServer(): Kết nối MongoDB qua connectDB() và khởi động HTTP server.
 */

// Nạp các biến môi trường từ tệp .env trước khi khởi tạo cấu hình ứng dụng
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const connectDB = require('./src/config/db');

// Import 12 cụm router tương ứng với các phân hệ nghiệp vụ của hệ thống NMEN
const authRoutes = require('./src/routes/authRoutes');
const adminAuthRoutes = require('./src/routes/adminAuthRoutes');
const userRoutes = require('./src/routes/userRoutes');
const categoryRoutes = require('./src/routes/categoryRoutes');
const productRoutes = require('./src/routes/productRoutes');
const voucherRoutes = require('./src/routes/voucherRoutes');
const orderRoutes = require('./src/routes/orderRoutes');
const reviewRoutes = require('./src/routes/reviewRoutes');
const wishlistRoutes = require('./src/routes/wishlistRoutes');
const contentRoutes = require('./src/routes/contentRoutes');
const statisticRoutes = require('./src/routes/statisticRoutes');
const uploadRoutes = require('./src/routes/uploadRoutes');

// TODO(security): Hướng phát triển bảo mật nâng cao cho sản phẩm thực tế:
// - Bổ sung OAuth2/OpenID Connect và xác thực 2 lớp (MFA).
// - Áp dụng Rate Limiting phân tầng (express-rate-limit) cho API đăng nhập/đặt hàng.
// - Tích hợp kiểm tra magic-bytes và quét mã độc cho tệp upload lưu trên S3/R2 riêng biệt.
// - Kích hoạt HTTPS + tiền tố Cookie `__Host-` và xác thực mTLS cho kết nối MongoDB.

const app = express();
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT) || 5000;

// TẦNG 1: Security Headers & chặn phương thức HTTP TRACE (phòng chống XST / MIME sniffing / Clickjacking)
// Chặn phương thức TRACE và gắn các header bảo mật cơ bản
app.use((req, res, next) => {
  if (req.method === 'TRACE') {
    return res.status(405).json({ success: false, message: 'Phương thức HTTP không được hỗ trợ' });
  }
  // Ngăn trình duyệt tự đoán kiểu MIME ngoài Content-Type khai báo
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Ngăn nhúng API/nội dung vào thẻ <iframe> (chống Clickjacking)
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});

// TẦNG 2: Chính sách Cache-Control 'no-store' cho các nhóm endpoint nhạy cảm và dữ liệu giá/tồn kho động
// Không cho trình duyệt/proxy lưu cache đối với dữ liệu tài khoản, đơn hàng, quản trị và giá sản phẩm
app.use(
  ['/api/auth', '/api/profile', '/api/orders', '/api/admin', '/api/products', '/api/wishlist'],
  (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  }
);

// TẦNG 3: Cấu hình CORS Whitelist — chỉ cho phép các origin Front-end hợp lệ kèm HttpOnly Cookie & CSRF header
// Cấu hình CORS chỉ cho phép origin của Front-end Next.js
const allowedOrigins = (process.env.FRONTEND_URL || 'http://127.0.0.1:3000,http://localhost:3000')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Cho phép request không có Origin (curl/Postman/server-side) hoặc nằm trong danh sách allowedOrigins
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const err = new Error('Origin không được phép truy cập theo chính sách CORS');
      err.statusCode = 403;
      return callback(err);
    },
    // Bắt buộc bật credentials: true để trình duyệt gửi kèm HttpOnly Cookie (JWT & CSRF)
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    // Cho phép header X-CSRF-Token phục vụ cơ chế Double-Submit Cookie CSRF
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
  })
);

// TẦNG 4: Parse JSON body (giới hạn 1MB chống payload quá lớn/DoS) và đọc Cookie từ request
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// TẦNG 5: Health Check Endpoint — giám sát trạng thái hoạt động của máy chủ & kết nối MongoDB
// Kiểm tra trạng thái hoạt động của máy chủ & MongoDB
app.get('/api/health', (req, res) => {
  // readyState === 1 nghĩa là Mongoose đã kết nối thành công tới MongoDB
  const dbReady = mongoose.connection.readyState === 1;
  return res.json({
    success: true,
    message: 'Máy chủ Back-end NMEN đang hoạt động ổn định',
    data: {
      service: 'nmen-backend',
      db: dbReady ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    },
  });
});

// TẦNG 6: Mount toàn bộ 12 cụm route API (Auth Khách, Auth Admin, Users, Categories, Products, Vouchers, Orders, Reviews, Wishlist, Content, Statistics, Upload)
// Gắn toàn bộ 10 cụm RESTful API + Auth Admin + Upload
app.use('/api/auth', authRoutes);
app.use('/api', adminAuthRoutes);
app.use('/api', userRoutes);
app.use('/api', categoryRoutes);
app.use('/api', productRoutes);
app.use('/api', voucherRoutes);
app.use('/api', orderRoutes);
app.use('/api', reviewRoutes);
app.use('/api', wishlistRoutes);
app.use('/api', contentRoutes);
app.use('/api', statisticRoutes);
app.use('/api', uploadRoutes);

// TẦNG 7: Bộ xử lý 404 cho các đường dẫn API không khớp với bất kỳ route nào ở trên
// Xử lý 404 cho các route không tồn tại
app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: 'Không tìm thấy đường dẫn API yêu cầu',
  });
});

// TẦNG 8: Bộ xử lý lỗi tập trung (Centralized Error Handler) — chuẩn hóa mã lỗi và không làm lộ stack trace ra client
// Xử lý lỗi tập trung (không lộ stack trace ra phản hồi)
app.use((err, req, res, next) => {
  // Lỗi vượt quá giới hạn kích thước tệp upload từ Multer (413 Payload Too Large)
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      success: false,
      message: 'Kích thước ảnh tải lên vượt quá giới hạn tối đa 5MB',
    });
  }

  // Các lỗi khác phát sinh từ Multer (sai field, sai loại tệp...)
  if (err && err.name === 'MulterError') {
    return res.status(400).json({
      success: false,
      message: 'Lỗi tải tệp lên: ' + err.message,
    });
  }

  // Lỗi cú pháp JSON không hợp lệ do express.json() ném ra
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Dữ liệu JSON gửi lên không đúng định dạng',
    });
  }

  // Lỗi ràng buộc dữ liệu (Schema Validation) từ Mongoose
  if (err && err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Dữ liệu đầu vào không hợp lệ',
    });
  }

  // Lỗi trùng khóa duy nhất (Unique Index) trong MongoDB (ví dụ: trùng email, slug, mã voucher)
  if (err && err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'Dữ liệu bị trùng lặp với bản ghi đã tồn tại trong hệ thống',
    });
  }

  // Các lỗi nghiệp vụ có gắn statusCode riêng hoặc mặc định 500 Internal Server Error
  const statusCode = (err && err.statusCode) || 500;
  if (statusCode >= 500) {
    // Chỉ ghi log chi tiết ở phía server, tuyệt đối không trả stack trace về client
    console.error('Lỗi hệ thống:', (err && err.message) || err);
  }

  return res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? 'Đã xảy ra lỗi hệ thống, vui lòng thử lại sau' : err.message,
  });
});

/**
 * Khởi động máy chủ Back-end: kết nối MongoDB trước, sau đó mới mở cổng lắng nghe HTTP.
 * Nếu kết nối CSDL thất bại sẽ dừng tiến trình với mã thoát 1.
 */
async function startServer() {
  try {
    await connectDB();
    app.listen(PORT, HOST, () => {
      console.log(`NMEN Back-end Server đang chạy tại http://${HOST}:${PORT}`);
    });
  } catch (error) {
    console.error('Không thể khởi động máy chủ Back-end:', error.message);
    process.exit(1);
  }
}

startServer();
