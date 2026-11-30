const mongoose = require('mongoose');

const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    image_url: { type: String, required: true },
    link_url: { type: String, default: '/products' },
    position: { type: String, default: 'home_main' },
    sort_order: { type: Number, default: 0 },
    status: { type: String, enum: ['active', 'hidden'], default: 'active' },
  },
  { collection: 'banners' }
);

module.exports = mongoose.model('Banner', bannerSchema);
