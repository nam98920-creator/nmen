const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const Order = require('../models/Order');
const Notification = require('../models/Notification');

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * PUT /api/profile
 */
async function updateProfile(req, res, next) {
  try {
    const { full_name, phone, address, avatar } = req.body || {};
    const updates = {};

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
 * PATCH /api/profile/password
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

    const user = await User.findById(req.user._id).select('+password_hash');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy tài khoản người dùng',
      });
    }
    const isMatch = await bcrypt.compare(current_password, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Mật khẩu hiện tại không chính xác',
      });
    }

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
 * GET /api/notifications
 */
async function getMyNotifications(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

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
 * PATCH /api/notifications/:id/read
 */
async function markNotificationRead(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID thông báo không hợp lệ' });
    }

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
 * PATCH /api/notifications/read-all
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
 * GET /api/admin/users
 */
async function adminGetUsers(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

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
 * POST /api/admin/users
 */
async function adminCreateUser(req, res, next) {
  try {
    const { full_name, email, phone, password, address, role, status } = req.body || {};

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

    const existed = await User.findOne({ email: cleanEmail });
    if (existed) {
      return res.status(409).json({ success: false, message: 'Email đã tồn tại trong hệ thống' });
    }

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
 * PATCH /api/admin/users/:id/status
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
 * PATCH /api/admin/users/:id/role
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
