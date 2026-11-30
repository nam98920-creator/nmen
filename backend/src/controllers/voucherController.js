const mongoose = require('mongoose');
const Voucher = require('../models/Voucher');

function isNonNegNumber(val) {
  if (typeof val === 'number') return Number.isFinite(val) && val >= 0;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val.trim());
    return Number.isFinite(n) && n >= 0;
  }
  return false;
}

/**
 * Kiểm tra điều kiện hợp lệ của mã giảm giá và tính số tiền được giảm.
 */
function evaluateVoucher(voucher, subTotal) {
  const now = new Date();
  if (!voucher) {
    return { valid: false, message: 'Mã giảm giá không tồn tại' };
  }
  if (voucher.status !== 'active') {
    return { valid: false, message: 'Mã giảm giá hiện không khả dụng' };
  }
  if (now < new Date(voucher.start_date) || now > new Date(voucher.end_date)) {
    return { valid: false, message: 'Mã giảm giá đã hết hạn hoặc chưa đến thời gian áp dụng' };
  }
  if (voucher.used_count >= voucher.usage_limit) {
    return { valid: false, message: 'Mã giảm giá đã hết lượt sử dụng' };
  }
  if (subTotal < voucher.min_order_value) {
    return {
      valid: false,
      message: `Đơn hàng tối thiểu ${voucher.min_order_value.toLocaleString('vi-VN')}đ để áp dụng mã này`,
    };
  }

  let discount_amount = 0;
  if (voucher.discount_type === 'percent') {
    discount_amount = Math.round((subTotal * voucher.discount_value) / 100);
    if (voucher.max_discount > 0 && discount_amount > voucher.max_discount) {
      discount_amount = voucher.max_discount;
    }
  } else {
    discount_amount = voucher.discount_value;
  }

  discount_amount = Math.min(discount_amount, subTotal);

  return { valid: true, discount_amount };
}

/**
 * GET /api/vouchers/public
 */
