/**
 * @file authMiddleware.js
 * @module Middleware (Xác thực & Bảo mật phiên HTTP)
 *
 * Vai trò:
 * - Quản lý khóa bí mật ký/xác minh JWT (`getJwtSecret`).
 * - Xác thực phiên Khách hàng Storefront (`protect`, `optionalAuth`) qua HttpOnly Cookie `nmen_token`.
 * - Xác thực phiên Quản trị viên độc lập (`protectAdmin`) qua HttpOnly Cookie `nmen_admin_token` (Path=/api/admin).
 * - Chống tấn công giả mạo yêu cầu liên trang CSRF (`verifyCsrf`) theo mô hình Double Submit Cookie
 *   kết hợp so sánh thời gian hằng số (`crypto.timingSafeEqual`).
 */
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Khóa tạm thời sinh ngẫu nhiên trong bộ nhớ chỉ dùng khi chạy môi trường dev chưa đặt JWT_SECRET
let devFallbackSecret = null;

/**
 * Lấy JWT_SECRET từ biến môi trường; không dùng chuỗi tĩnh mặc định trong mã nguồn.
 * - Ở môi trường production: bắt buộc phải cấu hình `JWT_SECRET`, nếu thiếu sẽ ném lỗi ngay.
 * - Ở môi trường dev: sinh chuỗi 32 byte ngẫu nhiên (64 ký tự hex) một lần duy nhất cho phiên chạy hiện tại.
 */
function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.trim()) {
    return secret.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Thiếu biến môi trường JWT_SECRET ở chế độ production');
  }
  if (!devFallbackSecret) {
    devFallbackSecret = crypto.randomBytes(32).toString('hex');
    console.warn('Cảnh báo: Chưa cấu hình JWT_SECRET, đang dùng khóa tạm thời cho phiên dev.');
  }
  return devFallbackSecret;
}

/**
 * Xác thực người dùng Storefront dựa trên JWT lưu trong HttpOnly Cookie `nmen_token`.
 * Luồng xử lý:
 * 1. Đọc cookie `nmen_token` (trình duyệt tự đính kèm, JS phía client không đọc được nhờ cờ HttpOnly).
 * 2. Xác minh chữ ký JWT với thuật toán cố định `HS256` (chống tấn công hạ cấp/đổi thuật toán `none`).
 * 3. Từ chối nếu token có `scope === 'admin'` để tách biệt hoàn toàn phiên Khách hàng và Admin.
 * 4. Truy vấn User từ MongoDB để kiểm tra tài khoản còn tồn tại và chưa bị khóa (`status === 'locked'`).
 * 5. Gắn document người dùng vào `req.user` rồi chuyển sang middleware/controller tiếp theo.
 */
async function protect(req, res, next) {
  try {
    // Bước 1: Kiểm tra sự tồn tại và kiểu chuỗi của cookie phiên Storefront
    const token = req.cookies && req.cookies.nmen_token;
    if (!token || typeof token !== 'string') {
      return res.status(401).json({
        success: false,
        message: 'Vui lòng đăng nhập để tiếp tục',
      });
    }

    // Bước 2: Giải mã và xác thực chữ ký JWT bằng thuật toán HS256
    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    // Bước 3: Không cho phép dùng token phạm vi admin để gọi API khách hàng
    if (decoded.scope === 'admin') {
      return res.status(401).json({
        success: false,
        message: 'Phiên đăng nhập không hợp lệ cho trang khách hàng',
      });
    }

    // Bước 4: Lấy bản ghi User mới nhất từ DB để kiểm tra trạng thái hoạt động
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản không tồn tại hoặc phiên đã hết hạn',
      });
    }

    // Chặn người dùng đã bị khóa tài khoản
    if (user.status === 'locked') {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản của bạn đã bị khóa, vui lòng liên hệ Quản trị viên',
      });
    }

    // Bước 5: Lưu thông tin người dùng vào `req.user` cho controller sử dụng
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn',
    });
  }
}

/**
 * Xác thực Quản trị viên độc lập dựa trên HttpOnly Cookie `nmen_admin_token` (Path=/api/admin).
 * Luồng xử lý:
 * 1. Đọc cookie `nmen_admin_token` (chỉ trình duyệt gửi tới các đường dẫn `/api/admin/*`).
 * 2. Xác minh chữ ký JWT với `HS256` và bắt buộc `decoded.scope === 'admin'`.
 * 3. Truy vấn User từ MongoDB, kiểm tra tồn tại, không bị khóa (`locked`), và phải có `role === 'admin'`.
 * 4. Gắn vào `req.user` trước khi đi tiếp tới `requireAdmin` và controller.
 */
