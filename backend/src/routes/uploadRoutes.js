const express = require('express');
const fs = require('fs');
const path = require('path');
const { protect, protectAdmin, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');
const { upload, UPLOAD_DIR } = require('../middlewares/uploadMiddleware');

const router = express.Router();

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
 */
router.post('/upload', protect, verifyCsrf, upload.single('image'), handleUploadedImage);

/**
 * POST /api/admin/upload (Upload 1 ảnh cho phiên Quản trị viên)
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
 */
router.get('/uploads/:filename', (req, res) => {
  const rawName = String(req.params.filename || '');
  const validNamePattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$/i;

  if (!validNamePattern.test(rawName)) {
    return res.status(400).json({
      success: false,
      message: 'Tên tệp không hợp lệ',
    });
  }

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

  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.sendFile(resolved);
});

module.exports = router;
