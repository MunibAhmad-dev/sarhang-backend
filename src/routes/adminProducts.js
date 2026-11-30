const express = require('express');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Image = require('../models/Image');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { badRequest } = require('../utils/orders');

const router = express.Router();
router.use(requireAuth, requireAdmin);

const MAX_IMAGES = 8;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // photos are compressed in the browser first
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const UPLOADED_RE = /^\/api\/images\/([a-f0-9]{24})$/;
const IMAGE_PATH_RE = /^(\/api\/images\/[a-f0-9]{24}|\/images\/[A-Za-z0-9._\-/]+|https:\/\/[^\s"'<>]+)$/;
const VIDEO_PATH_RE = /^(\/images\/[A-Za-z0-9._\-/]+|https:\/\/[^\s"'<>]+)$/;

function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'product';
}

async function uniqueSlug(name, excludeId) {
  const base = slugify(name);
  let slug = base;
  for (let n = 2; await Product.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) }); n++) {
    slug = `${base}-${n}`;
  }
  return slug;
}

// Validates and cleans the product form sent by the admin dashboard
function parseProduct(body) {
  const b = body || {};
  const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);

  const name = str(b.name, 120);
  if (name.length < 2) throw badRequest('Please enter a product name.');

  const price = Number(b.price);
  if (!Number.isFinite(price) || price < 1 || price > 10000000) throw badRequest('Please enter a valid price in rupees.');

  const status = ['active', 'coming_soon', 'hidden'].includes(b.status) ? b.status : 'active';

  const sizes = (Array.isArray(b.sizes) ? b.sizes : [])
    .map((s) => str(s, 20))
    .filter(Boolean)
    .slice(0, 20);

  const images = (Array.isArray(b.images) ? b.images : []).map((s) => str(s, 500)).filter(Boolean);
  if (images.length > MAX_IMAGES) throw badRequest(`A product can have at most ${MAX_IMAGES} photos.`);
  if (images.some((p) => !IMAGE_PATH_RE.test(p))) throw badRequest('One of the photos has an invalid address.');
  if (status === 'active' && images.length === 0) throw badRequest('Please add at least one photo before making the product active.');

  const video = str(b.video, 500);
  if (video && !VIDEO_PATH_RE.test(video)) throw badRequest('The video link must start with https://');

  const sortOrder = Number.isFinite(Number(b.sortOrder)) ? Math.round(Number(b.sortOrder)) : 0;

  return {
    name,
    price: Math.round(price),
    origin: str(b.origin, 80),
    badge: str(b.badge, 30),
    description: str(b.description, 2000),
    sizes,
    images,
    video,
    status,
    sortOrder,
  };
}

// Deletes uploaded photos that no product uses any more
async function deleteUnusedImages(paths) {
  const ids = paths.map((p) => (UPLOADED_RE.exec(p) || [])[1]).filter(Boolean);
  for (const id of ids) {
    const stillUsed = await Product.exists({ images: `/api/images/${id}` });
    if (!stillUsed) await Image.deleteOne({ _id: id });
  }
}

// GET /api/admin/products — all products, including hidden ones
router.get('/products', async (req, res, next) => {
  try {
    const products = await Product.find().sort({ sortOrder: 1, createdAt: 1 });
    res.json({ products: products.map((p) => p.toPublic()) });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/products — create
router.post('/products', async (req, res, next) => {
  try {
    const data = parseProduct(req.body);
    const product = await Product.create({ ...data, slug: await uniqueSlug(data.name) });
    res.status(201).json({ product: product.toPublic() });
  } catch (err) {
    next(err);
  }
});

// PUT /api/admin/products/:id — update
router.put('/products/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Product not found.' });
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found.' });

    const data = parseProduct(req.body);
    const removed = product.images.filter((p) => !data.images.includes(p));
    if (data.name !== product.name) product.slug = await uniqueSlug(data.name, product._id);
    Object.assign(product, data);
    await product.save();
    await deleteUnusedImages(removed);

    res.json({ product: product.toPublic() });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/products/:id — permanently delete (past orders keep their own copy of name and price)
router.delete('/products/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Product not found.' });
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found.' });
    await deleteUnusedImages(product.images);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/images — upload one photo (raw image bytes in the body)
router.post(
  '/images',
  express.raw({ type: IMAGE_TYPES, limit: MAX_IMAGE_BYTES }),
  async (req, res, next) => {
    try {
      const contentType = String(req.headers['content-type'] || '').split(';')[0].trim();
      if (!IMAGE_TYPES.includes(contentType)) throw badRequest('Please upload a JPG, PNG or WebP photo.');
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) throw badRequest('The photo is empty.');

      const img = await Image.create({ data: req.body, contentType, size: req.body.length });
      res.status(201).json({ id: img._id.toString(), url: `/api/images/${img._id}` });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/admin/images/:id — discard a photo uploaded in the editor but not saved on any product
router.delete('/images/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Photo not found.' });
    if (await Product.exists({ images: `/api/images/${req.params.id}` })) {
      return res.status(409).json({ error: 'This photo is used by a product. Remove it from the product instead.' });
    }
    await Image.deleteOne({ _id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
