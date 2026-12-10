/**
 * @file authController.js
 * @description Phân hệ: Controller Xác thực & Quản lý phiên đăng nhập (Auth Controller).
 *
 * Vai trò chính:
 * - Xử lý cấp CSRF token theo cơ chế Double Submit Cookie (`nmen_csrf`).
 * - Đăng ký, đăng nhập, đăng xuất và lấy thông tin phiên cho Khách hàng (Storefront) qua cookie `nmen_token`.
 * - Đăng nhập, đăng xuất và lấy thông tin phiên tách biệt hoàn toàn cho Quản trị viên (Admin CMS) qua cookie `nmen_admin_token` giới hạn Path `/api/admin`.
 *
 * Collection sử dụng:
 * - `User` (`users`): lưu tài khoản khách hàng & quản trị viên (`password_hash`, `role`, `status`).
 * - `Notification` (`notifications`): đếm số thông báo chưa đọc của khách hàng khi gọi `getMe`.
 *
 * Màn hình / Route liên quan:
 * - Storefront (`/login`, `/register`, `/account`): `/api/auth/csrf`, `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`
 * - Admin CMS (`/admin/login`, `/admin/*`): `/api/admin/auth/login`, `/api/admin/auth/logout`, `/api/admin/auth/me`
 *
 * Danh sách hàm export:
 * - `getCsrfToken`: Cấp CSRF token ngẫu nhiên (Public)
 * - `register`: Đăng ký tài khoản khách hàng mới (Public + CSRF)
 * - `login`: Đăng nhập cổng Khách hàng (Public + CSRF)
 * - `logout`: Đăng xuất cổng Khách hàng (Public + CSRF)
 * - `getMe`: Lấy thông tin tài khoản khách hàng đang đăng nhập (Customer/Protected)
 * - `adminLogin`: Đăng nhập cổng Quản trị viên (Public + CSRF)
 * - `adminLogout`: Đăng xuất cổng Quản trị viên (Public + CSRF)
 * - `adminGetMe`: Lấy thông tin Quản trị viên đang đăng nhập (Admin)
 */

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { getJwtSecret } = require('../middlewares/authMiddleware');

// === CẤU HÌNH THỜI HẠN COOKIE PHIÊN (TÁCH BIỆT STOREFRONT & ADMIN) ===
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 ngày (Storefront)
const ADMIN_COOKIE_MAX_AGE = 24 * 60 * 60 * 1000; // 24 giờ (Admin CMS)

/**
 * Helper tạo cấu hình chuẩn cho Cookie xác thực / CSRF.
 *
 * @param {boolean} [httpOnly=true] - `true` với JWT cookie (chống XSS đọc từ JS), `false` với CSRF cookie để frontend đọc gửi lên header `X-CSRF-Token`.
 * @param {string} [cookiePath='/'] - Phạm vi Path áp dụng cookie (`/` cho Storefront, `/api/admin` cho phiên Admin).
 * @returns {object} Đối tượng options truyền vào `res.cookie` / `res.clearCookie`.
 */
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

/**
 * Helper chuẩn hóa dữ liệu User trả về cho client (DTO).
 * Luôn loại bỏ các trường nhạy cảm như `password_hash`, chỉ trả về thông tin an toàn.
 *
 * @param {object} user - Document User từ MongoDB.
 * @returns {object} Object thông tin người dùng đã lọc trường an toàn.
 */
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
 * Cấp CSRF Token mới theo mô hình Double Submit Cookie.
 *
 * - Route: `GET /api/auth/csrf`
 * - Quyền truy cập: Công khai (Public)
 * - Đầu vào: Không yêu cầu tham số
 * - Luồng xử lý:
 *   1. Sinh chuỗi ngẫu nhiên 32 bytes dạng hex bằng `crypto.randomBytes`.
 *   2. Ghi vào cookie `nmen_csrf` với `httpOnly = false` để trình duyệt và Axios interceptor đọc được và đính kèm vào header `X-CSRF-Token`.
 *   3. Trả token về JSON cho client.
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
 * Đăng ký tài khoản Khách hàng mới và tự động đăng nhập sau khi tạo.
 *
 * - Route: `POST /api/auth/register`
 * - Quyền truy cập: Công khai (Public) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào (`req.body`): `{ full_name, email, phone, password, address? }`
 * - Luồng xử lý:
 *   1. Kiểm tra kiểu dữ liệu chuỗi, chuẩn hóa `trim`/`toLowerCase` và validate định dạng email + độ dài mật khẩu (8-128 ký tự).
 *   2. Kiểm tra email trùng trong collection `User` (trả 409 Conflict nếu đã tồn tại).
 *   3. Băm mật khẩu bằng `bcrypt.hash` (salt rounds = 10) và cố định `role: 'customer'` (chống leo thang đặc quyền).
 *   4. Ký JWT (`scope: 'store'`, hạn 7 ngày) và gắn vào HttpOnly Cookie `nmen_token`.
 */
