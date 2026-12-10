/**
 * @file uploadRoutes.js
 * @module Route (Định tuyến Express)
 * @apiGroup Cụm API Tải lên & Phục vụ Tệp Ảnh (`/api/upload`, `/api/admin/upload`, `/api/uploads/:filename`)
 *
 * Vai trò:
 * - Xử lý tải ảnh lên máy chủ cho cả Khách hàng (avatar) và Quản trị viên (ảnh sản phẩm, banner, bài viết, danh mục).
 * - Cung cấp endpoint đọc ảnh an toàn theo tên tệp UUID, ngăn chặn tấn công Path Traversal (`../`)
 *   và ép header `X-Content-Type-Options: nosniff`.
 * - Gắn vào `server.js` dưới tiền tố `/api`.
 */
const express = require('express');
const fs = require('fs');
const path = require('path');
const { protect, protectAdmin, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');
const { upload, UPLOAD_DIR } = require('../middlewares/uploadMiddleware');

const router = express.Router();

/**
 * Handler dùng chung sau khi Multer lưu ảnh thành công vào `UPLOAD_DIR`.
 * Trả về tên tệp và đường dẫn URL nội bộ để Front-end lưu vào DB.
 */
function handleUploadedImage(req, res) {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'Vui lòng chọn tệp ảnh cần tải lên',
    });
  }

  return res.status(201).json({
    success: true,
    message: 'Tải ảnh lên thành công',
    data: {
      filename: req.file.filename,
      url: `/api/uploads/${req.file.filename}`,
    },
  });
}

/**
 * POST /api/upload (Upload 1 ảnh cho phiên khách hàng)
 * Quyền: Customer | Middleware: protect, verifyCsrf, upload.single('image')
 */
router.post('/upload', protect, verifyCsrf, upload.single('image'), handleUploadedImage);

/**
 * POST /api/admin/upload (Upload 1 ảnh cho phiên Quản trị viên)
 * Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf, upload.single('image')
 */
router.post(
  '/admin/upload',
  protectAdmin,
  requireAdmin,
  verifyCsrf,
  upload.single('image'),
  handleUploadedImage
);

/**
 * GET /api/uploads/:filename (Trả ảnh an toàn, chống Path Traversal)
 * Quyền: Public | Middleware: Không (kiểm tra chặt chẽ định dạng UUID + thư mục gốc `UPLOAD_DIR`)
 */
router.get('/uploads/:filename', (req, res) => {
  const rawName = String(req.params.filename || '');
  // Chỉ chấp nhận tên tệp chuẩn UUID v4 + phần mở rộng ảnh hợp lệ
  const validNamePattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$/i;

  if (!validNamePattern.test(rawName)) {
    return res.status(400).json({
      success: false,
      message: 'Tên tệp không hợp lệ',
    });
  }

  // Chuẩn hóa tên tệp và xác minh đường dẫn sau resolve vẫn nằm bên trong UPLOAD_DIR
  const safeName = path.basename(rawName);
  const resolved = path.resolve(UPLOAD_DIR, safeName);

  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
    return res.status(400).json({
      success: false,
      message: 'Đường dẫn tệp không hợp lệ',
    });
  }

  if (!fs.existsSync(resolved)) {
    return res.status(404).json({
      success: false,
      message: 'Không tìm thấy tệp ảnh',
    });
  }

  // Ngăn trình duyệt tự đoán MIME type khác với nội dung ảnh
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.sendFile(resolved);
});

module.exports = router;
