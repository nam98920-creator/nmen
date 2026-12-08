const mongoose = require('mongoose');
const Order = require('../models/Order');
const OrderDetail = require('../models/OrderDetail');
const Payment = require('../models/Payment');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const Voucher = require('../models/Voucher');
const Notification = require('../models/Notification');
const Review = require('../models/Review');
const { evaluateVoucher } = require('./voucherController');

const STATUS_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'cancelled'],
  shipping: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

const STATUS_LABELS = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao hàng',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
};

function buildDemoQrDataUri(content, amount) {
  const safeLabel = String(content || 'NMEN DEMO').replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
    <rect width="240" height="240" fill="#ffffff"/>
    <rect x="16" y="16" width="56" height="56" fill="none" stroke="#1b1c1a" stroke-width="8"/>
    <rect x="32" y="32" width="24" height="24" fill="#1b1c1a"/>
    <rect x="168" y="16" width="56" height="56" fill="none" stroke="#1b1c1a" stroke-width="8"/>
    <rect x="184" y="32" width="24" height="24" fill="#1b1c1a"/>
    <rect x="16" y="168" width="56" height="56" fill="none" stroke="#1b1c1a" stroke-width="8"/>
    <rect x="32" y="184" width="24" height="24" fill="#1b1c1a"/>
    <rect x="92" y="24" width="16" height="16" fill="#1b1c1a"/>
    <rect x="120" y="24" width="24" height="16" fill="#1b1c1a"/>
    <rect x="92" y="52" width="32" height="16" fill="#1b1c1a"/>
    <rect x="24" y="92" width="16" height="32" fill="#1b1c1a"/>
    <rect x="52" y="100" width="20" height="20" fill="#1b1c1a"/>
    <rect x="168" y="96" width="24" height="24" fill="#1b1c1a"/>
    <rect x="200" y="92" width="20" height="36" fill="#1b1c1a"/>
    <rect x="96" y="168" width="24" height="24" fill="#1b1c1a"/>
    <rect x="136" y="168" width="20" height="20" fill="#1b1c1a"/>
    <rect x="168" y="176" width="24" height="24" fill="#1b1c1a"/>
    <rect x="200" y="188" width="20" height="28" fill="#1b1c1a"/>
    <rect x="120" y="200" width="36" height="16" fill="#1b1c1a"/>
    <rect x="72" y="88" width="96" height="64" rx="6" fill="#fbf9f5" stroke="#775a19" stroke-width="2"/>
    <text x="120" y="113" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="bold" fill="#1b1c1a">QR DEMO</text>
    <text x="120" y="130" text-anchor="middle" font-family="sans-serif" font-size="9" fill="#775a19">${safeLabel}</text>
    <text x="120" y="144" text-anchor="middle" font-family="sans-serif" font-size="9" fill="#46464b">${Number(amount || 0).toLocaleString('vi-VN')}d</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function buildVietQrInfo(order, payment) {
  if (
    !payment ||
    payment.payment_method !== 'BANK_QR' ||
    payment.status !== 'unpaid' ||
    (order && order.order_status === 'cancelled')
  ) {
    return null;
  }

  const bank_id = (process.env.VIETQR_BANK_ID || 'MB').trim();
  const account_no = (process.env.VIETQR_ACCOUNT_NO || '0000000000').trim();
  const account_name = (process.env.VIETQR_ACCOUNT_NAME || 'TAI KHOAN DEMO NMEN').trim();
  const content =
    payment.transaction_code || `NMEN ${String(order.order_code || '').replace(/-/g, '')}`;
  const amount = order.final_amount;

  const is_demo =
    !account_no || /^0+$/.test(account_no) || account_no.toUpperCase().includes('DEMO');

  const qr_url = is_demo
    ? buildDemoQrDataUri(content, amount)
    : `https://img.vietqr.io/image/${bank_id}-${account_no}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(
        content
      )}&accountName=${encodeURIComponent(account_name)}`;

  return {
    bank_id,
    account_no,
    account_name,
    amount,
    content,
    is_demo,
    qr_url,
  };
}

async function syncProductsStockStatus(productIds) {
  const uniqueIds = Array.from(new Set(productIds.map((id) => String(id))));
  for (const pid of uniqueIds) {
    const product = await Product.findById(pid);
    if (!product || product.status === 'hidden') continue;

    const variants = await ProductVariant.find({ product_id: pid, status: 'active' })
      .select('stock')
      .lean();
    const totalStock = variants.reduce((s, v) => s + (v.stock || 0), 0);
    const nextStatus = totalStock > 0 ? 'active' : 'out';
    if (product.status !== nextStatus) {
      product.status = nextStatus;
      await product.save();
    }
  }
}

async function generateOrderCode() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const datePart = `${y}${m}${d}`;

  const startOfDay = new Date(y, now.getMonth(), now.getDate());
  const countToday = await Order.countDocuments({ created_at: { $gte: startOfDay } });

  let seq = countToday + 1;
  while (true) {
    const code = `ORD-${datePart}-${String(seq).padStart(2, '0')}`;
    const existed = await Order.findOne({ order_code: code }).select('_id').lean();
    if (!existed) return code;
    seq += 1;
  }
}

