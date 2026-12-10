/**
 * @file Product.js
 * @module Model (Cấu trúc dữ liệu Mongoose)
 * @collection products — Một trong 14 Collections của cơ sở dữ liệu NMEN (MongoDB)
 *
 * Vai trò:
 * - Lưu trữ thông tin sản phẩm thời trang nam ở mức tổng quát (tên, giá gốc, giá khuyến mãi, mô tả, ảnh...).
 * - Liên kết với `categories` (`category_id`) và là cha của nhiều biến thể trong `product_variants` (`ProductVariant`).
 * - Cũng được tham chiếu bởi `order_details`, `reviews` và `wishlists`.
 */
const mongoose = require('mongoose');

// Định nghĩa Schema cho collection `products`
const productSchema = new mongoose.Schema(
  {
    // Khóa ngoại tham chiếu tới danh mục sản phẩm (`Category`)
    category_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    // Tên sản phẩm
    name: { type: String, required: true, trim: true },
    // Slug SEO duy nhất dùng cho URL chi tiết sản phẩm (`/products/:slug`)
    slug: { type: String, required: true, unique: true, trim: true },
    // Giá niêm yết gốc của sản phẩm (VND, >= 0)
    base_price: { type: Number, required: true, min: 0 },
    // Giá khuyến mãi (null nếu sản phẩm không giảm giá)
    sale_price: { type: Number, default: null },
    // Ảnh đại diện chính của sản phẩm
    thumbnail: { type: String, required: true },
    // Bộ sưu tập các ảnh chi tiết bổ sung của sản phẩm
    gallery: { type: [String], default: [] },
    // Chất liệu vải/sản phẩm (ví dụ: Cotton 100%, Linen...)
    material: { type: String, default: '' },
    // Mô tả chi tiết sản phẩm
    description: { type: String, default: '' },
    // Tổng số lượng đã bán (dùng để sắp xếp sản phẩm bán chạy/nổi bật)
    sold_count: { type: Number, default: 0 },
    // Trạng thái kinh doanh: 'active' (đang bán), 'hidden' (tạm ẩn), 'out' (hết hàng)
    status: { type: String, enum: ['active', 'hidden', 'out'], default: 'active' },
    // Thời điểm tạo sản phẩm
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'products' }
);

module.exports = mongoose.model('Product', productSchema);
