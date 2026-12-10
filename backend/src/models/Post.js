/**
 * @file Post.js
 * @module Model (Cấu trúc dữ liệu Mongoose)
 * @collection posts — Một trong 14 Collections của cơ sở dữ liệu NMEN (MongoDB)
 *
 * Vai trò:
 * - Lưu trữ bài viết tin tức/cẩm nang phối đồ thời trang nam trên Storefront.
 * - Liên kết với collection `users` qua khóa ngoại `author_id` (tài khoản Admin đăng bài).
 * - Được quản lý qua `/api/posts` (Storefront) và `/api/admin/posts` (Admin CMS).
 */
const mongoose = require('mongoose');

// Định nghĩa Schema cho collection `posts`
const postSchema = new mongoose.Schema(
  {
    // Khóa ngoại tham chiếu tới tác giả bài viết (`User`)
    author_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Tiêu đề bài viết
    title: { type: String, required: true, trim: true },
    // Đường dẫn tĩnh SEO duy nhất dùng để truy cập chi tiết bài viết (`/posts/:slug`)
    slug: { type: String, required: true, unique: true, trim: true },
    // Ảnh bìa đại diện cho bài viết
    thumbnail: { type: String, required: true },
    // Đoạn tóm tắt ngắn hiển thị ở danh sách bài viết
    summary: { type: String, default: '' },
    // Nội dung bài viết đầy đủ
    content: { type: String, required: true },
    // Số lượt xem bài viết (tăng khi khách đọc chi tiết bài viết)
    view_count: { type: Number, default: 0 },
    // Trạng thái xuất bản: 'published' (đã xuất bản công khai), 'draft' (bản nháp)
    status: { type: String, enum: ['published', 'draft'], default: 'published' },
    // Thời điểm tạo bài viết
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'posts' }
);

module.exports = mongoose.model('Post', postSchema);
