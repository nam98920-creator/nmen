/**
 * @file Voucher.js
 * @module Model (Cấu trúc dữ liệu Mongoose)
 * @collection vouchers — Một trong 14 Collections của cơ sở dữ liệu NMEN (MongoDB)
 *
 * Vai trò:
 * - Lưu trữ mã giảm giá / khuyến mãi áp dụng khi thanh toán đơn hàng.
 * - Liên kết với collection `orders` thông qua `voucher_id`.
 * - Hỗ trợ 2 kiểu giảm: phần trăm (`percent`, giới hạn trần bởi `max_discount`) và số tiền cố định (`fixed`),
 *   cùng cơ chế kiểm soát lượt dùng (`used_count` / `usage_limit`) và khoảng thời gian hiệu lực (`start_date`..`end_date`).
 */
const mongoose = require('mongoose');

// Định nghĩa Schema cho collection `vouchers`
const voucherSchema = new mongoose.Schema(
  {
    // Mã voucher duy nhất, tự động viết hoa (ví dụ: NMEN10, FREESHIP...)
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    // Mô tả điều kiện hoặc nội dung ưu đãi của voucher
    description: { type: String, required: true, trim: true },
    // Loại giảm giá: 'percent' (theo %) hoặc 'fixed' (giảm thẳng số tiền VND)
    discount_type: { type: String, enum: ['percent', 'fixed'], required: true },
    // Giá trị giảm (% hoặc số tiền tùy theo `discount_type`, >= 0)
    discount_value: { type: Number, required: true, min: 0 },
    // Mức giảm tối đa (VND) áp dụng khi `discount_type === 'percent'` (0 nghĩa là không giới hạn trần)
    max_discount: { type: Number, default: 0 },
    // Giá trị đơn hàng tối thiểu (`sub_total`) để đủ điều kiện áp dụng voucher
    min_order_value: { type: Number, default: 0 },
    // Tổng số lượt sử dụng tối đa của voucher (>= 1)
    usage_limit: { type: Number, required: true, min: 1 },
    // Số lượt đã sử dụng thực tế (tăng nguyên tử bằng `$inc` khi tạo đơn và hoàn lại khi hủy đơn)
    used_count: { type: Number, default: 0 },
    // Ngày bắt đầu hiệu lực
    start_date: { type: Date, required: true },
    // Ngày hết hạn hiệu lực
    end_date: { type: Date, required: true },
    // Trạng thái voucher: 'active' (đang kích hoạt), 'expired' (hết hạn), 'disabled' (tạm khóa bởi Admin)
    status: {
      type: String,
      enum: ['active', 'expired', 'disabled'],
      default: 'active',
    },
  },
  { collection: 'vouchers' }
);

module.exports = mongoose.model('Voucher', voucherSchema);
