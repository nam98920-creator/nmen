const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    order_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    payment_method: { type: String, enum: ['COD', 'BANK_QR'], required: true },
    amount: { type: Number, required: true, min: 0 },
    transaction_code: { type: String, default: '' },
    status: {
      type: String,
      enum: ['unpaid', 'paid', 'failed', 'refunded'],
      default: 'unpaid',
    },
    paid_at: { type: Date, default: null },
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'payments' }
);

module.exports = mongoose.model('Payment', paymentSchema);
