// Vercel serverless entry point. Every request goes through this file (see vercel.json).
require('dotenv').config();
const { createApp } = require('../src/app');
const { connectDB } = require('../src/db');

const app = createApp();

module.exports = async (req, res) => {
  // Fail clearly if the Vercel environment variables were not set
  const missing = ['MONGODB_URI', 'JWT_SECRET'].filter((k) => !process.env[k]);
  if (missing.length || process.env.JWT_SECRET.length < 32) {
    console.error(`Server misconfigured. Missing: ${missing.join(', ') || 'JWT_SECRET must be 32+ characters'}`);
    return res.status(500).json({ error: 'Server is not configured yet. Please try again later.' });
  }
  try {
    await connectDB();
  } catch (err) {
    console.error('Database connection failed:', err.message);
    return res.status(503).json({ error: 'The server cannot reach the database right now. Please try again shortly.' });
  }
  return app(req, res);
};
