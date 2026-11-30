const mongoose = require('mongoose');

const productVariantSchema = new mongoose.Schema(
  {
    product_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    sku: { type: String, required: true, unique: true, trim: true },
    size: { type: String, required: true, trim: true },
    color: { type: String, required: true, trim: true },
    color_hex: { type: String, default: '#121316' },
    variant_image: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    stock: { type: Number, required: true, default: 0, min: 0 },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { collection: 'product_variants' }
);

productVariantSchema.index({ product_id: 1, size: 1, color: 1 }, { unique: true });

module.exports = mongoose.model('ProductVariant', productVariantSchema);
