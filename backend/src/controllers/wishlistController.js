/**
 * @file wishlistController.js
 * @module Controller (Quản lý Danh sách Sản phẩm Yêu thích - Wishlist)
 * @description Xử lý các thao tác xem danh sách sản phẩm yêu thích của khách hàng,
 * thêm/bỏ yêu thích theo cơ chế toggle và xóa trực tiếp sản phẩm khỏi Wishlist.
 *
 * Collection liên quan: Wishlist, Product, ProductVariant (kèm populate Category).
 * Route liên kết: src/routes/wishlistRoutes.js
 *
 * Danh sách hàm chính:
 * - getWishlist(req, res, next)    : Lấy danh sách sản phẩm yêu thích kèm biến thể & tổng tồn kho
 * - toggleWishlist(req, res, next) : Thêm mới nếu chưa có, hoặc bỏ yêu thích nếu đã tồn tại
 * - removeWishlist(req, res, next) : Xóa hẳn 1 sản phẩm khỏi danh sách yêu thích của user
 */

const mongoose = require('mongoose');
const Wishlist = require('../models/Wishlist');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');

/**
 * Lấy danh sách sản phẩm yêu thích của khách hàng đang đăng nhập,
 * tự động lọc bỏ sản phẩm đã bị ẩn và đính kèm các biến thể đang hoạt động cùng tổng tồn kho.
 *
 * @route GET /api/wishlist
 * @access Khách hàng đã đăng nhập (protect)
 * @returns {Array<Object>} Danh sách các mục Wishlist kèm thông tin chi tiết `product`, `variants`, `total_stock`.
 */
async function getWishlist(req, res, next) {
  try {
    // Bước 1: Lấy danh sách Wishlist của user kèm thông tin sản phẩm và danh mục
    const items = await Wishlist.find({ user_id: req.user._id })
      .populate({
        path: 'product_id',
        populate: { path: 'category_id', select: 'name slug' },
      })
      .sort({ created_at: -1 })
      .lean();

    // Bước 2: Loại bỏ sản phẩm không tồn tại hoặc đã bị Admin ẩn ('hidden')
    const validItems = items.filter((i) => i.product_id && i.product_id.status !== 'hidden');
    const productIds = validItems.map((i) => i.product_id._id);

    // Bước 3: Truy vấn các biến thể đang hoạt động để tính tổng tồn kho từng sản phẩm
    const variants = await ProductVariant.find({
      product_id: { $in: productIds },
      status: 'active',
    }).lean();

    const variantMap = {};
    for (const v of variants) {
      const pid = String(v.product_id);
      if (!variantMap[pid]) variantMap[pid] = [];
      variantMap[pid].push(v);
    }

    // Bước 4: Đóng gói kết quả trả về cho giao diện Wishlist / Tài khoản khách hàng
    const result = validItems.map((i) => {
      const pVariants = variantMap[String(i.product_id._id)] || [];
      const total_stock = pVariants.reduce((s, v) => s + (v.stock || 0), 0);
      const activePrices = pVariants
        .map((v) => v.price)
        .filter((price) => typeof price === 'number' && Number.isFinite(price));
      const fallbackPrice =
        i.product_id.sale_price !== null && i.product_id.sale_price !== undefined
          ? i.product_id.sale_price
          : i.product_id.base_price;
      const min_variant_price = activePrices.length > 0 ? Math.min(...activePrices) : null;
      const max_variant_price = activePrices.length > 0 ? Math.max(...activePrices) : null;
      const effective_price = min_variant_price !== null ? min_variant_price : fallbackPrice;

      return {
        _id: i._id,
        created_at: i.created_at,
        product: {
          ...i.product_id,
          variants: pVariants,
          total_stock,
          effective_price,
          min_variant_price,
          max_variant_price,
        },
      };
    });

    return res.json({
      success: true,
      message: 'Lấy danh sách yêu thích thành công',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Thêm hoặc bỏ yêu thích một sản phẩm theo cơ chế Toggle (bật/tắt).
 * Nếu sản phẩm đã có trong Wishlist của user thì xóa đi; ngược lại thì tạo bản ghi mới.
 *
 * @route POST /api/wishlist/:productId
 * @access Khách hàng đã đăng nhập (protect + verifyCsrf)
 * @param {string} req.params.productId - ObjectId của sản phẩm.
 * @returns {Object} { wishlisted: boolean, product_id | item }
 */
async function toggleWishlist(req, res, next) {
  try {
    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ success: false, message: 'ID sản phẩm không hợp lệ' });
    }

    // Kiểm tra sản phẩm tồn tại và không bị ẩn trước khi thao tác Wishlist
    const product = await Product.findById(productId);
    if (!product || product.status === 'hidden') {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sản phẩm' });
    }

    // Kiểm tra sản phẩm đã nằm trong danh sách yêu thích của khách hàng chưa
    const existing = await Wishlist.findOne({
      user_id: req.user._id,
      product_id: productId,
    });

    // Nếu đã tồn tại -> xóa khỏi danh sách yêu thích (wishlisted: false)
    if (existing) {
      await Wishlist.findByIdAndDelete(existing._id);
      return res.json({
        success: true,
        message: 'Đã bỏ sản phẩm khỏi danh sách yêu thích',
        data: { wishlisted: false, product_id: productId },
      });
    }

    // Nếu chưa tồn tại -> thêm mới vào danh sách yêu thích (wishlisted: true)
    const created = await Wishlist.create({
      user_id: req.user._id,
      product_id: productId,
    });

    return res.status(201).json({
      success: true,
      message: 'Đã thêm sản phẩm vào danh sách yêu thích',
      data: { wishlisted: true, item: created },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Xóa trực tiếp một sản phẩm khỏi danh sách yêu thích của khách hàng hiện tại.
 *
 * @route DELETE /api/wishlist/:productId
 * @access Khách hàng đã đăng nhập (protect + verifyCsrf)
 * @param {string} req.params.productId - ObjectId của sản phẩm cần xóa khỏi Wishlist.
 * @returns {Object} { wishlisted: false, product_id }
 */
async function removeWishlist(req, res, next) {
  try {
    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ success: false, message: 'ID sản phẩm không hợp lệ' });
    }

    // Chỉ xóa bản ghi khớp đồng thời user_id của chính chủ và product_id
    await Wishlist.findOneAndDelete({
      user_id: req.user._id,
      product_id: productId,
    });

    return res.json({
      success: true,
      message: 'Đã xóa sản phẩm khỏi danh sách yêu thích',
      data: { wishlisted: false, product_id: productId },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getWishlist,
  toggleWishlist,
  removeWishlist,
};
