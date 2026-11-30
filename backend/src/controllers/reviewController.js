const mongoose = require('mongoose');
const Review = require('../models/Review');
const Order = require('../models/Order');
const OrderDetail = require('../models/OrderDetail');

/**
 * GET /api/reviews/product/:productId
 */
async function getProductReviews(req, res, next) {
  try {
    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ success: false, message: 'ID sản phẩm không hợp lệ' });
    }

    const reviews = await Review.find({ product_id: productId, status: 'visible' })
      .populate('user_id', 'full_name avatar')
      .sort({ created_at: -1 })
      .lean();

    const rating_counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    for (const r of reviews) {
      sum += r.rating;
      if (rating_counts[r.rating] !== undefined) rating_counts[r.rating] += 1;
    }

    const avg_rating = reviews.length > 0 ? Number((sum / reviews.length).toFixed(1)) : 0;

    return res.json({
      success: true,
      message: 'Lấy danh sách đánh giá thành công',
      data: {
        reviews,
        avg_rating,
        total_reviews: reviews.length,
        rating_counts,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/reviews
 */
async function createReview(req, res, next) {
  try {
    const { product_id, order_id, rating, comment } = req.body || {};

    if (!mongoose.isValidObjectId(product_id) || !mongoose.isValidObjectId(order_id)) {
      return res.status(400).json({ success: false, message: 'Mã đơn hàng hoặc sản phẩm không hợp lệ' });
    }

    const isValidRatingType =
      typeof rating === 'number' || (typeof rating === 'string' && rating.trim() !== '');
    const score = isValidRatingType ? Number(rating) : NaN;
    if (!Number.isInteger(score) || score < 1 || score > 5) {
      return res.status(400).json({ success: false, message: 'Điểm đánh giá phải là số nguyên từ 1 đến 5 sao' });
    }

    // Xác thực khách hàng có đơn hàng đã hoàn thành chứa sản phẩm này
    const order = await Order.findOne({
      _id: order_id,
      user_id: req.user._id,
      order_status: 'completed',
    }).lean();

    if (!order) {
      return res.status(400).json({
        success: false,
        message: 'Chỉ có thể đánh giá sản phẩm thuộc đơn hàng đã hoàn thành của bạn',
      });
    }

    const detail = await OrderDetail.findOne({ order_id, product_id }).lean();
    if (!detail) {
      return res.status(400).json({
        success: false,
        message: 'Sản phẩm này không nằm trong đơn hàng đã chọn',
      });
    }

    const existed = await Review.findOne({
      user_id: req.user._id,
      order_id,
      product_id,
    });
    if (existed) {
      return res.status(409).json({
        success: false,
        message: 'Bạn đã đánh giá sản phẩm này cho đơn hàng trên rồi',
      });
    }

    const review = await Review.create({
      product_id,
      user_id: req.user._id,
      order_id,
      rating: score,
      comment: typeof comment === 'string' ? comment.trim() : '',
      status: 'visible',
    });

    return res.status(201).json({
      success: true,
      message: 'Gửi đánh giá sản phẩm thành công',
      data: review,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/reviews
 */
async function adminGetReviews(req, res, next) {
  try {
    const filter = {};
    if (typeof req.query.status === 'string' && ['visible', 'hidden'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.rating && [1, 2, 3, 4, 5].includes(parseInt(req.query.rating, 10))) {
      filter.rating = parseInt(req.query.rating, 10);
    }

    const reviews = await Review.find(filter)
      .populate('user_id', 'full_name email')
      .populate('product_id', 'name slug thumbnail')
      .populate('order_id', 'order_code')
      .sort({ created_at: -1 })
      .lean();

    return res.json({
      success: true,
      message: 'Lấy danh sách đánh giá quản trị thành công',
      data: reviews,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/reviews/:id/status
 */
async function adminUpdateReviewStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID đánh giá không hợp lệ' });
    }
    if (!['visible', 'hidden'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái không hợp lệ' });
    }

    const updated = await Review.findByIdAndUpdate(id, { status }, { new: true });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đánh giá' });
    }

    return res.json({
      success: true,
      message: status === 'visible' ? 'Đã hiển thị đánh giá' : 'Đã ẩn đánh giá',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/admin/reviews/:id
 */
async function adminDeleteReview(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID đánh giá không hợp lệ' });
    }

    const deleted = await Review.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đánh giá' });
    }

    return res.json({
      success: true,
      message: 'Đã xóa đánh giá thành công',
      data: null,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getProductReviews,
  createReview,
  adminGetReviews,
  adminUpdateReviewStatus,
  adminDeleteReview,
};
