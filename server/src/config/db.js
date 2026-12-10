import mongoose from 'mongoose';

let isConnected = false;

export const connectDB = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri || uri.includes('<username>')) {
    console.warn('[DB] MONGODB_URI not configured. Running in local fallback store mode until MongoDB URI is provided.');
    return false;
  }

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    isConnected = true;
    console.log(`[DB] MongoDB connected: ${conn.connection.host}`);
    return true;
  } catch (err) {
    console.warn(`[DB] MongoDB connection failed (${err.message}). Falling back to local JSON store.`);
    return false;
  }
};

export const isDbConnected = () => isConnected && mongoose.connection.readyState === 1;

