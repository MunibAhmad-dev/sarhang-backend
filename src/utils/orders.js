const crypto = require('crypto');
const mongoose = require('mongoose');
const { PROMO_CODES } = require('../config/catalog');
const Product = require('../models/Product');

// SRH-YYMMDD-XXXX, e.g. SRH-261130-7K3Q
function generateOrderNumber() {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  // No 0/O or 1/I so customers can read the number out over the phone
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 5; i++) rand += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return `SRH-${yy}${mm}${dd}-${rand}`;
}

function normalizePromo(code) {
  return String(code || '').trim().toUpperCase();
}

function getPromoPercent(code) {
  const key = normalizePromo(code);
  return key && PROMO_CODES[key] ? PROMO_CODES[key] : 0;
}

// Same rounding as the old frontend: Math.round(price * (1 - pct/100))
function discounted(amount, percent) {
  return percent > 0 ? Math.round(amount * (1 - percent / 100)) : amount;
}

// Validates cart items against the products in the database and computes totals.
// Only products with status "active" can be ordered. Prices always come from the database.
// Returns { items, subtotal, discountPercent, discountAmount, total, promoCode } or throws an Error with .status = 400.
async function priceItems(rawItems, promoCode) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw badRequest('Your cart is empty.');
  }
  if (rawItems.length > 10) throw badRequest('Too many items in one order.');

  const ids = rawItems.map((r) => String((r && r.productId) || ''));
  if (ids.some((id) => !mongoose.isValidObjectId(id))) {
    throw badRequest('One of the products is no longer available.');
  }
  const products = await Product.find({ _id: { $in: ids }, status: 'active' });
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const items = rawItems.map((raw) => {
    const product = byId.get(String(raw.productId));
    if (!product) throw badRequest('One of the products is no longer available.');

    const quantity = Number.isInteger(raw.quantity) ? raw.quantity : 1;
    if (quantity < 1 || quantity > 10) throw badRequest('Quantity must be between 1 and 10.');

    const size = String(raw.size || '').trim();
    if (product.sizes.length > 0 && !product.sizes.includes(size)) {
      throw badRequest(`Please choose a valid size for ${product.name}.`);
    }

    const unitPrice = product.price;
    return {
      productId: String(raw.productId),
      name: product.name,
      size,
      quantity,
      unitPrice,
      lineTotal: unitPrice * quantity,
    };
  });

  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const percent = getPromoPercent(promoCode);
  const total = discounted(subtotal, percent);

  return {
    items,
    subtotal,
    discountPercent: percent,
    discountAmount: subtotal - total,
    total,
    promoCode: percent ? normalizePromo(promoCode) : '',
  };
}

function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

// What the customer is allowed to see about an order.
function serializeOrder(order, { includeCustomer = true } = {}) {
  const o = order.toObject ? order.toObject() : order;
  const out = {
    id: String(o._id),
    orderNumber: o.orderNumber,
    items: o.items,
    subtotal: o.subtotal,
    promoCode: o.promoCode,
    discountPercent: o.discountPercent,
    discountAmount: o.discountAmount,
    total: o.total,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    status: o.status,
    statusHistory: (o.statusHistory || []).map((h) => ({ status: h.status, note: h.note, at: h.at })),
    trackingNumber: o.trackingNumber,
    courier: o.courier,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
  if (includeCustomer) {
    out.customer = o.customer;
    if (o.user && typeof o.user === 'object' && o.user.email) {
      out.user = { id: String(o.user._id), name: o.user.name, email: o.user.email };
    }
  }
  return out;
}

module.exports = {
  generateOrderNumber,
  priceItems,
  getPromoPercent,
  discounted,
  normalizePromo,
  serializeOrder,
  badRequest,
};
