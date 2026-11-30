const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { connectDB, describeDbError } = require('./db');

const authRoutes = require('./routes/auth');
const orderRoutes = require('./routes/orders');
const adminRoutes = require('./routes/admin');
const productRoutes = require('./routes/products');
const adminProductRoutes = require('./routes/adminProducts');

function buildCors() {
  // CORS_ORIGINS = comma separated list, e.g. "https://sarhang.netlify.app,http://localhost:5500"
  // Leave empty to allow any origin (fine for this app: auth uses a header token, not cookies).
  const list = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (list.length === 0) return cors();
  return cors({
    origin(origin, cb) {
      // Allow same-origin / server-to-server requests (no Origin header)
      if (!origin || list.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
  });
}

// Checks settings and connects to MongoDB before any route runs.
// Never crashes the process: problems become a JSON error, and "/" and "/api/health" explain what is wrong.
function requireSetup() {
  return async (req, res, next) => {
    const diagnostic = req.path === '/' || req.path === '/api/health';
    const missing = ['MONGODB_URI', 'JWT_SECRET'].filter((k) => !process.env[k]);
    if (!missing.length && process.env.JWT_SECRET.length < 32) missing.push('JWT_SECRET (must be 32+ characters)');
    if (missing.length) {
      console.error(`Server misconfigured. Missing environment variables: ${missing.join(', ')}`);
      return res.status(500).json({
        status: 'error',
        error: 'Server is not configured yet.',
        ...(diagnostic ? { missing } : {}),
      });
    }
    try {
      await connectDB();
      return next();
    } catch (err) {
      const hint = describeDbError(err);
      console.error('Database connection failed:', err.message, '→', hint);
      return res.status(503).json({
        status: 'error',
        error: 'The server cannot reach the database right now. Please try again shortly.',
        ...(diagnostic ? { database: hint } : {}),
      });
    }
  };
}

function createApp() {
  const app = express();

  app.set('trust proxy', 1); // needed behind Vercel / Render for correct rate limiting
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(buildCors());
  app.use(express.json({ limit: '100kb' }));
  app.use((req, res, next) => { req.body = req.body || {}; next(); }); // GET/DELETE requests have no body
  app.use(requireSetup());

  app.get('/', (req, res) => res.json({ name: 'Sarhang API', status: 'ok', database: 'connected' }));
  app.get('/api/health', (req, res) => res.json({ status: 'ok', database: 'connected' }));

  app.use('/api/auth', authRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api', productRoutes); // /api/products, /api/products/:slug, /api/images/:id
  app.use('/api/admin', adminRoutes);
  app.use('/api/admin', adminProductRoutes); // /api/admin/products, /api/admin/images

  app.use((req, res) => res.status(404).json({ error: 'Not found.' }));

  // Central error handler
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'That file is too large. Please use a smaller photo.' });
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid request data.' });
    }
    if (err.status && err.status < 500) {
      return res.status(err.status).json({ error: err.message });
    }
    if (err.name === 'ValidationError') {
      const first = Object.values(err.errors)[0];
      return res.status(400).json({ error: first?.message || 'Invalid data.' });
    }
    console.error('[error]', err);
    return res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
  });

  return app;
}

// The ready-to-use app is the default export, so it works whichever file Vercel picks
// (api/index.js, src/app.js or src/server.js). createApp is kept for tests.
const app = createApp();
module.exports = app;
module.exports.createApp = createApp;
