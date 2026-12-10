/**
 * @file contentController.js
 * @description Phân hệ: Controller Quản lý Nội dung & Tương tác (Banner, Bài viết Blog, Liên hệ/Tư vấn).
 *
 * Vai trò chính:
 * - Cung cấp API đọc Banner, Bài viết (có phân trang, tìm kiếm, tăng lượt xem) và gửi yêu cầu Liên hệ cho Storefront.
 * - Cung cấp bộ API CRUD Banner, Bài viết (Post) và quản lý/phản hồi Liên hệ (Contact) cho Admin CMS.
 *
 * Collection sử dụng:
 * - `Banner` (`banners`): quản lý ảnh banner theo vị trí (`position`) và thứ tự hiển thị (`sort_order`).
 * - `Post` (`posts`): bài viết tin tức/thời trang (`slug`, `author_id`, `view_count`, `status`).
 * - `Contact` (`contacts`): yêu cầu liên hệ/tư vấn từ khách hàng (`user_id`, `status`, `admin_reply`).
 *
 * Màn hình / Route liên quan:
 * - Storefront (Trang chủ, `/posts`, `/posts/[slug]`, `/contact`):
 *   `GET /api/banners`, `GET /api/posts`, `GET /api/posts/:slug`, `POST /api/contacts`
 * - Admin CMS (`/admin/banners`, `/admin/posts`, `/admin/contacts`):
 *   `GET/POST/PUT/DELETE /api/admin/banners(/:id)`, `GET/POST/PUT/DELETE /api/admin/posts(/:id)`, `GET/PATCH /api/admin/contacts(/:id)`
 *
 * Danh sách hàm export:
 * - Banner: `getBanners`, `adminGetBanners`, `adminCreateBanner`, `adminUpdateBanner`, `adminDeleteBanner`
 * - Post: `getPosts`, `getPostBySlug`, `adminGetPosts`, `adminCreatePost`, `adminUpdatePost`, `adminDeletePost`
 * - Contact: `createContact`, `adminGetContacts`, `adminReplyContact`
 */

const mongoose = require('mongoose');
const Banner = require('../models/Banner');
const Post = require('../models/Post');
const Contact = require('../models/Contact');

/**
 * Helper chuyển tiêu đề tiếng Việt thành chuỗi slug URL hợp lệ (loại bỏ dấu & ký tự đặc biệt).
 *
 * @param {string} text - Tiêu đề hoặc slug cần chuẩn hóa.
 * @returns {string} Chuỗi slug chữ thường.
 */
