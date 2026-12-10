/**
 * @file Contact.js
 * @module Model (Cấu trúc dữ liệu Mongoose)
 * @collection contacts — Một trong 14 Collections của cơ sở dữ liệu NMEN (MongoDB)
 *
 * Vai trò:
 * - Lưu trữ các yêu cầu liên hệ/hỗ trợ do khách vãng lai hoặc khách hàng đã đăng nhập gửi từ trang Liên hệ.
 * - Liên kết tùy chọn với collection `users` qua `user_id`.
 * - Được sử dụng bởi `/api/contacts` (Storefront) và `/api/admin/contacts` (Admin phản hồi/xử lý).
 */
const mongoose = require('mongoose');

// Định nghĩa Schema cho collection `contacts`
const contactSchema = new mongoose.Schema(
  {
    // Khóa ngoại tham chiếu tới `User` nếu người gửi đã đăng nhập (null nếu là khách vãng lai)
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    // Họ tên người gửi liên hệ
    full_name: { type: String, required: true, trim: true },
    // Email người gửi để Admin liên hệ lại
    email: { type: String, required: true, trim: true },
    // Số điện thoại người gửi (tùy chọn)
    phone: { type: String, default: '' },
    // Tiêu đề/chủ đề liên hệ
    subject: { type: String, required: true, trim: true },
    // Nội dung tin nhắn chi tiết
    message: { type: String, required: true },
    // Nội dung phản hồi từ Quản trị viên
    admin_reply: { type: String, default: '' },
    // Trạng thái xử lý: 'new' (mới tiếp nhận), 'replied' (đã phản hồi), 'closed' (đã đóng)
    status: { type: String, enum: ['new', 'replied', 'closed'], default: 'new' },
    // Thời điểm gửi liên hệ
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'contacts' }
);

module.exports = mongoose.model('Contact', contactSchema);
