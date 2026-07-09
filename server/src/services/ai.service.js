// src/services/ai.service.js
// ---------------------------------------------------------------------------
// THE AI ROUTER (provider-agnostic brain of the app)
//
// Every feature (ATS, job match, interview, scorecard) imports from THIS file
// and never talks to Gemini or Groq directly. This one file decides which
// provider to use, based on a single environment variable:
//
//     AI_PROVIDER=gemini   (default)   -> use Google Gemini
//     AI_PROVIDER=groq                 -> use Groq (free, fast, no card)
//
// Because both adapters expose the same interface, switching providers is a
// one-line .env change + a server restart. Nothing else has to change.
//
// It also owns parseAiError(): turning a provider's raw error into a clean,
// friendly classification (transient 429/503 -> retry hint, else 500).
// ---------------------------------------------------------------------------

const gemini = require('./gemini.service');
const groq = require('./groq.service');

// Pick the provider from env (default to gemini). Normalized to lower-case.
const PROVIDER = (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase();

const providers = { gemini, groq };
const active = providers[PROVIDER];

if (!active) {
  throw new Error(
    `Unknown AI_PROVIDER "${PROVIDER}". Valid options: ${Object.keys(providers).join(', ')}.`
  );
}

// Helpful boot log so you can SEE which brain is running.
console.log(`🤖 AI provider: ${active.PROVIDER} (model: ${active.MODEL})`);
if (!active.isConfigured()) {
  console.warn(
    `⚠️  AI_PROVIDER is "${PROVIDER}" but its API key is missing in .env — AI calls will fail until you add it.`
  );
}

// ---- Unified interface (delegates to whichever provider is active) ---------

function askText(prompt) {
  return active.askText(prompt);
}

function askJSON(prompt) {
  return active.askJSON(prompt);
}

function createChatSession(opts) {
  return active.createChatSession(opts);
}

/**
 * Classify an AI error the same way for BOTH providers.
 *   - 429 / rate limit / quota  -> transient, ask user to retry
 *   - 503 / overloaded / busy    -> transient, ask user to retry
 *   - anything else              -> 500
 *
 * Works for Gemini (status in the message text) AND Groq/OpenAI SDK errors
 * (which expose a numeric `err.status`).
 *
 * @returns {{transient:boolean, httpStatus:number, retryAfter:number|null, message:string}}
 */
function parseAiError(err) {
  const msg = (err && err.message) || '';
  const status = err && (err.status || err.statusCode); // Groq/OpenAI SDK set this

  const isRateLimit =
    status === 429 ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    /quota|rate limit|too many requests/i.test(msg);

  const isOverloaded =
    status === 503 ||
    status === 502 ||
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    /overloaded|high demand|temporarily|try again later/i.test(msg);

  // Try to read a suggested retry delay from the error text (Gemini gives this).
  let retryAfter = null;
  const m = msg.match(/retry in ([\d.]+)s/i) || msg.match(/retryDelay[":\s]+(\d+)s/i);
  if (m) retryAfter = Math.ceil(parseFloat(m[1]));

  if (isRateLimit) {
    return {
      transient: true,
      httpStatus: 429,
      retryAfter: retryAfter ?? 15,
      message: 'The AI is at its rate limit. Please wait a few seconds and try again.',
    };
  }
  if (isOverloaded) {
    return {
      transient: true,
      httpStatus: 503,
      retryAfter: retryAfter ?? 20,
      message: 'The AI model is temporarily busy. Please try again in a few seconds.',
    };
  }
  return { transient: false, httpStatus: 500, retryAfter: null, message: msg };
}

module.exports = {
  PROVIDER: active.PROVIDER,
  MODEL: active.MODEL,
  isConfigured: active.isConfigured,
  askText,
  askJSON,
  createChatSession,
  parseAiError,
};
