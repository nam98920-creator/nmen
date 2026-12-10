/**
 * @file voucherController.js
 * @module Controller (Quản lý Mã giảm giá / Voucher)
 * @description Xử lý nghiệp vụ kiểm tra & áp dụng mã giảm giá khi đặt hàng, công khai danh sách
 * voucher còn hiệu lực cho khách hàng và CRUD quản lý voucher phía Quản trị viên.
 * Hàm `evaluateVoucher` còn được tái sử dụng trực tiếp trong `orderController` để tính giảm giá
 * ở phía server (không tin tưởng số tiền giảm do client gửi lên).
 *
 * Collection liên quan: Voucher.
 * Route liên kết: src/routes/voucherRoutes.js
 *
 * Danh sách hàm chính:
 * - isNonNegNumber(val)                    : Kiểm tra giá trị số hợp lệ không âm (>= 0)
 * - evaluateVoucher(voucher, subTotal)     : Kiểm tra hiệu lực voucher & tính tiền giảm (theo trần max_discount)
 * - getPublicVouchers(req, res, next)      : Lấy danh sách voucher công khai đang khả dụng
 * - applyVoucher(req, res, next)           : Kiểm tra áp dụng thử mã giảm giá ở bước giỏ hàng/checkout
 * - adminGetVouchers(req, res, next)       : Admin xem toàn bộ danh sách voucher
 * - adminCreateVoucher(req, res, next)     : Admin tạo mã giảm giá mới
 * - adminUpdateVoucher(req, res, next)     : Admin chỉnh sửa thông tin mã giảm giá
 * - adminUpdateVoucherStatus(req, res, next): Admin bật/tắt/đổi trạng thái voucher
 * - adminDeleteVoucher(req, res, next)     : Admin xóa vĩnh viễn mã giảm giá
 */

const mongoose = require('mongoose');
const Voucher = require('../models/Voucher');

/**
 * Kiểm tra một giá trị (number hoặc string số) có phải là số hữu hạn không âm (>= 0) hay không.
 *
 * @param {*} val - Giá trị đầu vào cần kiểm tra.
 * @returns {boolean} True nếu là số hợp lệ >= 0.
 */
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
 *
 * Quy trình kiểm tra gồm 5 điều kiện bắt buộc:
 * 1. Voucher tồn tại trong hệ thống.
 * 2. Trạng thái `status === 'active'`.
 * 3. Thời điểm hiện tại nằm trong khoảng `[start_date, end_date]`.
 * 4. Số lượt đã sử dụng `used_count < usage_limit`.
 * 5. Giá trị tạm tính `subTotal >= min_order_value`.
 *
 * Quy tắc tính tiền giảm:
 * - Nếu `discount_type === 'percent'`: tính phần trăm và giới hạn bởi trần `max_discount` (nếu `max_discount > 0`).
 * - Nếu `discount_type === 'fixed'`: giảm cố định `discount_value`.
 * - Cuối cùng chặn trần bằng `Math.min(discount_amount, subTotal)` để tiền giảm không vượt quá tổng tiền hàng.
 *
 * @param {Object|null} voucher - Document Voucher lấy từ MongoDB.
 * @param {number} subTotal - Tổng tiền hàng tạm tính (chưa gồm phí ship).
 * @returns {{ valid: boolean, message?: string, discount_amount?: number }} Kết quả đánh giá voucher.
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
    // Áp dụng trần giảm giá tối đa (max_discount) cho voucher giảm theo %
    if (voucher.max_discount > 0 && discount_amount > voucher.max_discount) {
      discount_amount = voucher.max_discount;
    }
  } else {
    discount_amount = voucher.discount_value;
  }

  // Không cho phép số tiền giảm vượt quá giá trị tạm tính của đơn hàng
  discount_amount = Math.min(discount_amount, subTotal);

  return { valid: true, discount_amount };
}

/**
 * Lấy danh sách các mã giảm giá công khai đang hoạt động, còn hạn và còn lượt sử dụng.
 *
 * @route GET /api/vouchers/public
 * @access Công khai (Public)
 * @returns {Array<Object>} Danh sách các Voucher khả dụng, sắp xếp theo ngày hết hạn gần nhất.
 */
