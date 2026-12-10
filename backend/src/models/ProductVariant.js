/**
 * @file ProductVariant.js
 * @module Model (Cấu trúc dữ liệu Mongoose)
 * @collection product_variants — Một trong 14 Collections của cơ sở dữ liệu NMEN (MongoDB)
 *
 * Vai trò:
 * - Lưu trữ từng biến thể SKU cụ thể của một sản phẩm (kết hợp theo `size` và `color`), quản lý giá bán riêng và tồn kho `stock`.
 * - Liên kết tới `products` (`product_id`) và được tham chiếu trong `order_details` (`variant_id`).
 * - Điểm quan trọng bảo vệ đồ án:
 *   + Index kết hợp `{ product_id: 1, size: 1, color: 1 }` đặt `unique: true` ngăn tạo trùng cặp size + màu trong cùng 1 sản phẩm.
 *   + Khi đặt hàng/hủy đơn, tồn kho `stock` được trừ/hoàn nguyên tử bằng `$inc` có điều kiện kiểm tra `stock >= quantity`.
 */
const mongoose = require('mongoose');

// Định nghĩa Schema cho collection `product_variants`
const productVariantSchema = new mongoose.Schema(
  {
    // Khóa ngoại tham chiếu tới sản phẩm cha (`Product`)
    product_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    // Mã SKU duy nhất quản lý kho cho biến thể này (ví dụ: NMEN-SM01-BLK-M)
    sku: { type: String, required: true, unique: true, trim: true },
    // Kích cỡ (ví dụ: S, M, L, XL, 29, 30...)
    size: { type: String, required: true, trim: true },
    // Tên màu sắc (ví dụ: Đen, Trắng, Xanh Navy...)
    color: { type: String, required: true, trim: true },
    // Mã màu HEX phục vụ hiển thị chấm màu (swatch) trên giao diện chọn biến thể
    color_hex: { type: String, default: '#121316' },
    // Ảnh riêng của biến thể màu (nếu có)
    variant_image: { type: String, default: '' },
    // Giá bán thực tế của biến thể (VND, >= 0) — là nguồn sự thật để tính tiền đơn hàng
    price: { type: Number, required: true, min: 0 },
    // Số lượng tồn kho hiện có (>= 0)
    stock: { type: Number, required: true, default: 0, min: 0 },
    // Trạng thái biến thể: 'active' (còn kinh doanh), 'inactive' (ngừng bán)
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { collection: 'product_variants' }
);

// Chỉ mục duy nhất đảm bảo mỗi sản phẩm không thể có 2 biến thể trùng cả size và color
productVariantSchema.index({ product_id: 1, size: 1, color: 1 }, { unique: true });

module.exports = mongoose.model('ProductVariant', productVariantSchema);
