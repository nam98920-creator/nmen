const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    category_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    base_price: { type: Number, required: true, min: 0 },
    sale_price: { type: Number, default: null },
    thumbnail: { type: String, required: true },
    gallery: { type: [String], default: [] },
    material: { type: String, default: '' },
    description: { type: String, default: '' },
    sold_count: { type: Number, default: 0 },
    status: { type: String, enum: ['active', 'hidden', 'out'], default: 'active' },
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'products' }
);

module.exports = mongoose.model('Product', productSchema);
