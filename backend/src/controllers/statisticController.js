const Order = require('../models/Order');
const OrderDetail = require('../models/OrderDetail');
const Payment = require('../models/Payment');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const User = require('../models/User');

/**
 * GET /api/admin/statistics
 * Thống kê doanh thu, đơn hàng, sản phẩm bán chạy và SKU sắp hết hàng bằng vòng lặp JS thuần.
 */
async function getAdminStatistics(req, res, next) {
  try {
    const now = new Date();
    const year = parseInt(req.query.year, 10) || now.getFullYear();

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
      ProductVariant.find({ stock: { $lte: 5 }, status: 'active' })
        .populate('product_id', 'name slug thumbnail status')
        .sort({ stock: 1 })
        .lean(),
      Product.find({ status: { $ne: 'hidden' } }).sort({ sold_count: -1 }).limit(5).lean(),
      Order.find({ order_status: 'pending' })
        .populate('user_id', 'full_name email phone')
        .sort({ created_at: -1 })
        .limit(5)
        .lean(),
    ]);

    const low_stock_variants = lowStockRaw.filter(
      (v) => v.product_id && v.product_id.status !== 'hidden'
    );

    // Khởi tạo mảng doanh thu 12 tháng
    const monthly_revenue = [];
    for (let m = 1; m <= 12; m += 1) {
      monthly_revenue.push({ month: m, revenue: 0, order_count: 0 });
    }

    const statusCounts = {
      pending: 0,
      confirmed: 0,
      shipping: 0,
      completed: 0,
      cancelled: 0,
    };

    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();
    const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
    const prevMonthYear = currentMonth === 1 ? currentYear - 1 : currentYear;

    let current_month_revenue = 0;
    let prev_month_revenue = 0;
    let total_year_revenue = 0;
    const completedOrderIds = [];

    for (const order of allOrders) {
      if (statusCounts[order.order_status] !== undefined) {
        statusCounts[order.order_status] += 1;
      }

      const d = new Date(order.created_at);
      const oYear = d.getFullYear();
      const oMonth = d.getMonth() + 1;

      if (oYear === year) {
        monthly_revenue[oMonth - 1].order_count += 1;
      }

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

    let revenue_growth_percent = 0;
    if (prev_month_revenue > 0) {
      revenue_growth_percent = Number(
        (((current_month_revenue - prev_month_revenue) / prev_month_revenue) * 100).toFixed(1)
      );
    } else if (current_month_revenue > 0) {
      revenue_growth_percent = 100;
    }

    const totalOrdersCount = allOrders.length;
    const order_status_summary = Object.keys(statusCounts).map((status) => ({
      status,
      count: statusCounts[status],
      percent:
        totalOrdersCount > 0
          ? Number(((statusCounts[status] / totalOrdersCount) * 100).toFixed(1))
          : 0,
    }));

    // Top 5 sản phẩm bán chạy (kèm doanh thu thực tế và tổng tồn kho)
    const topIds = topProductsRaw.map((p) => p._id);
    const [topVariants, topOrderDetails] = await Promise.all([
      ProductVariant.find({ product_id: { $in: topIds }, status: 'active' })
        .select('product_id stock')
        .lean(),
      OrderDetail.find({
        product_id: { $in: topIds },
        order_id: { $in: completedOrderIds },
      })
        .select('product_id total_price')
        .lean(),
    ]);

    const stockMap = {};
    for (const v of topVariants) {
      const pid = String(v.product_id);
      stockMap[pid] = (stockMap[pid] || 0) + (v.stock || 0);
    }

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
