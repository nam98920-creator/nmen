const mongoose = require('mongoose');

const contactSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    full_name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    phone: { type: String, default: '' },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    admin_reply: { type: String, default: '' },
    status: { type: String, enum: ['new', 'replied', 'closed'], default: 'new' },
    created_at: { type: Date, default: Date.now },
  },
  { collection: 'contacts' }
);

module.exports = mongoose.model('Contact', contactSchema);
