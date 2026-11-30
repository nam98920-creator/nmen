const mongoose = require('mongoose');
const Category = require('../models/Category');
const Product = require('../models/Product');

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
 * GET /api/categories
 */
async function getCategories(req, res, next) {
  try {
    const categories = await Category.find({ status: 'active' })
      .sort({ sort_order: 1, created_at: 1 })
      .lean();

    const products = await Product.find({ status: { $ne: 'hidden' } })
      .select('category_id')
      .lean();

    const countMap = {};
    for (const p of products) {
      const cid = String(p.category_id);
      countMap[cid] = (countMap[cid] || 0) + 1;
    }

    const result = categories.map((c) => ({
      ...c,
      product_count: countMap[String(c._id)] || 0,
    }));

    return res.json({
      success: true,
      message: 'Lấy danh sách danh mục thành công',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/categories/:slug
 */
async function getCategoryBySlug(req, res, next) {
  try {
    const slug = String(req.params.slug || '').trim();
    const category = await Category.findOne({ slug, status: 'active' }).lean();
    if (!category) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy danh mục' });
    }

    const children = await Category.find({ parent_id: category._id, status: 'active' })
      .sort({ sort_order: 1 })
      .lean();

    return res.json({
      success: true,
      message: 'Lấy thông tin danh mục thành công',
      data: { ...category, children },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/categories
 */
async function adminGetCategories(req, res, next) {
  try {
    const [categories, products] = await Promise.all([
      Category.find().populate('parent_id', 'name slug').sort({ sort_order: 1, created_at: -1 }).lean(),
      Product.find().select('category_id').lean(),
    ]);

    const countMap = {};
    for (const p of products) {
      const cid = String(p.category_id);
      countMap[cid] = (countMap[cid] || 0) + 1;
    }

    const result = categories.map((c) => ({
      ...c,
      product_count: countMap[String(c._id)] || 0,
    }));

    return res.json({
      success: true,
      message: 'Lấy danh sách danh mục quản trị thành công',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/categories
 */
async function adminCreateCategory(req, res, next) {
  try {
    const { parent_id, name, slug, description, image_url, sort_order, status } = req.body || {};

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Tên danh mục không được để trống' });
    }

    const finalSlug = typeof slug === 'string' && slug.trim() ? makeSlug(slug) : makeSlug(name);
    if (!finalSlug) {
      return res.status(400).json({ success: false, message: 'Slug danh mục không hợp lệ' });
    }

    const existed = await Category.findOne({ slug: finalSlug });
    if (existed) {
      return res.status(400).json({ success: false, message: 'Đường dẫn slug danh mục đã tồn tại' });
    }

    let validParentId = null;
    if (parent_id) {
      if (!mongoose.isValidObjectId(parent_id)) {
        return res.status(400).json({ success: false, message: 'Danh mục cha không hợp lệ' });
      }
      const parentExists = await Category.findById(parent_id);
      if (!parentExists) {
        return res.status(400).json({ success: false, message: 'Danh mục cha không tồn tại' });
      }
      validParentId = parent_id;
    }

    const created = await Category.create({
      parent_id: validParentId,
      name: name.trim(),
      slug: finalSlug,
      description: typeof description === 'string' ? description.trim() : '',
      image_url: typeof image_url === 'string' ? image_url.trim() : '',
      sort_order: Number(sort_order) || 0,
      status: ['active', 'hidden'].includes(status) ? status : 'active',
    });

    return res.status(201).json({
      success: true,
      message: 'Tạo danh mục thành công',
      data: created,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/admin/categories/:id
 */
async function adminUpdateCategory(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID danh mục không hợp lệ' });
    }

    const category = await Category.findById(id);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy danh mục' });
    }

    const { parent_id, name, slug, description, image_url, sort_order, status } = req.body || {};

    if (parent_id !== undefined) {
      if (parent_id === null || parent_id === '') {
        category.parent_id = null;
      } else {
        if (!mongoose.isValidObjectId(parent_id) || String(parent_id) === id) {
          return res.status(400).json({ success: false, message: 'Danh mục cha không hợp lệ' });
        }
        const parentCat = await Category.findById(parent_id).lean();
        if (!parentCat) {
          return res.status(400).json({ success: false, message: 'Danh mục cha không tồn tại' });
        }
        if (parentCat.parent_id && String(parentCat.parent_id) === id) {
          return res.status(400).json({
            success: false,
            message: 'Không thể chọn danh mục con làm danh mục cha (tạo vòng lặp)',
          });
        }
        category.parent_id = parent_id;
      }
    }

    if (typeof name === 'string' && name.trim()) {
      category.name = name.trim();
    }

    if (typeof slug === 'string' && slug.trim()) {
      const nextSlug = makeSlug(slug);
      if (!nextSlug) {
        return res.status(400).json({ success: false, message: 'Slug danh mục không hợp lệ' });
      }
      const dup = await Category.findOne({ slug: nextSlug, _id: { $ne: id } });
      if (dup) {
        return res.status(400).json({ success: false, message: 'Đường dẫn slug danh mục đã tồn tại' });
      }
      category.slug = nextSlug;
    }

    if (typeof description === 'string') category.description = description.trim();
    if (typeof image_url === 'string') category.image_url = image_url.trim();
    if (sort_order !== undefined && !Number.isNaN(Number(sort_order))) {
      category.sort_order = Number(sort_order);
    }
    if (['active', 'hidden'].includes(status)) {
      category.status = status;
    }

    await category.save();

    return res.json({
      success: true,
      message: 'Cập nhật danh mục thành công',
      data: category,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/admin/categories/:id
 */
async function adminDeleteCategory(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID danh mục không hợp lệ' });
    }

    const hasChild = await Category.findOne({ parent_id: id });
    if (hasChild) {
      return res.status(400).json({
        success: false,
        message: 'Không thể xóa danh mục đang chứa danh mục con',
      });
    }

    const hasProduct = await Product.findOne({ category_id: id });
    if (hasProduct) {
      return res.status(400).json({
        success: false,
        message: 'Không thể xóa danh mục đang có sản phẩm',
      });
    }

    const deleted = await Category.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy danh mục' });
    }

    return res.json({
      success: true,
      message: 'Đã xóa danh mục thành công',
      data: null,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getCategories,
  getCategoryBySlug,
  adminGetCategories,
  adminCreateCategory,
  adminUpdateCategory,
  adminDeleteCategory,
};
