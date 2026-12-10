/**
 * @file Wishlist.js
 * @module Model (Cấu trúc dữ liệu Mongoose)
 * @collection wishlists — Một trong 14 Collections của cơ sở dữ liệu NMEN (MongoDB)
 *
 * Vai trò:
 * - Lưu trữ danh sách sản phẩm yêu thích của từng khách hàng.
 * - Kết nối quan hệ N-N giữa `users` (`user_id`) và `products` (`product_id`).
 * - Chỉ mục duy nhất `{ user_id: 1, product_id: 1 }` đảm bảo một khách hàng không lưu trùng cùng một sản phẩm.
 */
const mongoose = require('mongoose');

// Định nghĩa Schema cho collection `wishlists`
const wishlistSchema = new mongoose.Schema(
  {
    // Khóa ngoại tham chiếu tới tài khoản khách hàng (`User`)
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Khóa ngoại tham chiếu tới sản phẩm được yêu thích (`Product`)
    product_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    // Thời điểm thêm sản phẩm vào danh sách yêu thích
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'wishlists' }
);

// Chỉ mục duy nhất đảm bảo mỗi user chỉ thích một product tối đa 1 bản ghi
wishlistSchema.index({ user_id: 1, product_id: 1 }, { unique: true });

module.exports = mongoose.model('Wishlist', wishlistSchema);
