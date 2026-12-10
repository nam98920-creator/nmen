/**
 * @file OrderDetail.js
 * @module Model (Cấu trúc dữ liệu Mongoose)
 * @collection order_details — Một trong 14 Collections của cơ sở dữ liệu NMEN (MongoDB)
 *
 * Vai trò:
 * - Lưu trữ chi tiết từng dòng sản phẩm/biến thể thuộc một đơn hàng (quan hệ 1-N từ `orders`).
 * - Liên kết tới `orders` (`order_id`), `products` (`product_id`) và `product_variants` (`variant_id`).
 * - Điểm quan trọng phục vụ bảo vệ đồ án: Lưu `product_name`, `sku_snapshot` và `unit_price` dạng bản sao (snapshot)
 *   tại thời điểm đặt hàng, giúp lịch sử đơn hàng/hóa đơn không bị sai lệch nếu sau này shop đổi tên, đổi giá hoặc xóa SKU.
 */
const mongoose = require('mongoose');

// Định nghĩa Schema cho collection `order_details`
const orderDetailSchema = new mongoose.Schema(
  {
    // Khóa ngoại tham chiếu tới đơn hàng cha (`Order`)
    order_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    // Khóa ngoại tham chiếu tới sản phẩm gốc (`Product`)
    product_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    // Khóa ngoại tham chiếu tới biến thể SKU cụ thể (`ProductVariant`)
    variant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductVariant', required: true },
    // Snapshot tên sản phẩm tại thời điểm khách đặt hàng
    product_name: { type: String, required: true },
    // Snapshot thông tin mã SKU / kích cỡ / màu sắc tại thời điểm đặt hàng (tránh mất dữ liệu khi biến thể thay đổi)
    sku_snapshot: { type: String, required: true },
    // Số lượng mua của biến thể này (tối thiểu 1)
    quantity: { type: Number, required: true, min: 1 },
    // Đơn giá tại thời điểm đặt hàng (lấy từ DB khi tạo đơn, >= 0)
    unit_price: { type: Number, required: true, min: 0 },
    // Thành tiền của dòng hàng = unit_price * quantity (>= 0)
    total_price: { type: Number, required: true, min: 0 },
  },
  { collection: 'order_details' }
);

module.exports = mongoose.model('OrderDetail', orderDetailSchema);
