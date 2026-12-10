/**
 * @file Notification.js
 * @module Model (Cấu trúc dữ liệu Mongoose)
 * @collection notifications — Một trong 14 Collections của cơ sở dữ liệu NMEN (MongoDB)
 *
 * Vai trò:
 * - Lưu trữ thông báo cá nhân gửi tới từng người dùng (chủ yếu khi đặt hàng hoặc thay đổi trạng thái đơn hàng).
 * - Liên kết tới collection `users` (`user_id`) và tùy chọn tới `orders` (`order_id`).
 * - Được truy vấn và đánh dấu đã đọc qua `/api/notifications`.
 */
const mongoose = require('mongoose');

// Định nghĩa Schema cho collection `notifications`
const notificationSchema = new mongoose.Schema(
  {
    // Khóa ngoại bắt buộc tham chiếu tới người nhận thông báo (`User`)
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Khóa ngoại tham chiếu tới đơn hàng liên quan (`Order`), có thể null nếu thông báo chung
    order_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    // Tiêu đề ngắn của thông báo
    title: { type: String, required: true },
    // Nội dung chi tiết thông báo
    message: { type: String, required: true },
    // Cờ trạng thái đã đọc hay chưa (mặc định false = chưa đọc)
    is_read: { type: Boolean, default: false },
    // Thời điểm tạo thông báo
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'notifications' }
);

module.exports = mongoose.model('Notification', notificationSchema);
