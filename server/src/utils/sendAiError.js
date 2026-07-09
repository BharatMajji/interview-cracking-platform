// src/utils/sendAiError.js
// ---------------------------------------------------------------------------
// One place that turns an AI/Gemini error into a clean HTTP response.
//
// Transient errors (429 rate limit, 503 overloaded) become a friendly message
// plus a `retryAfterSeconds` hint the frontend can show ("try again in Xs").
// Everything else becomes a generic 500 with the real message for debugging.
//
// Using this in every AI route keeps behavior consistent across features.
// ---------------------------------------------------------------------------

const { parseAiError } = require('../services/ai.service');

function sendAiError(res, err, logLabel) {
  const { transient, httpStatus, retryAfter, message } = parseAiError(err);

  if (transient) {
    return res.status(httpStatus).json({
      error: message,
      retryAfterSeconds: retryAfter,
    });
  }

  console.error(logLabel || 'AI error:', err.message);
  return res.status(500).json({ error: err.message });
}

module.exports = { sendAiError };
