// src/services/auth.service.js
// ---------------------------------------------------------------------------
// The "auth brain": everything about passwords and login tokens lives here so
// the routes stay small and readable.
//
// TWO SECURITY IDEAS you should understand:
//
// 1) We NEVER store the real password. We store a bcrypt HASH of it. A hash is
//    a one-way scramble: you can turn "mypassword" into a hash, but you cannot
//    turn the hash back into "mypassword". bcrypt also "salts" each hash (adds
//    randomness) so two users with the same password get different hashes.
//
// 2) After a successful login we give the browser a JWT (JSON Web Token). It's a
//    signed string that says "this is user X". The browser sends it back on every
//    request. Because it's SIGNED with our secret, nobody can forge one.
// ---------------------------------------------------------------------------

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Read secrets/config from the environment (.env). Fail loudly if missing —
// a missing JWT secret is a serious misconfiguration, not something to guess.
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET is missing from .env — add a long random string.');
}

// Turn a plain password into a salted bcrypt hash (safe to store in the DB).
// "10" = cost factor: higher is slower to brute-force but slower to log in. 10 is a good default.
async function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
}

// Check a login attempt: does `plain` match the stored `hash`? Returns true/false.
async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

// Create a signed token that proves "I am this user". We only put the user id
// inside — never the password. `sub` (subject) is the standard JWT field for it.
function signToken(userId) {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

// Verify a token the browser sent back. Throws if it's invalid or expired.
// Returns the userId we stored inside it.
function verifyToken(token) {
  const payload = jwt.verify(token, JWT_SECRET); // throws on bad/expired token
  return payload.sub;
}

module.exports = { hashPassword, verifyPassword, signToken, verifyToken };
