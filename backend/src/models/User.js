/**
 * @file User.js
 * @module Model (Cấu trúc dữ liệu Mongoose)
 * @collection users — Một trong 14 Collections của cơ sở dữ liệu NMEN (MongoDB)
 *
 * Vai trò:
 * - Lưu trữ thông tin tài khoản của cả Khách hàng (`customer`) và Quản trị viên (`admin`).
 * - Được tham chiếu bởi hầu hết các nghiệp vụ: `orders`, `reviews`, `wishlists`, `notifications`, `contacts`, `posts`.
 * - Điểm bảo mật quan trọng phục vụ bảo vệ đồ án:
 *   + Trường `password_hash` cấu hình `select: false` để Mongoose mặc định KHÔNG trả về chuỗi mật khẩu băm trong các truy vấn thông thường;
 *     chỉ lấy tường minh bằng `.select('+password_hash')` khi đăng nhập hoặc đổi mật khẩu.
 *   + `email` tự động chuẩn hóa chữ thường (`lowercase: true`) và đặt `unique: true`.
 */
const mongoose = require('mongoose');

// Định nghĩa Schema cho collection `users`
const userSchema = new mongoose.Schema(
  {
    // Họ và tên hiển thị của người dùng
    full_name: { type: String, required: true, trim: true },
    // Địa chỉ email đăng nhập (duy nhất, tự động chuyển chữ thường và cắt khoảng trắng)
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Số điện thoại liên hệ
    phone: { type: String, required: true, trim: true },
    // Mật khẩu đã băm bằng bcrypt; `select: false` giúp tránh lộ hash mật khẩu qua API
    password_hash: { type: String, required: true, select: false },
    // Địa chỉ giao hàng mặc định của người dùng
    address: { type: String, default: '' },
    // Đường dẫn ảnh đại diện
    avatar: { type: String, default: '' },
    // Phân quyền vai trò (RBAC): 'customer' (Khách hàng), 'admin' (Quản trị viên)
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    // Trạng thái tài khoản: 'active' (hoạt động bình thường), 'locked' (bị khóa, chặn đăng nhập/thao tác)
    status: { type: String, enum: ['active', 'locked'], default: 'active' },
  },
  {
    collection: 'users',
    // Tự động quản lý thời gian tạo (`created_at`) và cập nhật (`updated_at`) theo chuẩn snake_case
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

module.exports = mongoose.model('User', userSchema);