async function register(req, res, next) {
  try {
    // === 1. TRÍCH XUẤT & VALIDATE DỮ LIỆU ĐẦU VÀO ===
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

    // === 2. KIỂM TRA TRÙNG EMAIL & BĂM MẬT KHẨU BCRYPT ===
    const existed = await User.findOne({ email: cleanEmail });
    if (existed) {
      return res.status(409).json({
        success: false,
        message: 'Email này đã được đăng ký trong hệ thống',
      });
    }

    const password_hash = await bcrypt.hash(password, 10);

    // === 3. TẠO USER MỚI (CỐ ĐỊNH ROLE CUSTOMER CHỐNG LEO THANG QUYỀN) ===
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

    // === 4. KÝ JWT SCOPE 'store' VÀ SET HTTPONLY COOKIE ===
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
 * Đăng nhập cho Khách hàng tại cổng Storefront.
 *
 * - Route: `POST /api/auth/login`
 * - Quyền truy cập: Công khai (Public) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào (`req.body`): `{ email, password }`
 * - Luồng xử lý:
 *   1. Kiểm tra định dạng chuỗi và chuẩn hóa email.
 *   2. Truy vấn `User` kèm `.select('+password_hash')` (vì schema mặc định ẩn `password_hash`).
 *   3. Đối chiếu mật khẩu qua `bcrypt.compare` (trả thông báo chung chung nếu sai email/mật khẩu để tránh dò tài khoản).
 *   4. Chặn tài khoản `role === 'admin'` đăng nhập qua cổng khách hàng (tách phiên Admin/Customer) và chặn tài khoản `locked`.
 *   5. Ký JWT (`scope: 'store'`) và set HttpOnly Cookie `nmen_token` (7 ngày).
 */
async function login(req, res, next) {
  try {
    // === 1. VALIDATE INPUT ĐĂNG NHẬP ===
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

    // === 2. TÌM USER & ĐỐI CHIẾU MẬT KHẨU BCRYPT ===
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

    // === 3. TÁCH PHIÊN ADMIN/CUSTOMER & KIỂM TRA TRẠNG THÁI KHÓA ===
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

    // === 4. CẤP JWT SCOPE 'store' VÀ LƯU HTTPONLY COOKIE ===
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
 * Đăng xuất phiên Khách hàng (xóa HttpOnly cookie `nmen_token`).
 *
 * - Route: `POST /api/auth/logout`
 * - Quyền truy cập: Công khai (Public) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào: Cookie `nmen_token` trên trình duyệt
 * - Luồng xử lý: Xóa cookie `nmen_token` với đúng cấu hình `getCookieOptions(true)` (cùng `path: '/'`) để trình duyệt hủy phiên Storefront mà không ảnh hưởng cookie Admin.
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
 * Lấy thông tin tài khoản Khách hàng đang đăng nhập và số thông báo chưa đọc.
 *
 * - Route: `GET /api/auth/me`
 * - Quyền truy cập: Người dùng đã đăng nhập Storefront (`protect`)
 * - Đầu vào: `req.user` (được gắn bởi middleware `protect` từ cookie `nmen_token`)
 * - Luồng xử lý:
 *   1. Đếm số document trong `Notification` có `user_id = req.user._id` và `is_read = false`.
 *   2. Trả về thông tin user đã chuẩn hóa (`formatUser`) cùng `unread_notifications`.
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
 * Đăng nhập dành riêng cho Quản trị viên tại cổng Admin CMS.
 *
 * - Route: `POST /api/admin/auth/login`
 * - Quyền truy cập: Công khai (Public) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào (`req.body`): `{ email, password }`
 * - Luồng xử lý:
 *   1. Kiểm tra định dạng chuỗi email, password.
 *   2. Truy vấn `User` kèm `password_hash` và xác thực bằng `bcrypt.compare`.
 *   3. Bắt buộc `user.role === 'admin'` (từ chối 403 nếu là customer) và kiểm tra `user.status !== 'locked'`.
 *   4. Ký JWT riêng có `scope: 'admin'` (hết hạn sau 1 ngày) và lưu vào cookie `nmen_admin_token` giới hạn `Path=/api/admin` để tách biệt hoàn toàn phiên Admin với Storefront.
 */
async function adminLogin(req, res, next) {
  try {
    // === 1. VALIDATE INPUT ĐĂNG NHẬP ADMIN ===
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

    // === 2. XÁC THỰC TÀI KHOẢN & MẬT KHẨU ===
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

    // === 3. KIỂM TRA QUYỀN ADMIN & TRẠNG THÁI TÀI KHOẢN ===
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

    // === 4. TÁCH PHIÊN ADMIN: KÝ JWT SCOPE 'admin' (1 NGÀY) & SET COOKIE PATH '/api/admin' ===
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
 * Đăng xuất phiên Quản trị viên (xóa cookie `nmen_admin_token`).
 *
 * - Route: `POST /api/admin/auth/logout`
 * - Quyền truy cập: Công khai (Public) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào: Cookie `nmen_admin_token`
 * - Luồng xử lý: Xóa cookie `nmen_admin_token` với đúng `path: '/api/admin'` để không làm đăng xuất phiên Khách hàng ở Storefront.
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
 * Lấy thông tin phiên Quản trị viên hiện tại.
 *
 * - Route: `GET /api/admin/auth/me`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`)
 * - Đầu vào: `req.user` (đã xác thực từ cookie `nmen_admin_token`)
 * - Luồng xử lý: Trả về thông tin quản trị viên đã loại bỏ trường nhạy cảm qua `formatUser`.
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
