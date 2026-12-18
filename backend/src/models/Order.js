/**
 * @file Order.js
 * @module Model (Cấu trúc dữ liệu Mongoose)
 * @collection orders — Một trong 14 Collections của cơ sở dữ liệu NMEN (MongoDB)
 *
 * Vai trò:
 * - Lưu trữ thông tin tổng quan của đơn hàng (người đặt, địa chỉ giao, tiền hàng, giảm giá, phí ship, trạng thái).
 * - Kết nối trung tâm với nhiều collections: `users` (`user_id`), `vouchers` (`voucher_id`),
 *   `order_details` (chi tiết từng SKU), `payments` (thanh toán 1-1), `reviews` và `notifications`.
 * - Lưu ý bảo vệ đồ án: Toàn bộ `sub_total`, `discount_amount`, `shipping_fee`, `final_amount` được tính toán lại
 *   trên Server dựa vào giá từ DB để chống client giả mạo số tiền khi thanh toán.
 */
const mongoose = require('mongoose');

// Định nghĩa Schema cho collection `orders`
const orderSchema = new mongoose.Schema(
  {
    // Mã đơn hàng duy nhất dễ đọc hiển thị cho khách hàng và Admin (ví dụ: NMEN-...)
    order_code: { type: String, required: true, unique: true, trim: true },
    // Khóa ngoại tham chiếu tới tài khoản khách hàng đặt đơn (`User`)
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Khóa ngoại tham chiếu tới mã giảm giá đã áp dụng (`Voucher`), null nếu không dùng voucher
    voucher_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Voucher', default: null },
    // Tên người nhận hàng (snapshot tại thời điểm đặt đơn)
    receiver_name: { type: String, required: true, trim: true },
    // Số điện thoại người nhận hàng
    receiver_phone: { type: String, required: true, trim: true },
    // Địa chỉ giao hàng đầy đủ
    shipping_address: { type: String, required: true, trim: true },
    // Ghi chú thêm của khách hàng cho đơn vị vận chuyển/shop
    note: { type: String, default: '' },
    // Tổng tiền hàng trước giảm giá và phí vận chuyển (VND, >= 0)
    sub_total: { type: Number, required: true, min: 0 },
    // Phí vận chuyển áp dụng cho đơn hàng
    shipping_fee: { type: Number, default: 0 },
    // Số tiền được giảm từ voucher
    discount_amount: { type: Number, default: 0 },
    // Tổng thanh toán cuối cùng = sub_total + shipping_fee - discount_amount (>= 0)
    final_amount: { type: Number, required: true, min: 0 },
    // Vòng đời trạng thái đơn hàng:
    // - 'pending': Chờ xác nhận
    // - 'confirmed': Đã xác nhận
    // - 'shipping': Đang giao hàng
    // - 'completed': Hoàn thành
    // - 'cancelled': Đã hủy trước khi giao (hoàn tồn kho biến thể & lượt dùng voucher nếu có)
    // - 'returned': Trả hàng / Hoàn tiền sau khi đã xuất kho (giao thất bại hoặc khách trả hàng sau khi nhận)
    order_status: {
      type: String,
      enum: ['pending', 'confirmed', 'shipping', 'completed', 'cancelled', 'returned'],
      default: 'pending',
    },
    // Lý do hủy đơn hàng (lưu lại khi khách hoặc Admin hủy đơn)
    cancel_reason: { type: String, default: '' },
    // Lý do trả hàng / giao thất bại (lưu khi Admin chuyển đơn sang 'returned')
    return_reason: { type: String, default: '' },
    // Thời điểm tạo đơn hàng
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'orders' }
);

module.exports = mongoose.model('Order', orderSchema);