async function restoreOrderStockAndVoucher(order) {
  const details = await OrderDetail.find({ order_id: order._id }).lean();
  const productIds = [];

  for (const d of details) {
    await ProductVariant.findByIdAndUpdate(d.variant_id, { $inc: { stock: d.quantity } });
    productIds.push(d.product_id);
  }

  await syncProductsStockStatus(productIds);

  if (order.voucher_id) {
    await Voucher.findOneAndUpdate(
      { _id: order.voucher_id, used_count: { $gt: 0 } },
      { $inc: { used_count: -1 } }
    );
  }
}

/**
 * POST /api/orders
 */
async function createOrder(req, res, next) {
  try {
    const {
      receiver_name,
      receiver_phone,
      shipping_address,
      note,
      payment_method,
      voucher_code,
      items,
    } = req.body || {};

    if (
      typeof receiver_name !== 'string' ||
      !receiver_name.trim() ||
      typeof receiver_phone !== 'string' ||
      !receiver_phone.trim() ||
      typeof shipping_address !== 'string' ||
      !shipping_address.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập đầy đủ họ tên, số điện thoại và địa chỉ nhận hàng',
      });
    }

    if (!['COD', 'BANK_QR'].includes(payment_method)) {
      return res.status(400).json({
        success: false,
        message: 'Phương thức thanh toán phải là COD hoặc BANK_QR',
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Giỏ hàng không được để trống',
      });
    }

    // Gộp các dòng trùng variant_id nếu có
    const mergedMap = new Map();
    for (const rawItem of items) {
      if (!rawItem || !mongoose.isValidObjectId(rawItem.variant_id)) {
        return res.status(400).json({ success: false, message: 'Mã biến thể sản phẩm không hợp lệ' });
      }
      const isValidQtyType =
        typeof rawItem.quantity === 'number' ||
        (typeof rawItem.quantity === 'string' && rawItem.quantity.trim() !== '');
      const numQty = isValidQtyType ? Number(rawItem.quantity) : NaN;
      if (!Number.isInteger(numQty) || numQty < 1) {
        return res.status(400).json({
          success: false,
          message: 'Số lượng đặt mua phải là số nguyên lớn hơn 0',
        });
      }
      const vid = String(rawItem.variant_id);
      mergedMap.set(vid, (mergedMap.get(vid) || 0) + numQty);
    }

    // Đọc dữ liệu sản phẩm và biến thể thật từ MongoDB (không tin giá từ client)
    const preparedItems = [];
    let sub_total = 0;

    for (const [variantId, quantity] of mergedMap.entries()) {
      const variant = await ProductVariant.findById(variantId).lean();
      if (!variant || variant.status !== 'active') {
        return res.status(400).json({
          success: false,
          message: 'Một biến thể sản phẩm trong giỏ đã ngừng kinh doanh hoặc không tồn tại',
        });
      }

      const product = await Product.findById(variant.product_id).lean();
      if (!product || product.status !== 'active') {
        return res.status(400).json({
          success: false,
          message: `Sản phẩm ${product ? product.name : ''} hiện không khả dụng`,
        });
      }

      if (variant.stock < quantity) {
        return res.status(409).json({
          success: false,
          message: `Sản phẩm "${product.name}" (${variant.color} - Size ${variant.size}) chỉ còn ${variant.stock} chiếc trong kho`,
        });
      }

      const unit_price = variant.price;
      const total_price = unit_price * quantity;
      sub_total += total_price;

      preparedItems.push({
        product,
        variant,
        quantity,
        unit_price,
        total_price,
      });
    }

    // Kiểm tra mã giảm giá nếu có
    let appliedVoucher = null;
    let discount_amount = 0;

    if (typeof voucher_code === 'string' && voucher_code.trim()) {
      const cleanCode = voucher_code.trim().toUpperCase();
      const voucher = await Voucher.findOne({ code: cleanCode }).lean();
      const check = evaluateVoucher(voucher, sub_total);
      if (!check.valid) {
        return res.status(400).json({ success: false, message: check.message });
      }
      appliedVoucher = voucher;
      discount_amount = check.discount_amount;
    }

    // Tính phí vận chuyển và tổng thanh toán cuối
    const freeThreshold = Number(process.env.FREE_SHIPPING_THRESHOLD || 500000);
    const defaultShippingFee = Number(process.env.DEFAULT_SHIPPING_FEE || 35000);
    const shipping_fee = sub_total >= freeThreshold ? 0 : defaultShippingFee;
    const final_amount = Math.max(0, sub_total + shipping_fee - discount_amount);

    // Trừ tồn kho từng SKU bằng toán tử $inc và hoàn tác nếu gặp thiếu hàng đồng thời
    const decremented = [];
    for (const item of preparedItems) {
      const updatedVariant = await ProductVariant.findOneAndUpdate(
        {
          _id: item.variant._id,
          status: 'active',
          stock: { $gte: item.quantity },
        },
        { $inc: { stock: -item.quantity } },
        { new: true }
      );

      if (!updatedVariant) {
        for (const doneItem of decremented) {
          await ProductVariant.findByIdAndUpdate(doneItem.variant._id, {
            $inc: { stock: doneItem.quantity },
          });
        }
        return res.status(409).json({
          success: false,
          message: `Sản phẩm "${item.product.name}" (${item.variant.sku}) vừa hết tồn kho, vui lòng cập nhật lại giỏ hàng`,
        });
      }

      decremented.push(item);
    }

    // Tăng lượt sử dụng voucher nếu có
    if (appliedVoucher) {
      const updatedVoucher = await Voucher.findByIdAndUpdate(
        appliedVoucher._id,
        { $inc: { used_count: 1 } },
        { new: true }
      );
      if (!updatedVoucher || updatedVoucher.used_count > updatedVoucher.usage_limit) {
        if (updatedVoucher) {
          await Voucher.findByIdAndUpdate(appliedVoucher._id, { $inc: { used_count: -1 } });
        }
        for (const doneItem of decremented) {
          await ProductVariant.findByIdAndUpdate(doneItem.variant._id, {
            $inc: { stock: doneItem.quantity },
          });
        }
        return res.status(400).json({
          success: false,
          message: 'Mã giảm giá vừa hết lượt sử dụng',
        });
      }
    }

    let createdOrder = null;
    try {
      const order_code = await generateOrderCode();
      createdOrder = await Order.create({
        order_code,
        user_id: req.user._id,
        voucher_id: appliedVoucher ? appliedVoucher._id : null,
        receiver_name: receiver_name.trim(),
        receiver_phone: receiver_phone.trim(),
        shipping_address: shipping_address.trim(),
        note: typeof note === 'string' ? note.trim() : '',
        sub_total,
        shipping_fee,
        discount_amount,
        final_amount,
        order_status: 'pending',
      });

      const createdDetails = [];
      for (const item of preparedItems) {
        const detail = await OrderDetail.create({
          order_id: createdOrder._id,
          product_id: item.product._id,
          variant_id: item.variant._id,
          product_name: item.product.name,
          sku_snapshot: `${item.variant.sku} | ${item.variant.color} | Size ${item.variant.size}`,
          quantity: item.quantity,
          unit_price: item.unit_price,
          total_price: item.total_price,
        });
        createdDetails.push(detail);
      }

      const transaction_code =
        payment_method === 'BANK_QR' ? `NMEN ${order_code.replace(/-/g, '')}` : '';

      const payment = await Payment.create({
        order_id: createdOrder._id,
        payment_method,
        amount: final_amount,
        transaction_code,
        status: 'unpaid',
      });

      await Notification.create({
        user_id: req.user._id,
        order_id: createdOrder._id,
        title: `Đặt hàng thành công #${order_code}`,
        message: `Đơn hàng #${order_code} trị giá ${final_amount.toLocaleString('vi-VN')}đ đã được tiếp nhận và đang chờ xác nhận.`,
      });

      await syncProductsStockStatus(preparedItems.map((i) => i.product._id));

      return res.status(201).json({
        success: true,
        message: 'Đặt hàng thành công',
        data: {
          order: createdOrder,
          items: createdDetails,
          payment,
          vietqr: buildVietQrInfo(createdOrder, payment),
        },
      });
    } catch (dbErr) {
      if (createdOrder) {
        await Notification.deleteMany({ order_id: createdOrder._id }).catch(() => {});
        await OrderDetail.deleteMany({ order_id: createdOrder._id }).catch(() => {});
        await Payment.deleteMany({ order_id: createdOrder._id }).catch(() => {});
        await Order.findByIdAndDelete(createdOrder._id).catch(() => {});
      }
      for (const doneItem of decremented) {
        await ProductVariant.findByIdAndUpdate(doneItem.variant._id, {
          $inc: { stock: doneItem.quantity },
        }).catch(() => {});
      }
      if (appliedVoucher) {
        await Voucher.findOneAndUpdate(
          { _id: appliedVoucher._id, used_count: { $gt: 0 } },
          { $inc: { used_count: -1 } }
        ).catch(() => {});
      }
      throw dbErr;
    }
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/orders/my
 */
