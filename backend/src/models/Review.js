/**
 * @file Review.js
 * @module Model (Cấu trúc dữ liệu Mongoose)
 * @collection reviews — Một trong 14 Collections của cơ sở dữ liệu NMEN (MongoDB)
 *
 * Vai trò:
 * - Lưu trữ đánh giá sản phẩm (số sao 1..5 và bình luận) của khách hàng đã mua hàng.
 * - Liên kết với 3 collections: `products` (`product_id`), `users` (`user_id`), `orders` (`order_id`).
 * - Điểm quan trọng bảo vệ đồ án:
 *   + Compound unique index `{ user_id: 1, order_id: 1, product_id: 1 }` đảm bảo mỗi khách chỉ được
 *     đánh giá 1 lần cho một sản phẩm trong cùng một đơn hàng (và chỉ khi đơn đã hoàn thành).
 */
const mongoose = require('mongoose');

// Định nghĩa Schema cho collection `reviews`
const reviewSchema = new mongoose.Schema(
  {
    // Khóa ngoại tham chiếu tới sản phẩm được đánh giá (`Product`)
    product_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    // Khóa ngoại tham chiếu tới khách hàng viết đánh giá (`User`)
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Khóa ngoại tham chiếu tới đơn hàng đã mua sản phẩm này (`Order`) để xác thực đã mua hàng
    order_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    // Điểm đánh giá từ 1 đến 5 sao
    rating: { type: Number, required: true, min: 1, max: 5 },
    // Nội dung nhận xét chi tiết của khách hàng
    comment: { type: String, default: '' },
    // Trạng thái kiểm duyệt: 'visible' (hiển thị công khai), 'hidden' (Admin ẩn đánh giá vi phạm)
    status: { type: String, enum: ['visible', 'hidden'], default: 'visible' },
    // Thời điểm gửi đánh giá
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'reviews' }
);

// Chỉ mục duy nhất chống spam đánh giá trùng lặp cho cùng (user, order, product)
reviewSchema.index({ user_id: 1, order_id: 1, product_id: 1 }, { unique: true });

module.exports = mongoose.model('Review', reviewSchema);