async function protectAdmin(req, res, next) {
  try {
    // Bước 1: Kiểm tra cookie phiên Quản trị viên
    const token = req.cookies && req.cookies.nmen_admin_token;
    if (!token || typeof token !== 'string') {
      return res.status(401).json({
        success: false,
        message: 'Vui lòng đăng nhập cổng Quản trị viên để tiếp tục',
      });
    }

    // Bước 2: Giải mã JWT và bắt buộc phạm vi token phải là 'admin'
    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    if (decoded.scope !== 'admin') {
      return res.status(401).json({
        success: false,
        message: 'Phiên quản trị không hợp lệ',
      });
    }

    // Bước 3: Kiểm tra tài khoản thực tế trong DB (tránh trường hợp đã bị hạ quyền hoặc khóa)
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản quản trị không tồn tại hoặc phiên đã hết hạn',
      });
    }

    if (user.status === 'locked') {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản quản trị đã bị khóa',
      });
    }

    if (user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Bạn không có quyền truy cập chức năng quản trị',
      });
    }

    // Bước 4: Gắn tài khoản admin vào request
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Phiên quản trị không hợp lệ hoặc đã hết hạn',
    });
  }
}

/**
 * Gắn thông tin người dùng Storefront nếu đã đăng nhập, ngược lại gán req.user = null.
 * Dùng cho các endpoint công khai có thể liên kết người dùng nếu đang đăng nhập (ví dụ: gửi liên hệ `/api/contacts`).
 */
async function optionalAuth(req, res, next) {
  try {
    const token = req.cookies && req.cookies.nmen_token;
    if (!token || typeof token !== 'string') {
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    if (decoded.scope === 'admin') {
      req.user = null;
      return next();
    }

    const user = await User.findById(decoded.id);
    // Chỉ gắn user nếu tài khoản tồn tại và đang ở trạng thái 'active'
    req.user = user && user.status === 'active' ? user : null;
  } catch (error) {
    req.user = null;
  }
  next();
}

/**
 * Kiểm tra CSRF Double Submit Cookie cho các phương thức thay đổi dữ liệu (`POST`, `PUT`, `PATCH`, `DELETE`).
 * Cơ chế hoạt động:
 * - Client nhận cookie `nmen_csrf` (không HttpOnly để JS đọc được hoặc nhận từ `/api/auth/csrf`)
 *   và phải gửi kèm giá trị đó vào header `X-CSRF-Token` cho mỗi request thay đổi trạng thái.
 * - Trang web lạ không thể đọc cookie của domain NMEN để chèn vào custom header `X-CSRF-Token`.
 * - Dùng `crypto.timingSafeEqual` trên Buffer cùng độ dài để chống tấn công đoán ký tự theo thời gian (Timing Attack).
 */
function verifyCsrf(req, res, next) {
  // Bỏ qua các phương thức chỉ đọc (GET, HEAD, OPTIONS...)
  const mutatingMethods = ['POST', 'PUT', 'PATCH', 'DELETE'];
  if (!mutatingMethods.includes(req.method)) {
    return next();
  }

  // Lấy token từ Cookie và từ HTTP Header
  const cookieToken = req.cookies && req.cookies.nmen_csrf;
  const headerToken = req.headers['x-csrf-token'];

  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    !cookieToken ||
    !headerToken
  ) {
    return res.status(403).json({
      success: false,
      message: 'CSRF token không hợp lệ hoặc bị thiếu',
    });
  }

  // Chuyển sang Buffer để kiểm tra độ dài trước khi gọi `timingSafeEqual` (tránh ném RangeError khi khác độ dài)
  const cookieBuf = Buffer.from(cookieToken, 'utf8');
  const headerBuf = Buffer.from(headerToken, 'utf8');

  if (cookieBuf.length !== headerBuf.length) {
    return res.status(403).json({
      success: false,
      message: 'CSRF token không khớp',
    });
  }

  // So sánh thời gian hằng số chống Timing Attack
  const valid = crypto.timingSafeEqual(cookieBuf, headerBuf);

  if (!valid) {
    return res.status(403).json({
      success: false,
      message: 'CSRF token không khớp',
    });
  }

  next();
}

module.exports = {
  getJwtSecret,
  protect,
  protectAdmin,
  optionalAuth,
  verifyCsrf,
};
