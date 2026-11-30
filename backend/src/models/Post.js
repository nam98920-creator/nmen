const mongoose = require('mongoose');

const postSchema = new mongoose.Schema(
  {
    author_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    thumbnail: { type: String, required: true },
    summary: { type: String, default: '' },
    content: { type: String, required: true },
    view_count: { type: Number, default: 0 },
    status: { type: String, enum: ['published', 'draft'], default: 'published' },
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'posts' }
);

module.exports = mongoose.model('Post', postSchema);
