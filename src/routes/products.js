const express = require('express');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Image = require('../models/Image');

const router = express.Router();

// GET /api/products — everything shown on the website (active + coming soon)
router.get('/products', async (req, res, next) => {
  try {
    const products = await Product.find({ status: { $in: ['active', 'coming_soon'] } }).sort({ sortOrder: 1, createdAt: 1 });
    res.set('Cache-Control', 'no-cache'); // always fresh after admin edits (unchanged data returns a small 304)
    res.json({ products: products.map((p) => p.toPublic()) });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/:slug — one product page
router.get('/products/:slug', async (req, res, next) => {
  try {
    const product = await Product.findOne({ slug: req.params.slug, status: { $in: ['active', 'coming_soon'] } });
    if (!product) return res.status(404).json({ error: 'Product not found.' });
    res.set('Cache-Control', 'no-cache'); // always fresh after admin edits (unchanged data returns a small 304)
    res.json({ product: product.toPublic() });
  } catch (err) {
    next(err);
  }
});

// GET /api/images/:id — uploaded product photo
router.get('/images/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
    const img = await Image.findById(req.params.id);
    if (!img) return res.status(404).end();
    // Image ids never change content, so browsers and Vercel's CDN can cache them for a year
    res.set({
      'Content-Type': img.contentType,
      'Content-Length': String(img.size),
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
    });
    res.send(img.data);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
