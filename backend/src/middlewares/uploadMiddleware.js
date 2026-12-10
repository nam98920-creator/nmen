/**
 * @file uploadMiddleware.js
 * @module Middleware (Tải lên Tệp Ảnh An toàn với Multer)
 *
 * Vai trò:
 * - Cấu hình lưu trữ tệp ảnh tải lên vào thư mục `backend/uploads` (`UPLOAD_DIR`).
 * - Kiểm soát chặt chẽ loại tệp (MIME type + đuôi mở rộng ảnh), giới hạn dung lượng tối đa 5MB,
 *   và đổi tên tệp thành UUID v4 ngẫu nhiên nhằm chống Path Traversal & ghi đè tệp hệ thống.
 * - Được sử dụng bởi `uploadRoutes.js` (`/api/upload`, `/api/admin/upload`).
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

// Đường dẫn tuyệt đối tới thư mục lưu ảnh upload (`backend/uploads`)
const UPLOAD_DIR = path.resolve(__dirname, '../../uploads');
// Tự động tạo thư mục `uploads` nếu chưa tồn tại khi khởi động ứng dụng
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Danh sách trắng (whitelist) ánh xạ MIME type sang phần mở rộng tệp an toàn
const ALLOWED_EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

// Cấu hình nơi lưu và cách đặt tên tệp trên đĩa bằng Multer diskStorage
const storage = multer.diskStorage({
  // Lưu tệp vào đúng thư mục UPLOAD_DIR cố định
  destination(req, file, cb) {
    cb(null, UPLOAD_DIR);
  },
  // Không sử dụng `originalname` từ client; sinh tên mới bằng `crypto.randomUUID()` để chống Path Traversal & trùng tên
  filename(req, file, cb) {
    const ext = ALLOWED_EXTENSIONS[file.mimetype] || '.jpg';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

/**
 * Bộ lọc kiểm tra cả MIME type (`file.mimetype`) lẫn phần mở rộng của tên tệp gốc.
 * Từ chối mọi tệp không phải ảnh JPG, JPEG, PNG hoặc WEBP với mã lỗi 400.
 */
function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const allowedExts = ['.jpg', '.jpeg', '.png', '.webp'];

  if (!ALLOWED_EXTENSIONS[file.mimetype] || !allowedExts.includes(ext)) {
    const err = new Error('Chỉ cho phép tải lên ảnh định dạng JPG, JPEG, PNG hoặc WEBP');
    err.statusCode = 400;
    return cb(err);
  }

  cb(null, true);
}

// Khởi tạo instance Multer với cấu hình storage, bộ lọc ảnh và giới hạn kích thước 5MB
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // Tối đa 5MB
  },
});

module.exports = { upload, UPLOAD_DIR };
