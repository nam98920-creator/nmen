const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { getJwtSecret } = require('../middlewares/authMiddleware');

const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 ngày (Storefront)
const ADMIN_COOKIE_MAX_AGE = 24 * 60 * 60 * 1000; // 24 giờ (Admin CMS)

// TODO(security): Khi triển khai HTTPS ở production, nên dùng tiền tố `__Host-` cho cookie
// phiên (kèm Secure=true, Path=/) hoặc `__Secure-` khi cần giới hạn Path=/api/admin.
function getCookieOptions(httpOnly = true, cookiePath = '/') {
  return {
    httpOnly,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: cookiePath,
  };
}

function formatUser(user) {
  return {
    _id: user._id,
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    address: user.address,
    avatar: user.avatar,
    role: user.role,
    status: user.status,
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
}

/**
 * GET /api/auth/csrf
 */
function getCsrfToken(req, res) {
  const csrfToken = crypto.randomBytes(32).toString('hex');
  res.cookie('nmen_csrf', csrfToken, {
    ...getCookieOptions(false),
    maxAge: COOKIE_MAX_AGE,
  });
  return res.json({
    success: true,
    message: 'Cấp CSRF token thành công',
    data: { csrfToken },
  });
}

/**
 * POST /api/auth/register
 */
async function register(req, res, next) {
  try {
    const { full_name, email, phone, password, address } = req.body || {};

    if (
      typeof full_name !== 'string' ||
      typeof email !== 'string' ||
      typeof phone !== 'string' ||
      typeof password !== 'string'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập đầy đủ họ tên, email, số điện thoại và mật khẩu hợp lệ',
      });
    }

    const cleanName = full_name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const cleanAddress = typeof address === 'string' ? address.trim() : '';

    if (!cleanName || !cleanEmail || !cleanPhone) {
      return res.status(400).json({
        success: false,
        message: 'Họ tên, email và số điện thoại không được để trống',
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Định dạng email không hợp lệ',
      });
    }

    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'Mật khẩu phải có độ dài từ 8 đến 128 ký tự',
      });
    }

    const existed = await User.findOne({ email: cleanEmail });
    if (existed) {
      return res.status(409).json({
        success: false,
        message: 'Email này đã được đăng ký trong hệ thống',
      });
    }

    const password_hash = await bcrypt.hash(password, 10);

    // Luôn cố định role = 'customer' khi tự đăng ký
    const user = await User.create({
      full_name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      password_hash,
      address: cleanAddress,
      role: 'customer',
      status: 'active',
    });

    const token = jwt.sign(
      { id: user._id.toString(), role: user.role, scope: 'store' },
      getJwtSecret(),
      { algorithm: 'HS256', expiresIn: '7d' }
    );

    res.cookie('nmen_token', token, {
      ...getCookieOptions(true),
      maxAge: COOKIE_MAX_AGE,
    });

    return res.status(201).json({
      success: true,
      message: 'Đăng ký tài khoản thành công',
      data: { user: formatUser(user) },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/login
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Email và mật khẩu phải là chuỗi hợp lệ',
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập đầy đủ email và mật khẩu',
      });
    }

    const user = await User.findOne({ email: cleanEmail }).select('+password_hash');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Email hoặc mật khẩu không chính xác!',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Email hoặc mật khẩu không chính xác!',
      });
    }

    if (user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản Quản trị viên vui lòng đăng nhập tại cổng Quản trị (/admin/login)',
      });
    }

    if (user.status === 'locked') {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản của bạn đã bị khóa, vui lòng liên hệ Quản trị viên',
      });
    }

    const token = jwt.sign(
      { id: user._id.toString(), role: user.role, scope: 'store' },
      getJwtSecret(),
      { algorithm: 'HS256', expiresIn: '7d' }
    );

    res.cookie('nmen_token', token, {
      ...getCookieOptions(true),
      maxAge: COOKIE_MAX_AGE,
    });

    return res.json({
      success: true,
      message: 'Đăng nhập thành công',
      data: { user: formatUser(user) },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/logout
 */
function logout(req, res) {
  res.clearCookie('nmen_token', getCookieOptions(true));
  return res.json({
    success: true,
    message: 'Đăng xuất thành công',
    data: null,
  });
}

/**
 * GET /api/auth/me
 */
async function getMe(req, res, next) {
  try {
    const unread_notifications = await Notification.countDocuments({
      user_id: req.user._id,
      is_read: false,
    });

    return res.json({
      success: true,
      message: 'Lấy thông tin tài khoản thành công',
      data: {
        user: formatUser(req.user),
        unread_notifications,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/auth/login
 */
async function adminLogin(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Email và mật khẩu phải là chuỗi hợp lệ',
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập đầy đủ email và mật khẩu',
      });
    }

    const user = await User.findOne({ email: cleanEmail }).select('+password_hash');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Email hoặc mật khẩu không chính xác!',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Email hoặc mật khẩu không chính xác!',
      });
    }

    if (user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản này không có quyền Quản trị viên',
      });
    }

    if (user.status === 'locked') {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản quản trị đã bị khóa',
      });
    }

    const token = jwt.sign(
      { id: user._id.toString(), role: 'admin', scope: 'admin' },
      getJwtSecret(),
      { algorithm: 'HS256', expiresIn: '1d' }
    );

    res.cookie('nmen_admin_token', token, {
      ...getCookieOptions(true, '/api/admin'),
      maxAge: ADMIN_COOKIE_MAX_AGE,
    });

    return res.json({
      success: true,
      message: 'Đăng nhập Quản trị viên thành công',
      data: { user: formatUser(user) },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/auth/logout
 */
function adminLogout(req, res) {
  res.clearCookie('nmen_admin_token', getCookieOptions(true, '/api/admin'));
  return res.json({
    success: true,
    message: 'Đăng xuất phiên Quản trị viên thành công',
    data: null,
  });
}

/**
 * GET /api/admin/auth/me
 */
function adminGetMe(req, res) {
  return res.json({
    success: true,
    message: 'Lấy thông tin Quản trị viên thành công',
    data: {
      user: formatUser(req.user),
    },
  });
}

module.exports = {
  getCsrfToken,
  register,
  login,
  logout,
  getMe,
  adminLogin,
  adminLogout,
  adminGetMe,
};
