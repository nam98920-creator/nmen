/**
 * @file reviewController.js
 * @module Controller (Quản lý Đánh giá sản phẩm)
 * @description Xử lý nghiệp vụ xem đánh giá công khai theo sản phẩm, gửi đánh giá mới từ khách hàng
 * (bắt buộc đã mua và hoàn thành đơn hàng) và kiểm duyệt đánh giá phía quản trị.
 *
 * Collection liên quan: Review, Order, OrderDetail (kèm populate User, Product).
 * Route liên kết: src/routes/reviewRoutes.js
 *
 * Danh sách hàm chính:
 * - getProductReviews(req, res, next)       : Lấy đánh giá hiển thị của 1 sản phẩm + thống kê điểm sao
 * - createReview(req, res, next)            : Khách hàng gửi đánh giá (chỉ khi đơn hàng đã completed)
 * - adminGetReviews(req, res, next)         : Admin xem danh sách tất cả đánh giá có bộ lọc
 * - adminUpdateReviewStatus(req, res, next) : Admin ẩn/hiện đánh giá ('visible' | 'hidden')
 * - adminDeleteReview(req, res, next)       : Admin xóa vĩnh viễn đánh giá
 */

const mongoose = require('mongoose');
const Review = require('../models/Review');
const Order = require('../models/Order');
const OrderDetail = require('../models/OrderDetail');

/**
 * Lấy danh sách đánh giá đang hiển thị của một sản phẩm kèm điểm trung bình và phân bố sao.
 *
 * @route GET /api/reviews/product/:productId
 * @access Công khai (Public)
 * @param {string} req.params.productId - ObjectId của sản phẩm cần xem đánh giá.
 * @returns {Object} { reviews, avg_rating, total_reviews, rating_counts }
 */
async function getProductReviews(req, res, next) {
  try {
    const { productId } = req.params;
    // Kiểm tra định dạng ObjectId hợp lệ trước khi truy vấn MongoDB
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ success: false, message: 'ID sản phẩm không hợp lệ' });
    }

    // Chỉ lấy các đánh giá có trạng thái 'visible', kèm thông tin tên & ảnh đại diện người đánh giá
    const reviews = await Review.find({ product_id: productId, status: 'visible' })
      .populate('user_id', 'full_name avatar')
      .sort({ created_at: -1 })
      .lean();

    // Tính tổng điểm và đếm số lượng đánh giá theo từng mức 1..5 sao
    const rating_counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    for (const r of reviews) {
      sum += r.rating;
      if (rating_counts[r.rating] !== undefined) rating_counts[r.rating] += 1;
    }

    // Làm tròn điểm trung bình 1 chữ số thập phân (trả về 0 nếu chưa có đánh giá)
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
 * Khách hàng gửi đánh giá cho sản phẩm đã mua trong một đơn hàng đã hoàn thành.
 *
 * @route POST /api/reviews
 * @access Khách hàng đã đăng nhập (protect + verifyCsrf)
 * @param {string} req.body.product_id - ObjectId sản phẩm được đánh giá.
 * @param {string} req.body.order_id - ObjectId đơn hàng đã hoàn thành.
 * @param {number|string} req.body.rating - Điểm đánh giá (số nguyên từ 1 đến 5).
 * @param {string} [req.body.comment] - Nội dung nhận xét (tùy chọn).
 * @returns {Object} Bản ghi Review vừa được tạo (HTTP 201).
 */
async function createReview(req, res, next) {
  try {
    const { product_id, order_id, rating, comment } = req.body || {};

    // Bước 1: Kiểm tra tính hợp lệ của product_id và order_id
    if (!mongoose.isValidObjectId(product_id) || !mongoose.isValidObjectId(order_id)) {
      return res.status(400).json({ success: false, message: 'Mã đơn hàng hoặc sản phẩm không hợp lệ' });
    }

    // Bước 2: Kiểm tra điểm đánh giá phải là số nguyên trong khoảng 1..5
    const isValidRatingType =
      typeof rating === 'number' || (typeof rating === 'string' && rating.trim() !== '');
    const score = isValidRatingType ? Number(rating) : NaN;
    if (!Number.isInteger(score) || score < 1 || score > 5) {
      return res.status(400).json({ success: false, message: 'Điểm đánh giá phải là số nguyên từ 1 đến 5 sao' });
    }

    // Bước 3: Xác thực chính chủ khách hàng sở hữu đơn hàng ở trạng thái 'completed'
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

    // Bước 4: Kiểm tra sản phẩm có thực sự nằm trong chi tiết đơn hàng (OrderDetail) đó không
    const detail = await OrderDetail.findOne({ order_id, product_id }).lean();
    if (!detail) {
      return res.status(400).json({
        success: false,
        message: 'Sản phẩm này không nằm trong đơn hàng đã chọn',
      });
    }

    // Bước 5: Chống đánh giá trùng lặp (mỗi khách hàng chỉ được đánh giá 1 lần cho mỗi cặp order_id + product_id)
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

    // Bước 6: Tạo bản ghi đánh giá mới ở trạng thái hiển thị mặc định ('visible')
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
 * Quản trị viên lấy danh sách toàn bộ đánh giá, hỗ trợ lọc theo trạng thái và số sao.
 *
 * @route GET /api/admin/reviews
 * @access Quản trị viên (protectAdmin + requireAdmin)
 * @param {string} [req.query.status] - Lọc theo trạng thái ('visible' | 'hidden').
 * @param {string} [req.query.rating] - Lọc theo số sao (1..5).
 * @returns {Array<Object>} Danh sách đánh giá kèm thông tin user, product, order_code.
 */
async function adminGetReviews(req, res, next) {
  try {
    // Xây dựng điều kiện lọc an toàn theo whitelist giá trị hợp lệ
    const filter = {};
    if (typeof req.query.status === 'string' && ['visible', 'hidden'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.rating && [1, 2, 3, 4, 5].includes(parseInt(req.query.rating, 10))) {
      filter.rating = parseInt(req.query.rating, 10);
    }

    // Populate thông tin người mua, sản phẩm và mã đơn hàng phục vụ bảng kiểm duyệt Admin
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
 * Quản trị viên cập nhật trạng thái hiển thị hoặc ẩn của một đánh giá.
 *
 * @route PATCH /api/admin/reviews/:id/status
 * @access Quản trị viên (protectAdmin + requireAdmin + verifyCsrf)
 * @param {string} req.params.id - ObjectId của đánh giá.
 * @param {string} req.body.status - Trạng thái mới ('visible' | 'hidden').
 * @returns {Object} Bản ghi Review sau khi cập nhật.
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
 * Quản trị viên xóa vĩnh viễn một đánh giá khỏi cơ sở dữ liệu.
 *
 * @route DELETE /api/admin/reviews/:id
 * @access Quản trị viên (protectAdmin + requireAdmin + verifyCsrf)
 * @param {string} req.params.id - ObjectId của đánh giá cần xóa.
 * @returns {Object} Kết quả xóa (data: null).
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
