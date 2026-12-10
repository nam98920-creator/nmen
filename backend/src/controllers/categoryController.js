/**
 * @file categoryController.js
 * @description Phân hệ: Controller Quản lý Danh mục sản phẩm (Category Controller).
 *
 * Vai trò chính:
 * - Cung cấp danh sách danh mục đang hiển thị kèm số lượng sản phẩm cho Storefront.
 * - Xem chi tiết danh mục theo `slug` kèm các danh mục con trực thuộc.
 * - Cung cấp đầy đủ CRUD quản lý danh mục phân cấp cha-con (2 cấp) cho Admin CMS, có kiểm tra chống vòng lặp cha-con và bảo vệ toàn vẹn dữ liệu khi xóa.
 *
 * Collection sử dụng:
 * - `Category` (`categories`): thông tin danh mục, `parent_id`, `slug`, `sort_order`, `status`.
 * - `Product` (`products`): đếm số lượng sản phẩm theo `category_id` và kiểm tra ràng buộc trước khi xóa danh mục.
 *
 * Màn hình / Route liên quan:
 * - Storefront (Header Menu, Trang Danh mục/Sản phẩm): `/api/categories`, `/api/categories/:slug`
 * - Admin CMS (`/admin/categories`): `/api/admin/categories`, `/api/admin/categories/:id`
 *
 * Danh sách hàm export:
 * - `getCategories`: Lấy danh sách danh mục hoạt động kèm `product_count` (Public)
 * - `getCategoryBySlug`: Lấy chi tiết danh mục và danh mục con theo slug (Public)
 * - `adminGetCategories`: Lấy toàn bộ danh mục (kể cả ẩn) cho Admin (Admin)
 * - `adminCreateCategory`: Tạo mới danh mục (Admin + CSRF)
 * - `adminUpdateCategory`: Cập nhật danh mục & chống vòng lặp cha-con (Admin + CSRF)
 * - `adminDeleteCategory`: Xóa danh mục có kiểm tra ràng buộc danh mục con & sản phẩm (Admin + CSRF)
 */

const mongoose = require('mongoose');
const Category = require('../models/Category');
const Product = require('../models/Product');

/**
 * Helper chuyển chuỗi tiếng Việt có dấu thành đường dẫn URL thân thiện (slug).
 *
 * @param {string} text - Chuỗi đầu vào (tên hoặc slug thô).
 * @returns {string} Chuỗi slug chữ thường, chỉ gồm `a-z`, `0-9` và dấu gạch nối `-`.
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
 * Lấy danh sách danh mục đang hoạt động cho Storefront kèm số lượng sản phẩm.
 *
 * - Route: `GET /api/categories`
 * - Quyền truy cập: Công khai (Public)
 * - Đầu vào: Không yêu cầu tham số
 * - Luồng xử lý:
 *   1. Lấy tất cả `Category` có `status: 'active'`, sắp xếp theo `sort_order` tăng dần.
 *   2. Lấy danh sách `Product` không bị ẩn (`status: { $ne: 'hidden' }`) để đếm số lượng theo `category_id`.
 *   3. Gắn thêm trường `product_count` vào từng danh mục trả về.
 */