async function getMyOrders(req, res, next) {
  try {
    const filter = { user_id: req.user._id };
    if (
      typeof req.query.status === 'string' &&
      ['pending', 'confirmed', 'shipping', 'completed', 'cancelled'].includes(req.query.status)
    ) {
      filter.order_status = req.query.status;
    }

    const orders = await Order.find(filter)
      .populate('voucher_id', 'code description')
      .sort({ created_at: -1 })
      .lean();

    const orderIds = orders.map((o) => o._id);
    const [details, payments, reviews] = await Promise.all([
      OrderDetail.find({ order_id: { $in: orderIds } })
        .populate('product_id', 'slug thumbnail')
        .lean(),
      Payment.find({ order_id: { $in: orderIds } }).lean(),
      Review.find({ user_id: req.user._id, order_id: { $in: orderIds } })
        .select('order_id product_id')
        .lean(),
    ]);

    const reviewedKeys = new Set(
      reviews.map((r) => `${String(r.order_id)}:${String(r.product_id)}`)
    );

    const detailMap = {};
    for (const d of details) {
      const oid = String(d.order_id);
      const pid = String((d.product_id && d.product_id._id) || d.product_id);
      if (!detailMap[oid]) detailMap[oid] = [];
      detailMap[oid].push({
        ...d,
        is_reviewed: reviewedKeys.has(`${oid}:${pid}`),
      });
    }

    const paymentMap = {};
    for (const p of payments) {
      paymentMap[String(p.order_id)] = p;
    }

    const result = orders.map((o) => {
      const oid = String(o._id);
      const payment = paymentMap[oid] || null;
      return {
        ...o,
        items: detailMap[oid] || [],
        payment,
        vietqr: buildVietQrInfo(o, payment),
      };
    });

    return res.json({
      success: true,
      message: 'Lấy lịch sử đơn hàng thành công',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/orders/:id
 */
async function getMyOrderById(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID đơn hàng không hợp lệ' });
    }

    const order = await Order.findOne({ _id: id, user_id: req.user._id })
      .populate('voucher_id', 'code description discount_type discount_value')
      .lean();

    if (!order) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng' });
    }

    const [items, payment] = await Promise.all([
      OrderDetail.find({ order_id: order._id })
        .populate('product_id', 'slug thumbnail')
        .lean(),
      Payment.findOne({ order_id: order._id }).lean(),
    ]);

    return res.json({
      success: true,
      message: 'Lấy chi tiết đơn hàng thành công',
      data: {
        order,
        items,
        payment,
        vietqr: buildVietQrInfo(order, payment),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/orders/:id/cancel
 */
async function cancelMyOrder(req, res, next) {
  try {
    const { id } = req.params;
    const { cancel_reason } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID đơn hàng không hợp lệ' });
    }
    if (typeof cancel_reason !== 'string' || !cancel_reason.trim()) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập lý do hủy đơn hàng' });
    }

    const order = await Order.findOne({ _id: id, user_id: req.user._id });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng' });
    }

    if (order.order_status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Chỉ có thể hủy đơn hàng khi đang ở trạng thái Chờ xác nhận',
      });
    }

    order.order_status = 'cancelled';
    order.cancel_reason = cancel_reason.trim();
    await order.save();

    await restoreOrderStockAndVoucher(order);

    const payment = await Payment.findOne({ order_id: order._id });
    if (payment) {
      payment.status = payment.status === 'paid' ? 'refunded' : 'failed';
      await payment.save();
    }

    await Notification.create({
      user_id: order.user_id,
      order_id: order._id,
      title: `Đã hủy đơn hàng #${order.order_code}`,
      message: `Đơn hàng #${order.order_code} đã được hủy theo yêu cầu của bạn. Lý do: ${order.cancel_reason}`,
    });

    return res.json({
      success: true,
      message: 'Hủy đơn hàng thành công và đã hoàn trả tồn kho',
      data: order,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/orders
 */
async function adminGetOrders(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (
      typeof req.query.status === 'string' &&
      ['pending', 'confirmed', 'shipping', 'completed', 'cancelled'].includes(req.query.status)
    ) {
      filter.order_status = req.query.status;
    }

    if (typeof req.query.payment_method === 'string' && ['COD', 'BANK_QR'].includes(req.query.payment_method)) {
      const matchedPayments = await Payment.find({ payment_method: req.query.payment_method })
        .select('order_id')
        .lean();
      filter._id = { $in: matchedPayments.map((p) => p.order_id) };
    }

    if (
      (typeof req.query.fromDate === 'string' && req.query.fromDate.trim()) ||
      (typeof req.query.toDate === 'string' && req.query.toDate.trim())
    ) {
      filter.created_at = {};
      if (typeof req.query.fromDate === 'string' && req.query.fromDate.trim()) {
        const d = new Date(req.query.fromDate.trim());
        if (!Number.isNaN(d.getTime())) filter.created_at.$gte = d;
      }
      if (typeof req.query.toDate === 'string' && req.query.toDate.trim()) {
        const d = new Date(req.query.toDate.trim());
        if (!Number.isNaN(d.getTime())) {
          d.setUTCHours(23, 59, 59, 999);
          filter.created_at.$lte = d;
        }
      }
      if (!Object.keys(filter.created_at).length) delete filter.created_at;
    }

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const escaped = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ order_code: regex }, { receiver_name: regex }, { receiver_phone: regex }];
    }

    const [orders, total, allOrdersForCount] = await Promise.all([
      Order.find(filter)
        .populate('user_id', 'full_name email phone')
        .populate('voucher_id', 'code')
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
      Order.find().select('order_status').lean(),
    ]);

    const orderIds = orders.map((o) => o._id);
    const [details, payments] = await Promise.all([
      OrderDetail.find({ order_id: { $in: orderIds } }).lean(),
      Payment.find({ order_id: { $in: orderIds } }).lean(),
    ]);

    const detailMap = {};
    for (const d of details) {
      const oid = String(d.order_id);
      if (!detailMap[oid]) detailMap[oid] = [];
      detailMap[oid].push(d);
    }

    const paymentMap = {};
    for (const p of payments) {
      paymentMap[String(p.order_id)] = p;
    }

    const status_counts = {
      all: allOrdersForCount.length,
      pending: 0,
      confirmed: 0,
      shipping: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const o of allOrdersForCount) {
      if (status_counts[o.order_status] !== undefined) {
        status_counts[o.order_status] += 1;
      }
    }

    const items = orders.map((o) => ({
      ...o,
      items: detailMap[String(o._id)] || [],
      payment: paymentMap[String(o._id)] || null,
    }));

    return res.json({
      success: true,
      message: 'Lấy danh sách đơn hàng quản trị thành công',
      data: { items, status_counts },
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
 * GET /api/admin/orders/:id
 */
async function adminGetOrderById(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID đơn hàng không hợp lệ' });
    }

    const order = await Order.findById(id)
      .populate('user_id', 'full_name email phone address')
      .populate('voucher_id', 'code description discount_type discount_value')
      .lean();

    if (!order) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng' });
    }

    const [items, payment] = await Promise.all([
      OrderDetail.find({ order_id: order._id })
        .populate('product_id', 'slug thumbnail')
        .lean(),
      Payment.findOne({ order_id: order._id }).lean(),
    ]);

    return res.json({
      success: true,
      message: 'Lấy chi tiết đơn hàng thành công',
      data: {
        order,
        items,
        payment,
        vietqr: buildVietQrInfo(order, payment),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/orders/:id/status
 */
async function adminUpdateOrderStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { order_status, cancel_reason } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID đơn hàng không hợp lệ' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng' });
    }

    const allowedNext = STATUS_TRANSITIONS[order.order_status] || [];
    if (!allowedNext.includes(order_status)) {
      return res.status(400).json({
        success: false,
        message: `Không thể chuyển trạng thái đơn hàng từ "${STATUS_LABELS[order.order_status]}" sang "${
          STATUS_LABELS[order_status] || order_status
        }"`,
      });
    }

    order.order_status = order_status;
    if (order_status === 'cancelled') {
      order.cancel_reason =
        typeof cancel_reason === 'string' && cancel_reason.trim()
          ? cancel_reason.trim()
          : 'Quản trị viên hủy đơn hàng';
    }
    await order.save();

    const payment = await Payment.findOne({ order_id: order._id });

    if (order_status === 'cancelled') {
      await restoreOrderStockAndVoucher(order);
      if (payment) {
        if (payment.status === 'paid') {
          payment.status = 'refunded';
        } else {
          payment.status = 'failed';
        }
        await payment.save();
      }
    } else if (order_status === 'completed') {
      if (payment && payment.status !== 'paid') {
        payment.status = 'paid';
        payment.paid_at = new Date();
        await payment.save();
      }
      const details = await OrderDetail.find({ order_id: order._id }).lean();
      for (const d of details) {
        await Product.findByIdAndUpdate(d.product_id, { $inc: { sold_count: d.quantity } });
      }
    }

    await Notification.create({
      user_id: order.user_id,
      order_id: order._id,
      title: `Cập nhật đơn hàng #${order.order_code}`,
      message: `Đơn hàng #${order.order_code} đã chuyển sang trạng thái: ${STATUS_LABELS[order_status]}.`,
    });

    return res.json({
      success: true,
      message: `Đã cập nhật đơn hàng sang trạng thái "${STATUS_LABELS[order_status]}"`,
      data: { order, payment },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/orders/:id/payment
 */
async function adminUpdatePaymentStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status, transaction_code } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID đơn hàng không hợp lệ' });
    }
    if (!['unpaid', 'paid', 'failed', 'refunded'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái thanh toán không hợp lệ' });
    }

    const payment = await Payment.findOne({ order_id: id });
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy giao dịch thanh toán' });
    }

    payment.status = status;
    if (typeof transaction_code === 'string') {
      payment.transaction_code = transaction_code.trim();
    }
    if (status === 'paid' && !payment.paid_at) {
      payment.paid_at = new Date();
    } else if (status === 'unpaid') {
      payment.paid_at = null;
    }

    await payment.save();

    return res.json({
      success: true,
      message: 'Cập nhật trạng thái thanh toán thành công',
      data: payment,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createOrder,
  getMyOrders,
  getMyOrderById,
  cancelMyOrder,
  adminGetOrders,
  adminGetOrderById,
  adminUpdateOrderStatus,
  adminUpdatePaymentStatus,
};
