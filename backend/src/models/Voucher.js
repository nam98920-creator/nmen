const mongoose = require('mongoose');

const voucherSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, required: true, trim: true },
    discount_type: { type: String, enum: ['percent', 'fixed'], required: true },
    discount_value: { type: Number, required: true, min: 0 },
    max_discount: { type: Number, default: 0 },
    min_order_value: { type: Number, default: 0 },
    usage_limit: { type: Number, required: true, min: 1 },
    used_count: { type: Number, default: 0 },
    start_date: { type: Date, required: true },
    end_date: { type: Date, required: true },
    status: {
      type: String,
      enum: ['active', 'expired', 'disabled'],
      default: 'active',
    },
  },
  { collection: 'vouchers' }
);

module.exports = mongoose.model('Voucher', voucherSchema);
