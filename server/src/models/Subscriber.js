import mongoose from 'mongoose';

const subscriberSchema = new mongoose.Schema(
  {
    email: { type: String, lowercase: true, trim: true, default: '' },
    whatsapp: { type: String, trim: true, default: '' },
    source: { type: String, default: 'notify_launch' },
  },
  { timestamps: true }
);

export default mongoose.model('Subscriber', subscriberSchema);
