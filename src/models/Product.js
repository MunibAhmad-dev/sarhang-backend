const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 60 },
    city: { type: String, default: '', maxlength: 60 },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    text: { type: String, required: true, maxlength: 600 },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    origin: { type: String, default: '', trim: true, maxlength: 80 },
    price: { type: Number, required: true, min: 1 },
    badge: { type: String, default: '', trim: true, maxlength: 30 },
    description: { type: String, default: '', maxlength: 2000 },
    sizes: { type: [String], default: [] },
    // Each entry is a path: "/api/images/<id>" (uploaded), "/images/..." (bundled with the website) or a full https URL
    images: { type: [String], default: [] },
    video: { type: String, default: '' },
    // active = can be ordered · coming_soon = shown but not orderable · hidden = not shown on the website
    status: { type: String, enum: ['active', 'coming_soon', 'hidden'], default: 'active', index: true },
    sortOrder: { type: Number, default: 0 },
    reviews: { type: [reviewSchema], default: [] },
  },
  { timestamps: true }
);

productSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    slug: this.slug,
    name: this.name,
    origin: this.origin,
    price: this.price,
    badge: this.badge,
    description: this.description,
    sizes: this.sizes,
    images: this.images,
    video: this.video,
    status: this.status,
    sortOrder: this.sortOrder,
    reviews: this.reviews,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model('Product', productSchema);
