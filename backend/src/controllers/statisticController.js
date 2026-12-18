/**
 * @file statisticController.js
 * @module Controller (Báo cáo & Thống kê Dashboard Quản trị)
 * @description Tổng hợp các chỉ số KPI kinh doanh cho trang Dashboard Admin: doanh thu theo tháng/năm
 * (chỉ ghi nhận các đơn hàng có trạng thái 'completed'), tỷ lệ tăng trưởng so với tháng trước,
 * cơ cấu trạng thái đơn hàng, Top 5 sản phẩm bán chạy, biến thể SKU sắp hết hàng và 5 đơn chờ duyệt mới nhất.
 *
 * Collection liên quan: Order, OrderDetail, Payment, Product, ProductVariant, User.
 * Route liên kết: src/routes/statisticRoutes.js
 * Màn hình liên quan: Front-end trang Dashboard Quản trị (/admin).
 *
 * Danh sách hàm chính:
 * - getAdminStatistics(req, res, next) : Trả về toàn bộ số liệu tổng quan Dashboard theo năm
 */

const Order = require('../models/Order');
const OrderDetail = require('../models/OrderDetail');
const Payment = require('../models/Payment');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const User = require('../models/User');

/**
 * Thống kê doanh thu, đơn hàng, sản phẩm bán chạy và SKU sắp hết hàng bằng vòng lặp JS thuần.
 *
 * @route GET /api/admin/statistics
 * @access Quản trị viên (protectAdmin + requireAdmin)
 * @param {string} [req.query.year] - Năm cần thống kê biểu đồ doanh thu 12 tháng (mặc định năm hiện tại).
 * @returns {Object} { year, kpi, monthly_revenue, order_status_summary, top_products, low_stock_variants, recent_pending_orders }
 */
