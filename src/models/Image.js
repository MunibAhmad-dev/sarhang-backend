const mongoose = require('mongoose');

// Product photos uploaded from the admin dashboard.
// Stored in MongoDB because Vercel functions have no permanent disk.
// Photos are compressed in the browser first (~200-300 KB each).
const imageSchema = new mongoose.Schema(
  {
    data: { type: Buffer, required: true },
    contentType: { type: String, required: true },
    size: { type: Number, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Image', imageSchema);
