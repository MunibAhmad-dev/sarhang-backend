const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');

let connecting = null;

// Creates the admin account from ADMIN_EMAIL / ADMIN_PASSWORD if it doesn't exist yet.
async function ensureAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!email || !password) {
    console.warn('ADMIN_EMAIL / ADMIN_PASSWORD not set: no admin account was created.');
    return;
  }
  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      await existing.save();
    }
    return;
  }
  await User.create({
    name: 'Sarhang Admin',
    email,
    phone: process.env.ADMIN_PHONE || '0000000000',
    passwordHash: await bcrypt.hash(password, 12),
    role: 'admin',
  });
  console.log(`Admin account created for ${email}.`);
}

// Adds the original products the first time the database has none.
async function ensureProducts() {
  const Product = require('./models/Product');
  if ((await Product.estimatedDocumentCount()) > 0) return;
  const seed = require('./config/seedProducts');
  await Product.insertMany(seed);
  console.log(`Added ${seed.length} starter products.`);
}

// Safe to call on every request: connects once and reuses the connection.
// Serverless (Vercel) functions may be started many times, so this caches the promise.
function connectDB() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!connecting) {
    if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set.');
    connecting = mongoose
      .connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 })
      .then(() => ensureAdmin())
      .then(() => ensureProducts())
      .catch((err) => {
        connecting = null; // allow a retry on the next request
        throw err;
      });
  }
  return connecting;
}

module.exports = { connectDB, ensureAdmin };
