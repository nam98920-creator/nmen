const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    order_code: { type: String, required: true, unique: true, trim: true },
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    voucher_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Voucher', default: null },
    receiver_name: { type: String, required: true, trim: true },
    receiver_phone: { type: String, required: true, trim: true },
    shipping_address: { type: String, required: true, trim: true },
    note: { type: String, default: '' },
    sub_total: { type: Number, required: true, min: 0 },
    shipping_fee: { type: Number, default: 0 },
    discount_amount: { type: Number, default: 0 },
    final_amount: { type: Number, required: true, min: 0 },
    order_status: {
      type: String,
      enum: ['pending', 'confirmed', 'shipping', 'completed', 'cancelled'],
      default: 'pending',
    },
    cancel_reason: { type: String, default: '' },
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'orders' }
);

module.exports = mongoose.model('Order', orderSchema);
