const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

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

function createApp() {
  const app = express();

  app.set('trust proxy', 1); // needed behind Render / Railway / Heroku for correct rate limiting
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(buildCors());
  app.use(express.json({ limit: '100kb' }));
  app.use((req, res, next) => { req.body = req.body || {}; next(); }); // GET/DELETE requests have no body

  app.get('/', (req, res) => res.json({ name: 'Sarhang API', status: 'ok' }));
  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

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

module.exports = { createApp };