async function getCategories(req, res, next) {
  try {
    // === 1. TRUY VẤN DANH MỤC ACTIVE & SẢN PHẨM HIỂN THỊ ===
    const categories = await Category.find({ status: 'active' })
      .sort({ sort_order: 1, created_at: 1 })
      .lean();

    const products = await Product.find({ status: { $ne: 'hidden' } })
      .select('category_id')
      .lean();

    // === 2. GOM NHÓM ĐẾM SỐ SẢN PHẨM THEO CATEGORY_ID ===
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
 * Lấy thông tin chi tiết một danh mục theo `slug` cùng các danh mục con trực thuộc.
 *
 * - Route: `GET /api/categories/:slug`
 * - Quyền truy cập: Công khai (Public)
 * - Đầu vào (`req.params`): `{ slug }`
 * - Luồng xử lý:
 *   1. Tìm danh mục theo `slug` với `status: 'active'` (trả 404 nếu không có).
 *   2. Truy vấn thêm các danh mục con có `parent_id = category._id` và `status: 'active'`.
 *   3. Trả về đối tượng danh mục kèm mảng `children`.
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
 * Lấy toàn bộ danh mục (bao gồm danh mục ẩn) phục vụ màn hình Quản trị.
 *
 * - Route: `GET /api/admin/categories`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`)
 * - Đầu vào: Không yêu cầu tham số
 * - Luồng xử lý:
 *   1. Truy vấn song song toàn bộ `Category` (populate `parent_id`) và toàn bộ `Product` (`category_id`).
 *   2. Tính `product_count` cho từng danh mục để Admin biết danh mục nào đang có sản phẩm.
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
 * Tạo mới một danh mục sản phẩm (hỗ trợ danh mục gốc hoặc danh mục con).
 *
 * - Route: `POST /api/admin/categories`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào (`req.body`): `{ parent_id?, name, slug?, description?, image_url?, sort_order?, status? }`
 * - Luồng xử lý:
 *   1. Kiểm tra `name` không rỗng, tự sinh `slug` từ `name` nếu không truyền `slug`.
 *   2. Kiểm tra tính duy nhất của `slug` trong collection `Category`.
 *   3. Nếu có `parent_id`, kiểm tra `mongoose.isValidObjectId` (chống NoSQL Injection/CastError) và xác nhận danh mục cha tồn tại trong DB.
 *   4. Lưu document mới với trạng thái hợp lệ (`active` hoặc `hidden`).
 */
async function adminCreateCategory(req, res, next) {
  try {
    // === 1. VALIDATE TÊN & TẠO SLUG DUY NHẤT ===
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

    // === 2. KIỂM TRA DANH MỤC CHA (NẾU CÓ) VỚI VALIDATION OBJECTID ===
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
 * Cập nhật thông tin danh mục theo ID (có kiểm tra chống vòng lặp cha-con).
 *
 * - Route: `PUT /api/admin/categories/:id`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào:
 *   - `req.params`: `{ id }`
 *   - `req.body`: `{ parent_id?, name?, slug?, description?, image_url?, sort_order?, status? }`
 * - Luồng xử lý:
 *   1. Kiểm tra tính hợp lệ của `id` bằng `mongoose.isValidObjectId` và tìm danh mục hiện tại.
 *   2. Nếu cập nhật `parent_id`: kiểm tra `ObjectId` hợp lệ, không được chọn chính mình làm cha và không được chọn danh mục con của mình làm cha (tránh vòng lặp vô hạn).
 *   3. Nếu đổi `slug`: tạo slug sạch và kiểm tra trùng với các danh mục khác (`_id: { $ne: id }`).
 *   4. Cập nhật các trường cho phép và lưu xuống MongoDB.
 */
async function adminUpdateCategory(req, res, next) {
  try {
    // === 1. KIỂM TRA OBJECTID & TÌM DANH MỤC ===
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID danh mục không hợp lệ' });
    }

    const category = await Category.findById(id);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy danh mục' });
    }

    // === 2. CẬP NHẬT DANH MỤC CHA & CHỐNG TẠO VÒNG LẶP CHA-CON ===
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

    // === 3. CẬP NHẬT TÊN, SLUG (CHECK TRÙNG) & CÁC TRƯỜNG CÒN LẠI ===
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
 * Xóa danh mục theo ID (chặn xóa nếu còn danh mục con hoặc sản phẩm trực thuộc).
 *
 * - Route: `DELETE /api/admin/categories/:id`
 * - Quyền truy cập: Admin (`protectAdmin` + `requireAdmin`) + kiểm tra CSRF (`verifyCsrf`)
 * - Đầu vào (`req.params`): `{ id }`
 * - Luồng xử lý:
 *   1. Kiểm tra `ObjectId` hợp lệ.
 *   2. Kiểm tra xem danh mục có đang chứa danh mục con (`parent_id: id`) hoặc sản phẩm (`category_id: id`) hay không; nếu có thì từ chối xóa (400) để giữ toàn vẹn dữ liệu.
 *   3. Thực hiện `findByIdAndDelete` và trả 404 nếu không tìm thấy.
 */
async function adminDeleteCategory(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID danh mục không hợp lệ' });
    }

    // === RÀNG BUỘC TOÀN VẸN: KHÔNG XÓA KHI CÒN DANH MỤC CON HOẶC SẢN PHẨM ===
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
