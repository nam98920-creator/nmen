/**
 * @file Payment.js
 * @module Model (Cấu trúc dữ liệu Mongoose)
 * @collection payments — Một trong 14 Collections của cơ sở dữ liệu NMEN (MongoDB)
 *
 * Vai trò:
 * - Lưu trữ thông tin thanh toán của từng đơn hàng theo quan hệ 1-1 (`order_id` đặt `unique: true`).
 * - Hỗ trợ 2 phương thức thanh toán: `COD` (Thanh toán khi nhận hàng) và `BANK_QR` (Chuyển khoản ngân hàng qua mã QR).
 * - Được cập nhật bởi cụm API đơn hàng `/api/orders` và `/api/admin/orders/:id/payment`.
 */
const mongoose = require('mongoose');

// Định nghĩa Schema cho collection `payments`
const paymentSchema = new mongoose.Schema(
  {
    // Khóa ngoại tham chiếu 1-1 tới `Order` (unique đảm bảo mỗi đơn hàng chỉ có 1 bản ghi thanh toán)
    order_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    // Phương thức thanh toán: 'COD' (tiền mặt khi nhận) hoặc 'BANK_QR' (chuyển khoản QR)
    payment_method: { type: String, enum: ['COD', 'BANK_QR'], required: true },
    // Số tiền cần thanh toán (khớp với `final_amount` của đơn hàng, >= 0)
    amount: { type: Number, required: true, min: 0 },
    // Mã giao dịch ngân hàng / mã đối soát (nếu thanh toán chuyển khoản)
    transaction_code: { type: String, default: '' },
    // Trạng thái thanh toán:
    // - 'unpaid': Chưa thanh toán
    // - 'paid': Đã thanh toán
    // - 'failed': Thanh toán thất bại
    // - 'refunded': Đã hoàn tiền
    status: {
      type: String,
      enum: ['unpaid', 'paid', 'failed', 'refunded'],
      default: 'unpaid',
    },
    // Thời điểm xác nhận đã thanh toán thành công (null nếu chưa thanh toán)
    paid_at: { type: Date, default: null },
    // Thời điểm khởi tạo bản ghi thanh toán
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'payments' }
);

module.exports = mongoose.model('Payment', paymentSchema);
