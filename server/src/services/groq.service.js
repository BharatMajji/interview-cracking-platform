// src/services/groq.service.js
// ---------------------------------------------------------------------------
// GROQ PROVIDER ADAPTER
//
// Groq runs open models (Llama 3.3, etc.) on very fast hardware and has a
// generous FREE tier (no credit card). Its API is OpenAI-compatible.
//
// This file exposes the EXACT SAME interface as gemini.service.js:
//   isConfigured(), askText(), askJSON(), createChatSession(), MODEL, PROVIDER
// so ai.service.js can swap between the two without any feature code changing.
//
// KEY DIFFERENCE FROM GEMINI:
// Groq/OpenAI-style APIs have NO stateful "chat object". Instead you resend the
// whole `messages` array every turn. So our createChatSession() keeps that array
// in a closure and appends to it on each sendMessage().
// ---------------------------------------------------------------------------

const Groq = require('groq-sdk');

const PROVIDER = 'groq';
// Llama 3.3 70B: strong quality, supports JSON mode, on Groq's free tier.
// Overridable via env if you want a smaller/faster model (e.g. llama-3.1-8b-instant).
const MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

// LAZY client: the Groq SDK throws if constructed without a key, so we only
// build it the first time it's actually needed (never at import time). This is
// what lets the app boot in Gemini mode even when GROQ_API_KEY is empty.
let _client = null;
function getClient() {
  assertKey();
  if (!_client) _client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  return _client;
}

function isConfigured() {
  return Boolean(process.env.GROQ_API_KEY);
}

function assertKey() {
  if (!isConfigured()) {
    throw new Error('GROQ_API_KEY is missing. Add it to server/.env (get one free at https://console.groq.com/keys)');
  }
}

/** Ask Groq a question and get PLAIN TEXT back. */
async function askText(prompt) {
  const resp = await getClient().chat.completions.create({
    model: MODEL,
    messages: [{ role: 'user', content: prompt }],
  });
  return resp.choices[0].message.content;
}

/**
 * Ask Groq and get back a PARSED JSON object.
 * `response_format: json_object` forces valid JSON. (Groq requires the word
 * "json" to appear in the messages — our prompts already describe a JSON shape.)
 */
async function askJSON(prompt) {
  const resp = await getClient().chat.completions.create({
    model: MODEL,
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
  });
  return parseJsonLoose(resp.choices[0].message.content);
}

/**
 * Create a stateful CHAT session (used by the mock-interview feature).
 * We emulate Gemini's chat object by keeping the running `messages` array
 * ourselves and resending it each turn.
 *
 * @param {object}   opts
 * @param {string}   opts.systemInstruction
 * @param {Array<{role:'user'|'assistant', content:string}>} [opts.history]
 */
function createChatSession({ systemInstruction, history = [] }) {
  // Our neutral history is already OpenAI-shaped ({role, content}) — use as-is.
  const messages = [{ role: 'system', content: systemInstruction }, ...history];

  return {
    async sendMessage(text) {
      messages.push({ role: 'user', content: text });
      const resp = await getClient().chat.completions.create({
        model: MODEL,
        messages,
        response_format: { type: 'json_object' }, // force JSON every turn
      });
      const out = resp.choices[0].message.content;
      messages.push({ role: 'assistant', content: out });
      return out;
    },
  };
}

// Shared helper: parse JSON that may be wrapped in prose or ```json fences.
function parseJsonLoose(raw) {
  try {
    return JSON.parse(raw);
  } catch (err) {
    const match = raw && raw.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error('AI did not return valid JSON. Got: ' + raw);
  }
}

module.exports = {
  PROVIDER,
  MODEL,
  isConfigured,
  askText,
  askJSON,
  createChatSession,
};
