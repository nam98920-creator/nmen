/**
 * @file userController.js
 * @module Controller (Hồ sơ cá nhân, Thông báo & Quản trị Tài khoản)
 * @description Xử lý các nghiệp vụ liên quan đến tài khoản người dùng: cập nhật hồ sơ cá nhân,
 * đổi mật khẩu, quản lý thông báo cá nhân của khách hàng và bộ API quản trị tài khoản (tìm kiếm,
 * tạo mới, khóa/mở khóa trạng thái, phân quyền vai trò) dành cho Quản trị viên.
 *
 * Collection liên quan: User, Order, Notification.
 * Route liên kết: src/routes/userRoutes.js
 *
 * Danh sách hàm chính:
 * - escapeRegex(text)                  : Thoát ký tự đặc biệt Regex chống ReDoS khi tìm kiếm
 * - updateProfile(req, res, next)      : Khách hàng cập nhật thông tin cá nhân (tên, SĐT, địa chỉ, avatar)
 * - changePassword(req, res, next)     : Khách hàng đổi mật khẩu (xác minh mật khẩu cũ qua bcrypt)
 * - getMyNotifications(req, res, next) : Lấy danh sách thông báo phân trang kèm số thông báo chưa đọc
 * - markNotificationRead(req, res, next): Đánh dấu 1 thông báo thuộc sở hữu cá nhân là đã đọc
 * - markAllNotificationsRead(...)      : Đánh dấu toàn bộ thông báo chưa đọc của user là đã đọc
 * - adminGetUsers(req, res, next)      : Admin xem danh sách user có phân trang, tìm kiếm và đếm số đơn hàng
 * - adminCreateUser(req, res, next)    : Admin tạo tài khoản mới (customer hoặc admin)
 * - adminUpdateUserStatus(req, res, next): Admin khóa hoặc mở khóa tài khoản (chặn tự khóa chính mình)
 * - adminUpdateUserRole(req, res, next)  : Admin đổi vai trò tài khoản (chặn tự hạ quyền chính mình)
 */

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const Order = require('../models/Order');
const Notification = require('../models/Notification');

/**
 * Thoát các ký tự đặc biệt của biểu thức chính quy (Regex) nhằm ngăn lỗi cú pháp và tấn công ReDoS.
 *
 * @param {string} text - Chuỗi từ khóa tìm kiếm do người dùng nhập.
 * @returns {string} Chuỗi đã được escape an toàn để đưa vào `new RegExp(...)`.
 */
function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Cập nhật thông tin hồ sơ cá nhân của người dùng đang đăng nhập.
 * Chỉ cho phép cập nhật các trường an toàn (`full_name`, `phone`, `address`, `avatar`),
 * không cho phép tự ý sửa `role` hay `status`.
 *
 * @route PUT /api/profile
 * @access Khách hàng / Người dùng đã đăng nhập (protect + verifyCsrf)
 * @param {string} [req.body.full_name] - Họ tên mới.
 * @param {string} [req.body.phone] - Số điện thoại mới.
 * @param {string} [req.body.address] - Địa chỉ giao hàng mặc định.
 * @param {string} [req.body.avatar] - Đường dẫn ảnh đại diện.
 * @returns {Object} Thông tin User sau khi cập nhật.
 */