function makeSlug(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Helper thoát các ký tự đặc biệt của biểu thức chính quy (RegExp).
 * Chống ReDoS / lỗi cú pháp Regex khi người dùng tìm kiếm bằng ký tự như `*`, `+`, `?`, `(`, `)`...
 *
 * @param {string} text - Chuỗi từ khóa tìm kiếm thô từ query.
 * @returns {string} Chuỗi đã được escape an toàn cho `new RegExp(...)`.
 */
function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ==================== BANNERS ====================

/**
 * Lấy danh sách banner đang kích hoạt (`active`) hiển thị trên Storefront.
 *
 * - Route: `GET /api/banners`
 * - Quyền truy cập: Công khai (Public)
 * - Đầu vào (`req.query`): `{ position? }` (ví dụ: `home_main`, `home_sub`...)
 * - Luồng xử lý: Lọc các banner `status: 'active'`, lọc thêm theo `position` nếu có và sắp xếp tăng dần theo `sort_order`.
 */
async function getBanners(req, res, next) {
  try {
    const filter = { status: 'active' };
    if (typeof req.query.position === 'string' && req.query.position.trim()) {
      filter.position = req.query.position.trim();
    }
    const banners = await Banner.find(filter).sort({ sort_order: 1 }).lean();
    return res.json({
      success: true,
      message: 'Lấy danh sách banner thành công',
      data: banners,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Lấy toàn bộ danh sách banner (kể cả ẩn) cho màn hình Quản trị.
 *
 * - Route: `GET /api/admin/banners`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`)
 * - Đầu vào: Không yêu cầu tham số
 * - Luồng xử lý: Truy vấn tất cả `Banner`, sắp xếp theo `position` và `sort_order`.
 */
async function adminGetBanners(req, res, next) {
  try {
    const banners = await Banner.find().sort({ position: 1, sort_order: 1 }).lean();
    return res.json({
      success: true,
      message: 'Lấy danh sách banner quản trị thành công',
      data: banners,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Tạo banner quảng cáo mới trong Admin CMS.
 *
 * - Route: `POST /api/admin/banners`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào (`req.body`): `{ title, image_url, link_url?, position?, sort_order?, status? }`
 * - Luồng xử lý: Kiểm tra bắt buộc `title` và `image_url`, gán giá trị mặc định cho `link_url` (`/products`), `position` (`home_main`) rồi tạo document mới.
 */
async function adminCreateBanner(req, res, next) {
  try {
    const { title, image_url, link_url, position, sort_order, status } = req.body || {};
    if (typeof title !== 'string' || !title.trim() || typeof image_url !== 'string' || !image_url.trim()) {
      return res.status(400).json({ success: false, message: 'Tiêu đề và ảnh banner không được để trống' });
    }

    const created = await Banner.create({
      title: title.trim(),
      image_url: image_url.trim(),
      link_url: typeof link_url === 'string' && link_url.trim() ? link_url.trim() : '/products',
      position: typeof position === 'string' && position.trim() ? position.trim() : 'home_main',
      sort_order: Number(sort_order) || 0,
      status: ['active', 'hidden'].includes(status) ? status : 'active',
    });

    return res.status(201).json({
      success: true,
      message: 'Tạo banner thành công',
      data: created,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Cập nhật thông tin banner theo ID.
 *
 * - Route: `PUT /api/admin/banners/:id`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào: `req.params.id`, `req.body` (`title?`, `image_url?`, `link_url?`, `position?`, `sort_order?`, `status?`)
 * - Luồng xử lý: Kiểm tra `ObjectId` hợp lệ, tìm banner (404 nếu không thấy), cập nhật các trường hợp lệ và lưu DB.
 */
async function adminUpdateBanner(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID banner không hợp lệ' });
    }

    const banner = await Banner.findById(id);
    if (!banner) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy banner' });
    }

    const { title, image_url, link_url, position, sort_order, status } = req.body || {};
    if (typeof title === 'string' && title.trim()) banner.title = title.trim();
    if (typeof image_url === 'string' && image_url.trim()) banner.image_url = image_url.trim();
    if (typeof link_url === 'string' && link_url.trim()) banner.link_url = link_url.trim();
    if (typeof position === 'string' && position.trim()) banner.position = position.trim();
    if (sort_order !== undefined && !Number.isNaN(Number(sort_order))) {
      banner.sort_order = Number(sort_order);
    }
    if (['active', 'hidden'].includes(status)) banner.status = status;

    await banner.save();

    return res.json({
      success: true,
      message: 'Cập nhật banner thành công',
      data: banner,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Xóa vĩnh viễn banner theo ID.
 *
 * - Route: `DELETE /api/admin/banners/:id`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào (`req.params`): `{ id }`
 * - Luồng xử lý: Kiểm tra `ObjectId` hợp lệ, gọi `Banner.findByIdAndDelete(id)` và trả 404 nếu không tồn tại.
 */
async function adminDeleteBanner(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID banner không hợp lệ' });
    }

    const deleted = await Banner.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy banner' });
    }

    return res.json({
      success: true,
      message: 'Đã xóa banner thành công',
      data: null,
    });
  } catch (error) {
    next(error);
  }
}

// ==================== POSTS ====================

/**
 * Lấy danh sách bài viết đã xuất bản (`published`) cho Storefront kèm phân trang & tìm kiếm.
 *
 * - Route: `GET /api/posts`
 * - Quyền truy cập: Công khai (Public)
 * - Đầu vào (`req.query`): `{ page?, limit? (tối đa 50), search? }`
 * - Luồng xử lý:
 *   1. Chuẩn hóa tham số phân trang (`page`, `limit`).
 *   2. Nếu có `search`, dùng `escapeRegex` tạo regex tìm kiếm không phân biệt hoa thường trên `title` và `summary`.
 *   3. Truy vấn song song danh sách bài viết (populate `author_id`) và tổng số bài viết để trả về `pagination`.
 */
async function getPosts(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const filter = { status: 'published' };
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [{ title: regex }, { summary: regex }];
    }

    const [posts, total] = await Promise.all([
      Post.find(filter)
        .populate('author_id', 'full_name avatar')
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Post.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      message: 'Lấy danh sách bài viết thành công',
      data: posts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Lấy chi tiết bài viết đã xuất bản theo `slug` và tự động tăng lượt xem (`view_count`).
 *
 * - Route: `GET /api/posts/:slug`
 * - Quyền truy cập: Công khai (Public)
 * - Đầu vào (`req.params`): `{ slug }`
 * - Luồng xử lý: Dùng `findOneAndUpdate` với điều kiện `{ slug, status: 'published' }` và toán tử atomic `$inc: { view_count: 1 }` để tăng view an toàn, trả về bài viết sau cập nhật.
 */
async function getPostBySlug(req, res, next) {
  try {
    const slug = String(req.params.slug || '').trim();
    const post = await Post.findOneAndUpdate(
      { slug, status: 'published' },
      { $inc: { view_count: 1 } },
      { new: true }
    )
      .populate('author_id', 'full_name avatar')
      .lean();

    if (!post) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài viết' });
    }

    return res.json({
      success: true,
      message: 'Lấy chi tiết bài viết thành công',
      data: post,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Lấy toàn bộ danh sách bài viết (kể cả bản nháp `draft`) cho Admin CMS.
 *
 * - Route: `GET /api/admin/posts`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`)
 * - Đầu vào: Không yêu cầu tham số
 * - Luồng xử lý: Truy vấn tất cả `Post`, populate `author_id` (`full_name`, `email`), sắp xếp mới nhất lên đầu.
 */
async function adminGetPosts(req, res, next) {
  try {
    const posts = await Post.find()
      .populate('author_id', 'full_name email')
      .sort({ created_at: -1 })
      .lean();

    return res.json({
      success: true,
      message: 'Lấy danh sách bài viết quản trị thành công',
      data: posts,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Tạo bài viết mới (mặc định gán tác giả từ tài khoản Admin đang đăng nhập `req.user._id`).
 *
 * - Route: `POST /api/admin/posts`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào (`req.body`): `{ title, slug?, thumbnail, summary?, content, status? ('published'|'draft') }`
 * - Luồng xử lý:
 *   1. Kiểm tra bắt buộc `title`, `thumbnail`, `content`.
 *   2. Sinh `slug` chuẩn hóa và kiểm tra không trùng lặp trong `Post`.
 *   3. Lưu bài viết với `author_id: req.user._id`.
 */
async function adminCreatePost(req, res, next) {
  try {
    const { title, slug, thumbnail, summary, content, status } = req.body || {};

    if (
      typeof title !== 'string' ||
      !title.trim() ||
      typeof thumbnail !== 'string' ||
      !thumbnail.trim() ||
      typeof content !== 'string' ||
      !content.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Tiêu đề, ảnh đại diện và nội dung bài viết không được để trống',
      });
    }

    const finalSlug = typeof slug === 'string' && slug.trim() ? makeSlug(slug) : makeSlug(title);
    if (!finalSlug) {
      return res.status(400).json({ success: false, message: 'Đường dẫn slug bài viết không hợp lệ' });
    }
    const dup = await Post.findOne({ slug: finalSlug });
    if (dup) {
      return res.status(400).json({ success: false, message: 'Đường dẫn slug bài viết đã tồn tại' });
    }

    const created = await Post.create({
      author_id: req.user._id,
      title: title.trim(),
      slug: finalSlug,
      thumbnail: thumbnail.trim(),
      summary: typeof summary === 'string' ? summary.trim() : '',
      content: content.trim(),
      status: ['published', 'draft'].includes(status) ? status : 'published',
    });

    return res.status(201).json({
      success: true,
      message: 'Đăng bài viết thành công',
      data: created,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Cập nhật bài viết theo ID.
 *
 * - Route: `PUT /api/admin/posts/:id`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào: `req.params.id`, `req.body` (`title?`, `slug?`, `thumbnail?`, `summary?`, `content?`, `status?`)
 * - Luồng xử lý: Kiểm tra `ObjectId`, tìm bài viết, nếu đổi `slug` thì check trùng loại trừ chính nó (`_id: { $ne: id }`), cập nhật và lưu lại.
 */
async function adminUpdatePost(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID bài viết không hợp lệ' });
    }

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài viết' });
    }

    const { title, slug, thumbnail, summary, content, status } = req.body || {};
    if (typeof title === 'string' && title.trim()) post.title = title.trim();
    if (typeof slug === 'string' && slug.trim()) {
      const nextSlug = makeSlug(slug);
      if (!nextSlug) {
        return res.status(400).json({ success: false, message: 'Đường dẫn slug bài viết không hợp lệ' });
      }
      const dup = await Post.findOne({ slug: nextSlug, _id: { $ne: id } });
      if (dup) {
        return res.status(400).json({ success: false, message: 'Đường dẫn slug bài viết đã tồn tại' });
      }
      post.slug = nextSlug;
    }
    if (typeof thumbnail === 'string' && thumbnail.trim()) post.thumbnail = thumbnail.trim();
    if (typeof summary === 'string') post.summary = summary.trim();
    if (typeof content === 'string' && content.trim()) post.content = content.trim();
    if (['published', 'draft'].includes(status)) post.status = status;

    await post.save();

    return res.json({
      success: true,
      message: 'Cập nhật bài viết thành công',
      data: post,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Xóa bài viết theo ID.
 *
 * - Route: `DELETE /api/admin/posts/:id`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào (`req.params`): `{ id }`
 * - Luồng xử lý: Kiểm tra `ObjectId`, gọi `Post.findByIdAndDelete(id)` và trả 404 nếu không tìm thấy.
 */
async function adminDeletePost(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID bài viết không hợp lệ' });
    }

    const deleted = await Post.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài viết' });
    }

    return res.json({
      success: true,
      message: 'Đã xóa bài viết thành công',
      data: null,
    });
  } catch (error) {
    next(error);
  }
}

// ==================== CONTACTS ====================

/**
 * Tiếp nhận yêu cầu liên hệ / tư vấn từ khách hàng (hỗ trợ cả khách vãng lai và khách đã đăng nhập).
 *
 * - Route: `POST /api/contacts`
 * - Quyền truy cập: Công khai / Tùy chọn đăng nhập (`optionalAuth`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào (`req.body`): `{ full_name, email, phone?, subject, message }`
 * - Luồng xử lý:
 *   1. Validate các trường bắt buộc (`full_name`, `email`, `subject`, `message`) và kiểm tra định dạng email.
 *   2. Gắn `user_id` nếu người dùng đang đăng nhập (`req.user._id`), ngược lại là `null`.
 *   3. Lưu vào collection `Contact` với trạng thái khởi tạo `status: 'new'`.
 */
async function createContact(req, res, next) {
  try {
    const { full_name, email, phone, subject, message } = req.body || {};

    if (
      typeof full_name !== 'string' ||
      !full_name.trim() ||
      typeof email !== 'string' ||
      !email.trim() ||
      typeof subject !== 'string' ||
      !subject.trim() ||
      typeof message !== 'string' ||
      !message.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập đầy đủ họ tên, email, chủ đề và nội dung liên hệ',
      });
    }

    const cleanEmail = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Định dạng email không hợp lệ',
      });
    }

    const created = await Contact.create({
      user_id: req.user ? req.user._id : null,
      full_name: full_name.trim(),
      email: cleanEmail,
      phone: typeof phone === 'string' ? phone.trim() : '',
      subject: subject.trim(),
      message: message.trim(),
      status: 'new',
    });

    return res.status(201).json({
      success: true,
      message: 'Gửi yêu cầu tư vấn thành công. Đội ngũ NMEN sẽ phản hồi sớm nhất!',
      data: created,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Lấy danh sách yêu cầu liên hệ của khách hàng trong Admin CMS.
 *
 * - Route: `GET /api/admin/contacts`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`)
 * - Đầu vào (`req.query`): `{ status? ('new'|'replied'|'closed') }`
 * - Luồng xử lý: Lọc theo `status` nếu hợp lệ, populate thông tin `user_id` (`full_name`, `email`), sắp xếp mới nhất trước.
 */
async function adminGetContacts(req, res, next) {
  try {
    const filter = {};
    if (typeof req.query.status === 'string' && ['new', 'replied', 'closed'].includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const contacts = await Contact.find(filter)
      .populate('user_id', 'full_name email')
      .sort({ created_at: -1 })
      .lean();

    return res.json({
      success: true,
      message: 'Lấy danh sách liên hệ thành công',
      data: contacts,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Quản trị viên cập nhật phản hồi hoặc thay đổi trạng thái xử lý yêu cầu liên hệ.
 *
 * - Route: `PATCH /api/admin/contacts/:id`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào:
 *   - `req.params`: `{ id }`
 *   - `req.body`: `{ admin_reply?, status? ('new'|'replied'|'closed') }`
 * - Luồng xử lý:
 *   1. Kiểm tra `ObjectId` hợp lệ và tìm document `Contact`.
 *   2. Cập nhật `admin_reply`; nếu không truyền `status` nhưng có nội dung phản hồi thì tự động chuyển `status = 'replied'`.
 */
async function adminReplyContact(req, res, next) {
  try {
    const { id } = req.params;
    const { admin_reply, status } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID liên hệ không hợp lệ' });
    }

    const contact = await Contact.findById(id);
    if (!contact) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy yêu cầu liên hệ' });
    }

    if (typeof admin_reply === 'string') {
      contact.admin_reply = admin_reply.trim();
    }
    if (['new', 'replied', 'closed'].includes(status)) {
      contact.status = status;
    } else if (contact.admin_reply) {
      contact.status = 'replied';
    }

    await contact.save();

    return res.json({
      success: true,
      message: 'Cập nhật phản hồi liên hệ thành công',
      data: contact,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getBanners,
  adminGetBanners,
  adminCreateBanner,
  adminUpdateBanner,
  adminDeleteBanner,
  getPosts,
  getPostBySlug,
  adminGetPosts,
  adminCreatePost,
  adminUpdatePost,
  adminDeletePost,
  createContact,
  adminGetContacts,
  adminReplyContact,
};
