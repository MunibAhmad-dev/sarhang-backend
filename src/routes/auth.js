const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { badRequest } = require('../utils/orders');

const router = express.Router();

// Brute-force protection for login / signup
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function cleanStr(v, max) {
  return String(v || '').trim().slice(0, max);
}

// POST /api/auth/signup
router.post('/signup', authLimiter, async (req, res, next) => {
  try {
    const name = cleanStr(req.body.name, 100);
    const email = cleanStr(req.body.email, 200).toLowerCase();
    const phone = cleanStr(req.body.phone, 20);
    const password = String(req.body.password || '');

    if (!name) throw badRequest('Please enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(email)) throw badRequest('Please enter a valid email address.');
    if (!/^[0-9+\- ]{10,20}$/.test(phone)) throw badRequest('Please enter a valid phone number.');
    if (password.length < 8) throw badRequest('Password must be at least 8 characters.');

    const exists = await User.findOne({ email });
    if (exists) return res.status(409).json({ error: 'An account with this email already exists. Please log in.' });

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, phone, passwordHash, role: 'customer' });

    res.status(201).json({ token: signToken(user), user: user.toPublic() });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const email = cleanStr(req.body.email, 200).toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password) throw badRequest('Please enter your email and password.');

    const user = await User.findOne({ email }).select('+passwordHash');
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) return res.status(401).json({ error: 'Incorrect email or password.' });

    res.json({ token: signToken(user), user: user.toPublic() });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toPublic() });
});

module.exports = router;
