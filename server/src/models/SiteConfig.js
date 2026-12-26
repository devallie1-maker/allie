import mongoose from 'mongoose';

const siteConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'main', unique: true },
    brandName: { type: String, default: 'ALLIE' },
    heroEyebrow: { type: String, default: 'ALLIE / SECTOR 09 — EXTRATERRESTRIAL DROP' },
    heroTitle: { type: String, default: 'ALLIE' },
    heroSubtitle: { type: String, default: 'BEYOND ORDINARY' },
    heroDescription: {
      type: String,
      default:
        "An alien-engineered footwear house built for those who don't need Earth's permission to stand apart. Sculpted silhouettes, zero-gravity soles, and dark architecture.",
    },
    marqueeItems: {
      type: [String],
      default: [
        'ALLIE ✦',
        'BEYOND ORDINARY',
        'EXTRATERRESTRIAL FOOTWEAR',
        'SECTOR 09 ARCHIVE',
        'LIMITED OBJECTS',
        'ZERO-GRAVITY ARCHITECTURE',
      ],
    },
    contactEmail: { type: String, default: 'support.allie@gmail.com' },
    dmcaEmail: { type: String, default: 'legal@ALLIE.store' },
    instagramUrl: { type: String, default: 'https://instagram.com' },
    countdownEnabled: { type: Boolean, default: true },
    layoutSettings: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export default mongoose.model('SiteConfig', siteConfigSchema);

