const mongoose = require('mongoose');
const Banner = require('../models/Banner');
const Post = require('../models/Post');
const Contact = require('../models/Contact');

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

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ==================== BANNERS ====================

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
