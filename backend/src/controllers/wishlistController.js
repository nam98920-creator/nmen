const mongoose = require('mongoose');
const Wishlist = require('../models/Wishlist');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');

/**
 * GET /api/wishlist
 */
async function getWishlist(req, res, next) {
  try {
    const items = await Wishlist.find({ user_id: req.user._id })
      .populate({
        path: 'product_id',
        populate: { path: 'category_id', select: 'name slug' },
      })
      .sort({ created_at: -1 })
      .lean();

    const validItems = items.filter((i) => i.product_id && i.product_id.status !== 'hidden');
    const productIds = validItems.map((i) => i.product_id._id);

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

    const result = validItems.map((i) => {
      const pVariants = variantMap[String(i.product_id._id)] || [];
      const total_stock = pVariants.reduce((s, v) => s + (v.stock || 0), 0);
      return {
        _id: i._id,
        created_at: i.created_at,
        product: {
          ...i.product_id,
          variants: pVariants,
          total_stock,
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
 * POST /api/wishlist/:productId (Toggle thêm/bỏ yêu thích)
 */
async function toggleWishlist(req, res, next) {
  try {
    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ success: false, message: 'ID sản phẩm không hợp lệ' });
    }

    const product = await Product.findById(productId);
    if (!product || product.status === 'hidden') {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sản phẩm' });
    }

    const existing = await Wishlist.findOne({
      user_id: req.user._id,
      product_id: productId,
    });

    if (existing) {
      await Wishlist.findByIdAndDelete(existing._id);
      return res.json({
        success: true,
        message: 'Đã bỏ sản phẩm khỏi danh sách yêu thích',
        data: { wishlisted: false, product_id: productId },
      });
    }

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
 * DELETE /api/wishlist/:productId
 */
async function removeWishlist(req, res, next) {
  try {
    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ success: false, message: 'ID sản phẩm không hợp lệ' });
    }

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