async function getAdminStatistics(req, res, next) {
  try {
    const now = new Date();
    const year = parseInt(req.query.year, 10) || now.getFullYear();

    // Bước 1: Truy vấn song song các tập dữ liệu nền tảng bằng Promise.all để tối ưu thời gian phản hồi
    const [
      allOrders,
      total_customers,
      new_customers_week,
      total_products,
      lowStockRaw,
      topProductsRaw,
      recentPendingRaw,
    ] = await Promise.all([
      Order.find().lean(),
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({
        role: 'customer',
        created_at: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      }),
      Product.countDocuments(),
      // Các biến thể đang bật bán có tồn kho <= 5 sản phẩm
      ProductVariant.find({ stock: { $lte: 5 }, status: 'active' })
        .populate('product_id', 'name slug thumbnail status')
        .sort({ stock: 1 })
        .lean(),
      // Top 5 sản phẩm không bị ẩn có lượt bán (sold_count) cao nhất
      Product.find({ status: { $ne: 'hidden' } }).sort({ sold_count: -1 }).limit(5).lean(),
      // 5 đơn hàng mới nhất đang chờ duyệt ('pending')
      Order.find({ order_status: 'pending' })
        .populate('user_id', 'full_name email phone')
        .sort({ created_at: -1 })
        .limit(5)
        .lean(),
    ]);

    // Loại bỏ các biến thể thuộc sản phẩm đã bị ẩn khỏi cảnh báo sắp hết hàng
    const low_stock_variants = lowStockRaw.filter(
      (v) => v.product_id && v.product_id.status !== 'hidden'
    );

    // Bước 2: Khởi tạo mảng doanh thu 12 tháng (tháng 1 -> 12)
    // Khởi tạo mảng doanh thu 12 tháng
    const monthly_revenue = [];
    for (let m = 1; m <= 12; m += 1) {
      monthly_revenue.push({ month: m, revenue: 0, order_count: 0 });
    }

    // Bộ đếm số lượng đơn hàng theo từng trạng thái
    const statusCounts = {
      pending: 0,
      confirmed: 0,
      shipping: 0,
      completed: 0,
      cancelled: 0,
      returned: 0,
    };

    // Xác định mốc tháng hiện tại và tháng trước (xử lý lùi năm nếu đang ở tháng 1)
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();
    const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
    const prevMonthYear = currentMonth === 1 ? currentYear - 1 : currentYear;

    let current_month_revenue = 0;
    let prev_month_revenue = 0;
    let total_year_revenue = 0;
    const completedOrderIds = [];

    // Bước 3: Duyệt qua toàn bộ đơn hàng để đếm trạng thái và tính doanh thu
    // Lưu ý nghiệp vụ: Chỉ đơn hàng có order_status === 'completed' mới được cộng vào doanh thu
    for (const order of allOrders) {
      if (statusCounts[order.order_status] !== undefined) {
        statusCounts[order.order_status] += 1;
      }

      const d = new Date(order.created_at);
      const oYear = d.getFullYear();
      const oMonth = d.getMonth() + 1;

      // Đếm tổng số đơn phát sinh theo từng tháng của năm đang xem
      if (oYear === year) {
        monthly_revenue[oMonth - 1].order_count += 1;
      }

      // Chỉ tính doanh thu thực nhận (final_amount) từ các đơn đã hoàn thành ('completed')
      if (order.order_status === 'completed') {
        completedOrderIds.push(order._id);
        if (oYear === year) {
          monthly_revenue[oMonth - 1].revenue += order.final_amount;
          total_year_revenue += order.final_amount;
        }
        if (oYear === currentYear && oMonth === currentMonth) {
          current_month_revenue += order.final_amount;
        }
        if (oYear === prevMonthYear && oMonth === prevMonth) {
          prev_month_revenue += order.final_amount;
        }
      }
    }

    // Bước 4: Tính phần trăm tăng trưởng doanh thu tháng hiện tại so với tháng trước
    let revenue_growth_percent = 0;
    if (prev_month_revenue > 0) {
      revenue_growth_percent = Number(
        (((current_month_revenue - prev_month_revenue) / prev_month_revenue) * 100).toFixed(1)
      );
    } else if (current_month_revenue > 0) {
      revenue_growth_percent = 100;
    }

    // Bước 5: Tổng hợp cơ cấu phần trăm theo từng trạng thái đơn hàng
    const totalOrdersCount = allOrders.length;
    const order_status_summary = Object.keys(statusCounts).map((status) => ({
      status,
      count: statusCounts[status],
      percent:
        totalOrdersCount > 0
          ? Number(((statusCounts[status] / totalOrdersCount) * 100).toFixed(1))
          : 0,
    }));

    // Bước 6: Tính toán số liệu Top 5 sản phẩm bán chạy (doanh thu thực tế từ đơn completed & tổng tồn kho)
    // Top 5 sản phẩm bán chạy (kèm doanh thu thực tế và tổng tồn kho)
    const topIds = topProductsRaw.map((p) => p._id);
    const [topVariants, topOrderDetails] = await Promise.all([
      ProductVariant.find({ product_id: { $in: topIds }, status: 'active' })
        .select('product_id stock')
        .lean(),
      // Chỉ truy vấn chi tiết đơn hàng thuộc các đơn đã hoàn thành (completedOrderIds)
      OrderDetail.find({
        product_id: { $in: topIds },
        order_id: { $in: completedOrderIds },
      })
        .select('product_id total_price')
        .lean(),
    ]);

    // Gom nhóm tổng tồn kho theo product_id
    const stockMap = {};
    for (const v of topVariants) {
      const pid = String(v.product_id);
      stockMap[pid] = (stockMap[pid] || 0) + (v.stock || 0);
    }

    // Gom nhóm tổng doanh thu thực tế (completed_order_revenue) theo product_id
    const revMap = {};
    for (const od of topOrderDetails) {
      const pid = String(od.product_id);
      revMap[pid] = (revMap[pid] || 0) + (od.total_price || 0);
    }

    const top_products = topProductsRaw.map((p) => {
      const pid = String(p._id);
      const unitPrice = p.sale_price !== null ? p.sale_price : p.base_price;
      return {
        _id: p._id,
        name: p.name,
        slug: p.slug,
        thumbnail: p.thumbnail,
        sold_count: p.sold_count,
        revenue: unitPrice * p.sold_count,
        completed_order_revenue: revMap[pid] || 0,
        total_stock: stockMap[pid] || 0,
      };
    });

    // Bước 7: Ghép thông tin thanh toán (Payment) vào danh sách 5 đơn chờ duyệt mới nhất
    // 5 đơn hàng chờ duyệt mới nhất kèm thông tin Payment
    const pendingIds = recentPendingRaw.map((o) => o._id);
    const pendingPayments = await Payment.find({ order_id: { $in: pendingIds } }).lean();
    const paymentMap = {};
    for (const pay of pendingPayments) {
      paymentMap[String(pay.order_id)] = pay;
    }

    const recent_pending_orders = recentPendingRaw.map((o) => ({
      ...o,
      payment: paymentMap[String(o._id)] || null,
    }));

    return res.json({
      success: true,
      message: 'Lấy thống kê báo cáo quản trị thành công',
      data: {
        year,
        kpi: {
          current_month_revenue,
          total_year_revenue,
          revenue_growth_percent,
          total_orders: totalOrdersCount,
          pending_orders: statusCounts.pending,
          total_customers,
          new_customers_week,
          total_products,
          low_stock_count: low_stock_variants.length,
        },
        monthly_revenue,
        order_status_summary,
        top_products,
        low_stock_variants,
        recent_pending_orders,
      },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { getAdminStatistics };
