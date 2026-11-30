const mongoose = require('mongoose');

const orderDetailSchema = new mongoose.Schema(
  {
    order_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    product_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    variant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductVariant', required: true },
    product_name: { type: String, required: true },
    sku_snapshot: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unit_price: { type: Number, required: true, min: 0 },
    total_price: { type: Number, required: true, min: 0 },
  },
  { collection: 'order_details' }
);

module.exports = mongoose.model('OrderDetail', orderDetailSchema);
