// =====================================================
//  SARHANG — Promo codes & order statuses
// =====================================================
// Products now live in the database and are managed from the admin dashboard.

// Percent discounts. Add / change codes here.
const PROMO_CODES = {
  SARHANG10: 10,
  WELCOME10: 10,
  LAUNCH10: 10,
};

// Order lifecycle. Admin moves an order forward through these.
const ORDER_STATUSES = [
  'placed',           // customer placed the order (COD, awaiting confirmation)
  'confirmed',        // admin confirmed it by phone / WhatsApp
  'processing',       // being stitched / packed
  'shipped',          // handed to courier
  'out_for_delivery', // with the rider
  'delivered',        // delivered & paid (COD collected)
  'cancelled',        // cancelled
];

// Which status a customer may cancel from (only before it ships).
const CUSTOMER_CANCELLABLE = ['placed', 'confirmed'];

module.exports = { PROMO_CODES, ORDER_STATUSES, CUSTOMER_CANCELLABLE };
