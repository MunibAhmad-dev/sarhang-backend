// Vercel serverless entry point. Every request goes through this file (see vercel.json).
// The app itself checks the settings and connects to MongoDB on each request (see src/app.js),
// so a bad setting returns a clear JSON error instead of crashing the function.
require('dotenv').config({ quiet: true });

module.exports = require('../src/app');