async function getPublicVouchers(req, res, next) {
  try {
    const now = new Date();
    const vouchers = await Voucher.find({
      status: 'active',
      start_date: { $lte: now },
      end_date: { $gte: now },
    })
      .sort({ end_date: 1 })
      .lean();

    const available = vouchers.filter((v) => v.used_count < v.usage_limit);

    return res.json({
      success: true,
      message: 'Lấy danh sách mã giảm giá thành công',
      data: available,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/vouchers/apply
 */
async function applyVoucher(req, res, next) {
  try {
    const { code, sub_total } = req.body || {};

    if (typeof code !== 'string' || !code.trim()) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập mã giảm giá' });
    }

    if (!isNonNegNumber(sub_total)) {
      return res.status(400).json({ success: false, message: 'Giá trị tạm tính không hợp lệ' });
    }
    const subTotal = Number(sub_total);

    const cleanCode = code.trim().toUpperCase();
    const voucher = await Voucher.findOne({ code: cleanCode }).lean();
    const check = evaluateVoucher(voucher, subTotal);

    if (!check.valid) {
      return res.status(400).json({ success: false, message: check.message });
    }

    return res.json({
      success: true,
      message: 'Áp dụng mã giảm giá thành công',
      data: {
        voucher,
        discount_amount: check.discount_amount,
        final_sub_total: Math.max(0, subTotal - check.discount_amount),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/vouchers
 */
async function adminGetVouchers(req, res, next) {
  try {
    const vouchers = await Voucher.find().sort({ start_date: -1 }).lean();
    return res.json({
      success: true,
      message: 'Lấy danh sách mã giảm giá quản trị thành công',
      data: vouchers,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/vouchers
 */
async function adminCreateVoucher(req, res, next) {
  try {
    const {
      code,
      description,
      discount_type,
      discount_value,
      max_discount,
      min_order_value,
      usage_limit,
      start_date,
      end_date,
      status,
    } = req.body || {};

    if (typeof code !== 'string' || !code.trim() || typeof description !== 'string' || !description.trim()) {
      return res.status(400).json({ success: false, message: 'Mã code và mô tả không được để trống' });
    }
    if (!['percent', 'fixed'].includes(discount_type)) {
      return res.status(400).json({ success: false, message: 'Loại giảm giá không hợp lệ' });
    }
    if (!isNonNegNumber(discount_value)) {
      return res.status(400).json({ success: false, message: 'Giá trị giảm không hợp lệ' });
    }
    if (discount_type === 'percent' && Number(discount_value) > 100) {
      return res.status(400).json({ success: false, message: 'Phần trăm giảm giá tối đa là 100%' });
    }
    if (!isNonNegNumber(usage_limit) || !Number.isInteger(Number(usage_limit)) || Number(usage_limit) < 1) {
      return res.status(400).json({ success: false, message: 'Số lượt sử dụng phải là số nguyên lớn hơn 0' });
    }

    const startDate = new Date(start_date);
    const endDate = new Date(end_date);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
      return res.status(400).json({
        success: false,
        message: 'Ngày kết thúc phải lớn hơn ngày bắt đầu',
      });
    }

    const cleanCode = code.trim().toUpperCase();
    const existed = await Voucher.findOne({ code: cleanCode });
    if (existed) {
      return res.status(400).json({ success: false, message: 'Mã giảm giá đã tồn tại trong hệ thống' });
    }

    let parsedMaxDiscount = 0;
    if (max_discount !== undefined && max_discount !== '' && max_discount !== null) {
      if (!isNonNegNumber(max_discount)) {
        return res.status(400).json({
          success: false,
          message: 'Mức giảm tối đa không hợp lệ',
        });
      }
      parsedMaxDiscount = Number(max_discount);
    }

    let parsedMinOrder = 0;
    if (min_order_value !== undefined && min_order_value !== '' && min_order_value !== null) {
      if (!isNonNegNumber(min_order_value)) {
        return res.status(400).json({
          success: false,
          message: 'Giá trị đơn tối thiểu không hợp lệ',
        });
      }
      parsedMinOrder = Number(min_order_value);
    }

    const created = await Voucher.create({
      code: cleanCode,
      description: description.trim(),
      discount_type,
      discount_value: Number(discount_value),
      max_discount: parsedMaxDiscount,
      min_order_value: parsedMinOrder,
      usage_limit: Number(usage_limit),
      start_date: startDate,
      end_date: endDate,
      status: ['active', 'expired', 'disabled'].includes(status) ? status : 'active',
    });

    return res.status(201).json({
      success: true,
      message: 'Tạo mã giảm giá thành công',
      data: created,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/admin/vouchers/:id
 */
async function adminUpdateVoucher(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID voucher không hợp lệ' });
    }

    const voucher = await Voucher.findById(id);
    if (!voucher) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy mã giảm giá' });
    }

    const {
      code,
      description,
      discount_type,
      discount_value,
      max_discount,
      min_order_value,
      usage_limit,
      start_date,
      end_date,
      status,
    } = req.body || {};

    if (typeof code === 'string' && code.trim()) {
      const cleanCode = code.trim().toUpperCase();
      const dup = await Voucher.findOne({ code: cleanCode, _id: { $ne: id } });
      if (dup) {
        return res.status(400).json({ success: false, message: 'Mã giảm giá đã tồn tại' });
      }
      voucher.code = cleanCode;
    }

    if (typeof description === 'string' && description.trim()) voucher.description = description.trim();
    if (['percent', 'fixed'].includes(discount_type)) voucher.discount_type = discount_type;
    if (discount_value !== undefined) {
      if (!isNonNegNumber(discount_value)) {
        return res.status(400).json({ success: false, message: 'Giá trị giảm không hợp lệ' });
      }
      voucher.discount_value = Number(discount_value);
    }
    if (voucher.discount_type === 'percent' && voucher.discount_value > 100) {
      return res.status(400).json({
        success: false,
        message: 'Phần trăm giảm giá tối đa là 100%',
      });
    }
    if (max_discount !== undefined) {
      if (!isNonNegNumber(max_discount)) {
        return res.status(400).json({ success: false, message: 'Mức giảm tối đa không hợp lệ' });
      }
      voucher.max_discount = Number(max_discount);
    }
    if (min_order_value !== undefined) {
      if (!isNonNegNumber(min_order_value)) {
        return res.status(400).json({ success: false, message: 'Giá trị đơn tối thiểu không hợp lệ' });
      }
      voucher.min_order_value = Number(min_order_value);
    }
    if (usage_limit !== undefined) {
      if (!isNonNegNumber(usage_limit) || !Number.isInteger(Number(usage_limit)) || Number(usage_limit) < 1) {
        return res.status(400).json({
          success: false,
          message: 'Số lượt sử dụng phải là số nguyên lớn hơn 0',
        });
      }
      voucher.usage_limit = Number(usage_limit);
    }
    if (start_date) voucher.start_date = new Date(start_date);
    if (end_date) voucher.end_date = new Date(end_date);

    if (
      Number.isNaN(voucher.start_date.getTime()) ||
      Number.isNaN(voucher.end_date.getTime()) ||
      voucher.end_date <= voucher.start_date
    ) {
      return res.status(400).json({
        success: false,
        message: 'Thời gian hiệu lực không hợp lệ (ngày kết thúc phải lớn hơn ngày bắt đầu)',
      });
    }

    if (['active', 'expired', 'disabled'].includes(status)) voucher.status = status;

    await voucher.save();

    return res.json({
      success: true,
      message: 'Cập nhật mã giảm giá thành công',
      data: voucher,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/vouchers/:id/status
 */
async function adminUpdateVoucherStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID voucher không hợp lệ' });
    }
    if (!['active', 'expired', 'disabled'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Trạng thái voucher không hợp lệ' });
    }

    const updated = await Voucher.findByIdAndUpdate(id, { status }, { new: true });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy mã giảm giá' });
    }

    return res.json({
      success: true,
      message: 'Cập nhật trạng thái mã giảm giá thành công',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/admin/vouchers/:id
 */
async function adminDeleteVoucher(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'ID voucher không hợp lệ' });
    }

    const deleted = await Voucher.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy mã giảm giá' });
    }

    return res.json({
      success: true,
      message: 'Đã xóa mã giảm giá thành công',
      data: null,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  evaluateVoucher,
  getPublicVouchers,
  applyVoucher,
  adminGetVouchers,
  adminCreateVoucher,
  adminUpdateVoucher,
  adminUpdateVoucherStatus,
  adminDeleteVoucher,
};
