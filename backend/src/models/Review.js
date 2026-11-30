const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    product_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    order_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '' },
    status: { type: String, enum: ['visible', 'hidden'], default: 'visible' },
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'reviews' }
);

reviewSchema.index({ user_id: 1, order_id: 1, product_id: 1 }, { unique: true });

module.exports = mongoose.model('Review', reviewSchema);
