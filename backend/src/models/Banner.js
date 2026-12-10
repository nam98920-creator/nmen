/**
 * @file Banner.js
 * @module Model (Cấu trúc dữ liệu Mongoose)
 * @collection banners — Một trong 14 Collections của cơ sở dữ liệu NMEN (MongoDB)
 *
 * Vai trò:
 * - Lưu trữ danh sách banner quảng cáo/trình chiếu trên giao diện Storefront (trang chủ, khuyến mãi...).
 * - Được quản lý qua cụm API `/api/banners` (Storefront) và `/api/admin/banners` (Admin CMS).
 */
const mongoose = require('mongoose');

// Định nghĩa Schema cho collection `banners`
const bannerSchema = new mongoose.Schema(
  {
    // Tiêu đề banner dùng để hiển thị mô tả/alt ảnh và quản lý trong Admin CMS
    title: { type: String, required: true, trim: true },
    // Đường dẫn ảnh banner (URL nội bộ `/api/uploads/...` hoặc đường dẫn ảnh hợp lệ)
    image_url: { type: String, required: true },
    // Đường dẫn đích khi người dùng nhấp vào banner (mặc định dẫn tới trang danh sách sản phẩm)
    link_url: { type: String, default: '/products' },
    // Vị trí hiển thị banner trên giao diện (mặc định 'home_main' cho slider chính trang chủ)
    position: { type: String, default: 'home_main' },
    // Thứ tự sắp xếp hiển thị banner (số nhỏ hiển thị trước)
    sort_order: { type: Number, default: 0 },
    // Trạng thái hiển thị: 'active' (đang hiển thị công khai), 'hidden' (tạm ẩn)
    status: { type: String, enum: ['active', 'hidden'], default: 'active' },
  },
  { collection: 'banners' }
);

module.exports = mongoose.model('Banner', bannerSchema);