async function updateProfile(req, res, next) {
  try {
    const { full_name, phone, address, avatar } = req.body || {};
    const updates = {};

    // Kiểm tra và làm sạch từng trường được gửi lên (chỉ cập nhật những trường có trong body)
    if (full_name !== undefined) {
      if (typeof full_name !== 'string' || !full_name.trim()) {
        return res.status(400).json({ success: false, message: 'Họ tên không hợp lệ' });
      }
      updates.full_name = full_name.trim();
    }
    if (phone !== undefined) {
      if (typeof phone !== 'string' || !phone.trim()) {
        return res.status(400).json({ success: false, message: 'Số điện thoại không hợp lệ' });
      }
      updates.phone = phone.trim();
    }
    if (address !== undefined) {
      if (typeof address !== 'string') {
        return res.status(400).json({ success: false, message: 'Địa chỉ không hợp lệ' });
      }
      updates.address = address.trim();
    }
    if (avatar !== undefined) {
      if (typeof avatar !== 'string') {
        return res.status(400).json({ success: false, message: 'Đường dẫn ảnh không hợp lệ' });
      }
      updates.avatar = avatar.trim();
    }

    const updated = await User.findByIdAndUpdate(req.user._id, updates, { new: true });

    return res.json({
      success: true,
      message: 'Cập nhật hồ sơ cá nhân thành công',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Đổi mật khẩu cho người dùng đang đăng nhập.
 *
 * @route PATCH /api/profile/password
 * @access Khách hàng / Người dùng đã đăng nhập (protect + verifyCsrf)
 * @param {string} req.body.current_password - Mật khẩu hiện tại để xác thực.
 * @param {string} req.body.new_password - Mật khẩu mới (8 đến 128 ký tự).
 * @returns {Object} Thông báo kết quả đổi mật khẩu (data: null).
 */
async function changePassword(req, res, next) {
  try {
    const { current_password, new_password } = req.body || {};

    if (typeof current_password !== 'string' || typeof new_password !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới',
      });
    }

    if (new_password.length < 8 || new_password.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'Mật khẩu mới phải từ 8 đến 128 ký tự',
      });
    }

    // Phải select('+password_hash') vì trường này mặc định bị ẩn trong Schema User
    const user = await User.findById(req.user._id).select('+password_hash');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy tài khoản người dùng',
      });
    }

    // Đối chiếu mật khẩu hiện tại bằng bcrypt.compare
    const isMatch = await bcrypt.compare(current_password, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Mật khẩu hiện tại không chính xác',
      });
    }

    // Băm mật khẩu mới với salt round = 10 và lưu lại
    user.password_hash = await bcrypt.hash(new_password, 10);
    await user.save();

    return res.json({
      success: true,
      message: 'Đổi mật khẩu thành công',
      data: null,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Lấy danh sách thông báo cá nhân có phân trang kèm tổng số thông báo chưa đọc.
 *
 * @route GET /api/notifications
 * @access Khách hàng đã đăng nhập (protect)
 * @param {number} [req.query.page=1] - Số trang.
 * @param {number} [req.query.limit=20] - Số bản ghi mỗi trang (tối đa 50).
 * @returns {Object} { data: { notifications, unread_count }, pagination }
 */
async function getMyNotifications(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    // Chỉ truy vấn thông báo thuộc về chính chủ req.user._id
    const filter = { user_id: req.user._id };
    const [notifications, total, unread_count] = await Promise.all([
      Notification.find(filter).sort({ created_at: -1 }).skip(skip).limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments({ user_id: req.user._id, is_read: false }),
    ]);

    return res.json({
      success: true,
      message: 'Lấy danh sách thông báo thành công',
      data: { notifications, unread_count },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Đánh dấu một thông báo cụ thể là đã đọc (kiểm tra đúng chủ sở hữu user_id).
 *
 * @route PATCH /api/notifications/:id/read
 * @access Khách hàng đã đăng nhập (protect + verifyCsrf)
 * @param {string} req.params.id - ObjectId của thông báo.
 * @returns {Object} Bản ghi Notification sau khi cập nhật `is_read: true`.
 */
async function markNotificationRead(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID thông báo không hợp lệ' });
    }

    // Lọc đồng thời theo _id và user_id để chống IDOR (đọc/sửa thông báo của người khác)
    const notification = await Notification.findOneAndUpdate(
      { _id: id, user_id: req.user._id },
      { is_read: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy thông báo' });
    }

    return res.json({
      success: true,
      message: 'Đã đánh dấu đã đọc',
      data: notification,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Đánh dấu toàn bộ thông báo chưa đọc của người dùng hiện tại thành đã đọc.
 *
 * @route PATCH /api/notifications/read-all
 * @access Khách hàng đã đăng nhập (protect + verifyCsrf)
 * @returns {Object} Thông báo kết quả (data: null).
 */
async function markAllNotificationsRead(req, res, next) {
  try {
    await Notification.updateMany(
      { user_id: req.user._id, is_read: false },
      { is_read: true }
    );
    return res.json({
      success: true,
      message: 'Đã đánh dấu đọc tất cả thông báo',
      data: null,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Quản trị viên lấy danh sách tài khoản người dùng (hỗ trợ phân trang, lọc role/status, tìm kiếm)
 * kèm theo số lượng đơn hàng (`order_count`) của từng người dùng.
 *
 * @route GET /api/admin/users
 * @access Quản trị viên (protectAdmin + requireAdmin)
 * @param {number} [req.query.page=1] - Số trang.
 * @param {number} [req.query.limit=20] - Số bản ghi mỗi trang (tối đa 50).
 * @param {string} [req.query.role] - Lọc vai trò ('customer' | 'admin').
 * @param {string} [req.query.status] - Lọc trạng thái ('active' | 'locked').
 * @param {string} [req.query.search] - Tìm theo họ tên, email hoặc số điện thoại.
 * @returns {Object} { data: items, pagination }
 */
async function adminGetUsers(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    // Xây dựng bộ lọc động theo role, status và từ khóa tìm kiếm đã escape Regex
    const filter = {};
    if (typeof req.query.role === 'string' && ['customer', 'admin'].includes(req.query.role)) {
      filter.role = req.query.role;
    }
    if (typeof req.query.status === 'string' && ['active', 'locked'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [{ full_name: regex }, { email: regex }, { phone: regex }];
    }

    const [users, total] = await Promise.all([
      User.find(filter).sort({ created_at: -1 }).skip(skip).limit(limit).lean(),
      User.countDocuments(filter),
    ]);

    // Truy vấn đơn hàng của danh sách user hiện tại để tổng hợp order_count bằng Map JS
    const userIds = users.map((u) => u._id);
    const orders = await Order.find({ user_id: { $in: userIds } }).select('user_id').lean();

    const orderCountMap = {};
    for (const ord of orders) {
      const uid = String(ord.user_id);
      orderCountMap[uid] = (orderCountMap[uid] || 0) + 1;
    }

    const items = users.map((u) => ({
      ...u,
      order_count: orderCountMap[String(u._id)] || 0,
    }));

    return res.json({
      success: true,
      message: 'Lấy danh sách người dùng thành công',
      data: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Quản trị viên tạo mới tài khoản người dùng (khách hàng hoặc quản trị viên).
 *
 * @route POST /api/admin/users
 * @access Quản trị viên (protectAdmin + requireAdmin + verifyCsrf)
 * @param {string} req.body.full_name - Họ và tên.
 * @param {string} req.body.email - Email đăng nhập (duy nhất).
 * @param {string} req.body.phone - Số điện thoại.
 * @param {string} req.body.password - Mật khẩu thô (8..128 ký tự, sẽ được băm bằng bcrypt).
 * @param {string} [req.body.address] - Địa chỉ.
 * @param {string} [req.body.role='customer'] - Vai trò ('customer' | 'admin').
 * @param {string} [req.body.status='active'] - Trạng thái ('active' | 'locked').
 * @returns {Object} Thông tin tài khoản vừa tạo (đã loại bỏ `password_hash`, HTTP 201).
 */
async function adminCreateUser(req, res, next) {
  try {
    const { full_name, email, phone, password, address, role, status } = req.body || {};

    // Bước 1: Kiểm tra kiểu dữ liệu bắt buộc
    if (
      typeof full_name !== 'string' ||
      typeof email !== 'string' ||
      typeof phone !== 'string' ||
      typeof password !== 'string'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập đầy đủ họ tên, email, số điện thoại và mật khẩu',
      });
    }

    const cleanName = full_name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();

    if (!cleanName || !cleanEmail || !cleanPhone) {
      return res.status(400).json({
        success: false,
        message: 'Họ tên, email và số điện thoại không được để trống',
      });
    }

    // Bước 2: Kiểm tra định dạng email và độ dài mật khẩu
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
        message: 'Mật khẩu phải từ 8 đến 128 ký tự',
      });
    }

    // Bước 3: Kiểm tra email đã tồn tại trong CSDL chưa
    const existed = await User.findOne({ email: cleanEmail });
    if (existed) {
      return res.status(409).json({ success: false, message: 'Email đã tồn tại trong hệ thống' });
    }

    // Bước 4: Băm mật khẩu và lưu tài khoản mới với role/status hợp lệ
    const password_hash = await bcrypt.hash(password, 10);
    const created = await User.create({
      full_name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      password_hash,
      address: typeof address === 'string' ? address.trim() : '',
      role: ['customer', 'admin'].includes(role) ? role : 'customer',
      status: ['active', 'locked'].includes(status) ? status : 'active',
    });

    // Loại bỏ password_hash trước khi trả JSON về client
    const userObj = created.toObject();
    delete userObj.password_hash;

    return res.status(201).json({
      success: true,
      message: 'Tạo tài khoản người dùng thành công',
      data: userObj,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Quản trị viên khóa ('locked') hoặc mở khóa ('active') tài khoản khách hàng/người dùng.
 * Tài khoản bị khóa sẽ bị từ chối đăng nhập/truy cập ở tầng authMiddleware.
 *
 * @route PATCH /api/admin/users/:id/status
 * @access Quản trị viên (protectAdmin + requireAdmin + verifyCsrf)
 * @param {string} req.params.id - ObjectId của người dùng cần đổi trạng thái.
 * @param {string} req.body.status - Trạng thái mới ('active' | 'locked').
 * @returns {Object} Bản ghi User sau khi cập nhật trạng thái.
 */
async function adminUpdateUserStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID người dùng không hợp lệ' });
    }
    if (!['active', 'locked'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái không hợp lệ' });
    }
    // Ngăn quản trị viên tự khóa tài khoản đang đăng nhập của chính mình
    if (String(req.user._id) === id && status === 'locked') {
      return res.status(400).json({ success: false, message: 'Không thể tự khóa tài khoản của chính mình' });
    }

    const updated = await User.findByIdAndUpdate(id, { status }, { new: true });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
    }

    return res.json({
      success: true,
      message: status === 'locked' ? 'Đã khóa tài khoản người dùng' : 'Đã mở khóa tài khoản người dùng',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Quản trị viên thay đổi vai trò ('customer' <-> 'admin') của tài khoản người dùng.
 *
 * @route PATCH /api/admin/users/:id/role
 * @access Quản trị viên (protectAdmin + requireAdmin + verifyCsrf)
 * @param {string} req.params.id - ObjectId của người dùng.
 * @param {string} req.body.role - Vai trò mới ('customer' | 'admin').
 * @returns {Object} Bản ghi User sau khi cập nhật phân quyền.
 */
async function adminUpdateUserRole(req, res, next) {
  try {
    const { id } = req.params;
    const { role } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID người dùng không hợp lệ' });
    }
    if (!['customer', 'admin'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Vai trò không hợp lệ' });
    }
    // Ngăn quản trị viên tự hạ quyền của chính mình dẫn đến mất quyền quản trị hệ thống
    if (String(req.user._id) === id && role !== 'admin') {
      return res.status(400).json({ success: false, message: 'Không thể tự hạ quyền của chính mình' });
    }

    const updated = await User.findByIdAndUpdate(id, { role }, { new: true });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
    }

    return res.json({
      success: true,
      message: 'Cập nhật phân quyền tài khoản thành công',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  updateProfile,
  changePassword,
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  adminGetUsers,
  adminCreateUser,
  adminUpdateUserStatus,
  adminUpdateUserRole,
};
