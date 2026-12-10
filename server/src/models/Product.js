import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: { type: String, default: 'ALLIE / Footwear' },
    type: {
      type: String,
      enum: ['shoes', 'runners', 'high-tops', 'boots', 'limited', 'perfume', 'apparel'],
      default: 'shoes',
    },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, default: null },
    description: { type: String, required: true },
    lore: { type: String, default: '' },
    badge: { type: String, default: '' },
    badgeColor: { type: String, enum: ['green', 'blue', 'purple', ''], default: 'green' },
    image: { type: String, required: true },
    gallery: [{ type: String }],
    sizes: {
      type: [String],
      default: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
    },
    stock: { type: Number, default: 25, min: 0 },
    featured: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    seoTitle: { type: String, default: '' },
    seoDescription: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Product', productSchema);

