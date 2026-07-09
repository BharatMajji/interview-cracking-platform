// src/routes/auth.routes.js
// ---------------------------------------------------------------------------
// Endpoints for account creation and login.
//   POST /api/auth/register  -> create an account, return a login token
//   POST /api/auth/login     -> check credentials, return a login token
//   GET  /api/auth/me        -> return the currently logged-in user (needs token)
//
// The token returned by register/login is what the frontend stores and sends
// back on every future request (see requireAuth middleware).
// ---------------------------------------------------------------------------

const express = require('express');
const prisma = require('../db');
const { hashPassword, verifyPassword, signToken } = require('../services/auth.service');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();

// A tiny helper so we never accidentally leak the passwordHash to the client.
function publicUser(user) {
  return { id: user.id, email: user.email, name: user.name };
}

// Basic email shape check (good enough for a learning project).
function looksLikeEmail(s) {
  return typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

// POST /api/auth/register  { email, password, name? }
router.post('/register', async (req, res) => {
  try {
    const { email, password, name } = req.body || {};

    // 1) Validate input BEFORE touching the database.
    if (!looksLikeEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    // 2) Make sure the email isn't already taken.
    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists. Try logging in.' });
    }

    // 3) Hash the password and create the user.
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase(),
        name: typeof name === 'string' && name.trim() ? name.trim() : null,
        passwordHash,
      },
    });

    // 4) Log them in immediately by returning a token.
    const token = signToken(user.id);
    res.status(201).json({ token, user: publicUser(user) });
  } catch (err) {
    console.error('Register error:', err.message);
    res.status(500).json({ error: 'Could not create the account. Please try again.' });
  }
});

// POST /api/auth/login  { email, password }
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!looksLikeEmail(email) || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    // Look up the user. IMPORTANT: give the SAME error whether the email is
    // unknown or the password is wrong — otherwise attackers can discover which
    // emails have accounts ("account enumeration").
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    const ok = user && (await verifyPassword(password, user.passwordHash));
    if (!ok) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user.id);
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ error: 'Could not log in. Please try again.' });
  }
});

// GET /api/auth/me  (protected) — used by the frontend on refresh to check
// "is my saved token still valid, and who am I?"
router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json({ user: publicUser(user) });
  } catch (err) {
    console.error('Me error:', err.message);
    res.status(500).json({ error: 'Could not load your profile.' });
  }
});

module.exports = router;
