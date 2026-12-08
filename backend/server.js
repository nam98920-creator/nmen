require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const connectDB = require('./src/config/db');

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

// Chặn phương thức TRACE và gắn các header bảo mật cơ bản
app.use((req, res, next) => {
  if (req.method === 'TRACE') {
    return res.status(405).json({ success: false, message: 'Phương thức HTTP không được hỗ trợ' });
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});

// Không cho trình duyệt lưu cache đối với các endpoint nhạy cảm
app.use(['/api/auth', '/api/profile', '/api/orders', '/api/admin'], (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Cấu hình CORS chỉ cho phép origin của Front-end Next.js
const allowedOrigins = (process.env.FRONTEND_URL || 'http://127.0.0.1:3000,http://localhost:3000')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const err = new Error('Origin không được phép truy cập theo chính sách CORS');
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Kiểm tra trạng thái hoạt động của máy chủ & MongoDB
app.get('/api/health', (req, res) => {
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

// Xử lý 404 cho các route không tồn tại
app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: 'Không tìm thấy đường dẫn API yêu cầu',
  });
});

// Xử lý lỗi tập trung (không lộ stack trace ra phản hồi)
app.use((err, req, res, next) => {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      success: false,
      message: 'Kích thước ảnh tải lên vượt quá giới hạn tối đa 5MB',
    });
  }

  if (err && err.name === 'MulterError') {
    return res.status(400).json({
      success: false,
      message: 'Lỗi tải tệp lên: ' + err.message,
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Dữ liệu JSON gửi lên không đúng định dạng',
    });
  }

  if (err && err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Dữ liệu đầu vào không hợp lệ',
    });
  }

  if (err && err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'Dữ liệu bị trùng lặp với bản ghi đã tồn tại trong hệ thống',
    });
  }

  const statusCode = (err && err.statusCode) || 500;
  if (statusCode >= 500) {
    console.error('Lỗi hệ thống:', (err && err.message) || err);
  }

  return res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? 'Đã xảy ra lỗi hệ thống, vui lòng thử lại sau' : err.message,
  });
});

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
