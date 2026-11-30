const express = require('express');
const Order = require('../models/Order');
const User = require('../models/User');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { ORDER_STATUSES } = require('../config/catalog');
const { serializeOrder, badRequest } = require('../utils/orders');

const router = express.Router();

// Every admin route requires a logged-in admin
router.use(requireAuth, requireAdmin);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/admin/stats — dashboard numbers
router.get('/stats', async (req, res, next) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [byStatus, revenueAgg, todayCount, customers] = await Promise.all([
      Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Order.aggregate([
        { $match: { status: 'delivered' } },
        { $group: { _id: null, revenue: { $sum: '$total' }, count: { $sum: 1 } } },
      ]),
      Order.countDocuments({ createdAt: { $gte: startOfToday } }),
      User.countDocuments({ role: 'customer' }),
    ]);

    const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
    let totalOrders = 0;
    for (const row of byStatus) {
      counts[row._id] = row.count;
      totalOrders += row.count;
    }

    res.json({
      totalOrders,
      ordersToday: todayCount,
      customers,
      revenueDelivered: revenueAgg[0]?.revenue || 0,
      deliveredCount: revenueAgg[0]?.count || 0,
      activeOrders: totalOrders - counts.delivered - counts.cancelled,
      byStatus: counts,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/orders?status=&q=&page=&limit=
router.get('/orders', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== 'all') {
      if (!ORDER_STATUSES.includes(req.query.status)) throw badRequest('Unknown status filter.');
      filter.status = req.query.status;
    }
    const q = String(req.query.q || '').trim().slice(0, 100);
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [
        { orderNumber: rx },
        { 'customer.name': rx },
        { 'customer.phone': rx },
        { 'customer.city': rx },
      ];
    }

    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Order.countDocuments(filter),
    ]);

    res.json({
      orders: orders.map((o) => serializeOrder(o)),
      page,
      limit,
      total,
      pages: Math.max(Math.ceil(total / limit), 1),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/orders/:id
router.get('/orders/:id', async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id).populate('user', 'name email');
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    res.json({ order: serializeOrder(order) });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/orders/:id/status  { status, note, trackingNumber, courier }
router.patch('/orders/:id/status', async (req, res, next) => {
  try {
    const { status, note, trackingNumber, courier } = req.body || {};
    if (!ORDER_STATUSES.includes(status)) throw badRequest('Invalid status.');

    const order = await Order.findById(req.params.id).populate('user', 'name email');
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    if (typeof trackingNumber === 'string') order.trackingNumber = trackingNumber.trim().slice(0, 100);
    if (typeof courier === 'string') order.courier = courier.trim().slice(0, 100);

    const statusChanged = order.status !== status;
    if (statusChanged || (note && String(note).trim())) {
      order.status = status;
      order.statusHistory.push({
        status,
        note: String(note || '').trim().slice(0, 300),
        by: 'admin',
        at: new Date(),
      });
    }
    if (status === 'delivered') order.paymentStatus = 'paid';
    if (status !== 'delivered' && order.paymentStatus === 'paid') order.paymentStatus = 'pending';

    await order.save();
    res.json({ order: serializeOrder(order) });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/customers
router.get('/customers', async (req, res, next) => {
  try {
    const customers = await User.find({ role: 'customer' }).sort({ createdAt: -1 }).limit(500);
    const counts = await Order.aggregate([
      { $group: { _id: '$user', orders: { $sum: 1 }, spent: { $sum: '$total' } } },
    ]);
    const byUser = new Map(counts.map((c) => [String(c._id), c]));
    res.json({
      customers: customers.map((u) => {
        const c = byUser.get(String(u._id));
        return {
          ...u.toPublic(),
          orders: c?.orders || 0,
          spent: c?.spent || 0,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
