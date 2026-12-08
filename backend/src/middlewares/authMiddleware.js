const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

let devFallbackSecret = null;

/**
 * Lấy JWT_SECRET từ biến môi trường; không dùng chuỗi tĩnh mặc định trong mã nguồn.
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
 */
async function protect(req, res, next) {
  try {
    const token = req.cookies && req.cookies.nmen_token;
    if (!token || typeof token !== 'string') {
      return res.status(401).json({
        success: false,
        message: 'Vui lòng đăng nhập để tiếp tục',
      });
    }

    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    if (decoded.scope === 'admin') {
      return res.status(401).json({
        success: false,
        message: 'Phiên đăng nhập không hợp lệ cho trang khách hàng',
      });
    }

    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản không tồn tại hoặc phiên đã hết hạn',
      });
    }

    if (user.status === 'locked') {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản của bạn đã bị khóa, vui lòng liên hệ Quản trị viên',
      });
    }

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
 */
async function protectAdmin(req, res, next) {
  try {
    const token = req.cookies && req.cookies.nmen_admin_token;
    if (!token || typeof token !== 'string') {
      return res.status(401).json({
        success: false,
        message: 'Vui lòng đăng nhập cổng Quản trị viên để tiếp tục',
      });
    }

    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    if (decoded.scope !== 'admin') {
      return res.status(401).json({
        success: false,
        message: 'Phiên quản trị không hợp lệ',
      });
    }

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
    req.user = user && user.status === 'active' ? user : null;
  } catch (error) {
    req.user = null;
  }
  next();
}

/**
 * Kiểm tra CSRF Double Submit Cookie cho các phương thức thay đổi dữ liệu.
 */
function verifyCsrf(req, res, next) {
  const mutatingMethods = ['POST', 'PUT', 'PATCH', 'DELETE'];
  if (!mutatingMethods.includes(req.method)) {
    return next();
  }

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

  const cookieBuf = Buffer.from(cookieToken, 'utf8');
  const headerBuf = Buffer.from(headerToken, 'utf8');

  if (cookieBuf.length !== headerBuf.length) {
    return res.status(403).json({
      success: false,
      message: 'CSRF token không khớp',
    });
  }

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
