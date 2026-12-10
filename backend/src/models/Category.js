/**
 * @file Category.js
 * @module Model (Cấu trúc dữ liệu Mongoose)
 * @collection categories — Một trong 14 Collections của cơ sở dữ liệu NMEN (MongoDB)
 *
 * Vai trò:
 * - Lưu trữ cây danh mục sản phẩm thời trang nam (hỗ trợ danh mục cha - con thông qua tự tham chiếu `parent_id`).
 * - Liên kết với collection `products` (mỗi Product tham chiếu `category_id` tới `Category`).
 * - Được sử dụng bởi `/api/categories` (Storefront) và `/api/admin/categories` (Admin).
 */
const mongoose = require('mongoose');

// Định nghĩa Schema cho collection `categories`
const categorySchema = new mongoose.Schema(
  {
    // Khóa ngoại tự tham chiếu tới Category cha (null nếu là danh mục gốc cấp 1)
    parent_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    // Tên danh mục hiển thị (ví dụ: Áo sơ mi, Quần tây...)
    name: { type: String, required: true, trim: true },
    // Đường dẫn thân thiện SEO (duy nhất trên toàn collection, dùng để lọc/truy vấn `/categories/:slug`)
    slug: { type: String, required: true, unique: true, trim: true },
    // Mô tả ngắn về danh mục
    description: { type: String, default: '' },
    // Ảnh đại diện cho danh mục
    image_url: { type: String, default: '' },
    // Thứ tự ưu tiên hiển thị trên menu/trang chủ
    sort_order: { type: Number, default: 0 },
    // Trạng thái danh mục: 'active' (hiển thị), 'hidden' (ẩn khỏi Storefront)
    status: { type: String, enum: ['active', 'hidden'], default: 'active' },
    // Thời điểm tạo danh mục
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'categories' }
);

module.exports = mongoose.model('Category', categorySchema);
