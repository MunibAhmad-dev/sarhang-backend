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
  const existing = await User.findOne({ email }).select('+passwordHash');
  if (existing) {
    let changed = false;
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      changed = true;
    }
    // ADMIN_PASSWORD is the source of truth: changing it on Vercel changes the admin login
    if (!(await bcrypt.compare(password, existing.passwordHash))) {
      existing.passwordHash = await bcrypt.hash(password, 12);
      changed = true;
      console.log(`Admin password updated from ADMIN_PASSWORD for ${email}.`);
    }
    if (changed) await existing.save();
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

// Turns a MongoDB connection error into a plain-English hint (never includes the password)
function describeDbError(err) {
  const uri = process.env.MONGODB_URI || '';
  const msg = String((err && err.message) || '');
  if (!uri) return 'MONGODB_URI is not set.';
  if (/localhost|127\.0\.0\.1/.test(uri)) {
    return 'MONGODB_URI points to localhost. On Vercel use your MongoDB Atlas connection string.';
  }
  if (/bad auth|authentication failed/i.test(msg)) {
    return 'MongoDB rejected the username or password in MONGODB_URI. Check the user in Atlas → Database Access.';
  }
  if (/ENOTFOUND|querySrv|EBADNAME|Invalid scheme|Invalid connection string|MongoParseError/i.test(msg + (err && err.name))) {
    return 'The MONGODB_URI address looks wrong. Copy it again from Atlas → Connect → Drivers.';
  }
  if (/timed out|ETIMEDOUT|ECONNREFUSED|ECONNRESET|whitelist|not allowed|ReplicaSetNoPrimary/i.test(msg)) {
    return 'Atlas is refusing the connection. In Atlas → Network Access, add 0.0.0.0/0 (Allow access from anywhere), because Vercel has no fixed IP.';
  }
  return 'Could not connect to MongoDB. Check MONGODB_URI and Atlas → Network Access.';
}

module.exports = { connectDB, ensureAdmin, describeDbError };