async function getPublicVouchers(req, res, next) {
  try {
    const now = new Date();
    // Lọc các voucher đang active và còn trong khung thời gian hiệu lực
    const vouchers = await Voucher.find({
      status: 'active',
      start_date: { $lte: now },
      end_date: { $gte: now },
    })
      .sort({ end_date: 1 })
      .lean();

    // Chỉ giữ lại các voucher chưa dùng hết lượt giới hạn (used_count < usage_limit)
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
 * Kiểm tra và tính thử số tiền được giảm khi khách hàng nhập mã voucher ở bước thanh toán.
 *
 * @route POST /api/vouchers/apply
 * @access Khách hàng đã đăng nhập (protect + verifyCsrf)
 * @param {string} req.body.code - Mã giảm giá khách hàng nhập.
 * @param {number|string} req.body.sub_total - Giá trị đơn hàng tạm tính.
 * @returns {Object} { voucher, discount_amount, final_sub_total }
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

    // Chuẩn hóa mã code viết hoa trước khi tìm kiếm và kiểm tra bằng evaluateVoucher()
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
 * Quản trị viên lấy toàn bộ danh sách mã giảm giá (bao gồm cả hết hạn hoặc bị vô hiệu hóa).
 *
 * @route GET /api/admin/vouchers
 * @access Quản trị viên (protectAdmin + requireAdmin)
 * @returns {Array<Object>} Danh sách tất cả Voucher sắp xếp theo `start_date` giảm dần.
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
 * Quản trị viên tạo mới một mã giảm giá với đầy đủ ràng buộc nghiệp vụ.
 *
 * @route POST /api/admin/vouchers
 * @access Quản trị viên (protectAdmin + requireAdmin + verifyCsrf)
 * @param {string} req.body.code - Mã voucher (tự động trim & viết hoa, không trùng lặp).
 * @param {string} req.body.description - Mô tả điều kiện khuyến mãi.
 * @param {string} req.body.discount_type - Loại giảm giá ('percent' | 'fixed').
 * @param {number} req.body.discount_value - Giá trị giảm (% tối đa 100 hoặc số tiền VNĐ).
 * @param {number} [req.body.max_discount=0] - Mức giảm tối đa (áp dụng cho loại percent).
 * @param {number} [req.body.min_order_value=0] - Giá trị đơn tối thiểu để áp dụng.
 * @param {number} req.body.usage_limit - Tổng lượt sử dụng tối đa (số nguyên >= 1).
 * @param {string|Date} req.body.start_date - Thời điểm bắt đầu hiệu lực.
 * @param {string|Date} req.body.end_date - Thời điểm kết thúc (phải lớn hơn start_date).
 * @param {string} [req.body.status='active'] - Trạng thái ('active' | 'expired' | 'disabled').
 * @returns {Object} Bản ghi Voucher vừa tạo (HTTP 201).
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

    // Bước 1: Kiểm tra các trường bắt buộc và loại giảm giá hợp lệ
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

    // Bước 2: Kiểm tra tính hợp lệ của khoảng thời gian hiệu lực
    const startDate = new Date(start_date);
    const endDate = new Date(end_date);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
      return res.status(400).json({
        success: false,
        message: 'Ngày kết thúc phải lớn hơn ngày bắt đầu',
      });
    }

    // Bước 3: Kiểm tra trùng lặp mã code trong hệ thống
    const cleanCode = code.trim().toUpperCase();
    const existed = await Voucher.findOne({ code: cleanCode });
    if (existed) {
      return res.status(400).json({ success: false, message: 'Mã giảm giá đã tồn tại trong hệ thống' });
    }

    // Bước 4: Chuẩn hóa các giá trị tùy chọn (max_discount, min_order_value)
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

    // Bước 5: Lưu Voucher vào MongoDB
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
 * Quản trị viên cập nhật thông tin một mã giảm giá đã có.
 *
 * @route PUT /api/admin/vouchers/:id
 * @access Quản trị viên (protectAdmin + requireAdmin + verifyCsrf)
 * @param {string} req.params.id - ObjectId của voucher.
 * @returns {Object} Bản ghi Voucher sau khi lưu thay đổi.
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

    // Kiểm tra trùng mã code với các voucher khác nếu admin thay đổi code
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

    // Xác thực lại cặp ngày bắt đầu - kết thúc sau khi gán giá trị mới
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
 * Quản trị viên cập nhật nhanh trạng thái của mã giảm giá ('active' | 'expired' | 'disabled').
 *
 * @route PATCH /api/admin/vouchers/:id/status
 * @access Quản trị viên (protectAdmin + requireAdmin + verifyCsrf)
 * @param {string} req.params.id - ObjectId của voucher.
 * @param {string} req.body.status - Trạng thái mới.
 * @returns {Object} Bản ghi Voucher sau khi cập nhật.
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
 * Quản trị viên xóa vĩnh viễn một mã giảm giá khỏi hệ thống.
 *
 * @route DELETE /api/admin/vouchers/:id
 * @access Quản trị viên (protectAdmin + requireAdmin + verifyCsrf)
 * @param {string} req.params.id - ObjectId của voucher cần xóa.
 * @returns {Object} Kết quả xóa (data: null).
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
