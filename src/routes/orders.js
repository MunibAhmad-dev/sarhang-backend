const express = require('express');
const rateLimit = require('express-rate-limit');
const Order = require('../models/Order');
const { requireAuth } = require('../middleware/auth');
const { CUSTOMER_CANCELLABLE } = require('../config/catalog');
const {
  generateOrderNumber,
  priceItems,
  getPromoPercent,
  serializeOrder,
  badRequest,
} = require('../utils/orders');

const router = express.Router();

const trackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many tracking requests. Please try again later.' },
});

const digits = (s) => String(s || '').replace(/\D/g, '');
// Compare the last 10 digits so "03xx", "+923xx" and "923xx" all match.
const samePhone = (a, b) => digits(a).slice(-10) === digits(b).slice(-10) && digits(a).length >= 10;

// GET /api/orders/promo/:code — checks a promo code (used by the checkout form)
router.get('/promo/:code', (req, res) => {
  const percent = getPromoPercent(req.params.code);
  if (!percent) return res.status(404).json({ valid: false, error: 'Invalid promo code.' });
  res.json({ valid: true, percent });
});

// POST /api/orders — place an order (logged in customer)
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const body = req.body || {};
    const c = body.customer || {};
    const customer = {
      name: String(c.name || '').trim().slice(0, 100),
      phone: String(c.phone || '').trim().slice(0, 20),
      email: String(c.email || '').trim().slice(0, 200),
      address: String(c.address || '').trim().slice(0, 300),
      city: String(c.city || '').trim().slice(0, 100),
      notes: String(c.notes || '').trim().slice(0, 500),
    };
    if (!customer.name || !customer.phone || !customer.address || !customer.city) {
      throw badRequest('Please fill in name, phone, address and city.');
    }
    if (digits(customer.phone).length < 10) throw badRequest('Please enter a valid phone number.');

    if (body.paymentMethod && body.paymentMethod !== 'cod') {
      throw badRequest('Only Cash on Delivery is available right now.');
    }

    const priced = await priceItems(body.items, body.promoCode);

    // Retry in the (very unlikely) case of an order-number collision
    let order;
    for (let attempt = 0; attempt < 3 && !order; attempt++) {
      try {
        order = await Order.create({
          orderNumber: generateOrderNumber(),
          user: req.user._id,
          ...priced,
          paymentMethod: 'cod',
          paymentStatus: 'pending',
          customer,
          status: 'placed',
          statusHistory: [{ status: 'placed', note: 'Order placed', by: 'customer' }],
        });
      } catch (err) {
        if (err.code !== 11000 || attempt === 2) throw err;
      }
    }

    res.status(201).json({ order: serializeOrder(order) });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders — my orders
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100);
    res.json({ orders: orders.map((o) => serializeOrder(o)) });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/:orderNumber — one of my orders
router.get('/:orderNumber', requireAuth, async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderNumber: req.params.orderNumber, user: req.user._id });
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    res.json({ order: serializeOrder(order) });
  } catch (err) {
    next(err);
  }
});

// POST /api/orders/:orderNumber/cancel — customer cancels (only before dispatch)
router.post('/:orderNumber/cancel', requireAuth, async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderNumber: req.params.orderNumber, user: req.user._id });
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (!CUSTOMER_CANCELLABLE.includes(order.status)) {
      return res.status(400).json({ error: 'This order can no longer be cancelled online. Please contact us on WhatsApp.' });
    }
    order.status = 'cancelled';
    order.statusHistory.push({ status: 'cancelled', note: 'Cancelled by customer', by: 'customer' });
    await order.save();
    res.json({ order: serializeOrder(order) });
  } catch (err) {
    next(err);
  }
});

// POST /api/orders/track — public order tracking (order number + phone)
router.post('/track', trackLimiter, async (req, res, next) => {
  try {
    const orderNumber = String(req.body.orderNumber || '').trim().toUpperCase();
    const phone = String(req.body.phone || '').trim();
    if (!orderNumber || !phone) throw badRequest('Please enter your order number and phone number.');

    const order = await Order.findOne({ orderNumber });
    // Same message whether the order is missing or the phone is wrong, so this can't be used to probe order numbers
    if (!order || !samePhone(order.customer.phone, phone)) {
      return res.status(404).json({ error: 'No order found with those details. Please check and try again.' });
    }
    res.json({ order: serializeOrder(order, { includeCustomer: false }) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
