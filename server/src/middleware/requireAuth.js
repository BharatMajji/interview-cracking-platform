// src/middleware/requireAuth.js
// ---------------------------------------------------------------------------
// A "gatekeeper" that runs BEFORE a protected route. If the request has a valid
// login token, it lets the request through and remembers who the user is
// (req.userId). If not, it stops the request with 401 Unauthorized.
//
// HOW THE BROWSER SENDS THE TOKEN:
//   Authorization: Bearer <the-jwt-string>
// "Bearer" is just the standard word that means "whoever bears/holds this token".
// ---------------------------------------------------------------------------

const { verifyToken } = require('../services/auth.service');

function requireAuth(req, res, next) {
  // 1) Read the Authorization header, e.g. "Bearer eyJhbGciOi..."
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Login required. Please sign in.' });
  }

  // 2) Verify the token. If it's forged or expired, verifyToken throws.
  try {
    req.userId = verifyToken(token); // remember who this is for the route to use
    next();                          // token is valid → continue to the route
  } catch {
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
}

module.exports = requireAuth;
