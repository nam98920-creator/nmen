const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    parent_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '' },
    image_url: { type: String, default: '' },
    sort_order: { type: Number, default: 0 },
    status: { type: String, enum: ['active', 'hidden'], default: 'active' },
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'categories' }
);

module.exports = mongoose.model('Category', categorySchema);
