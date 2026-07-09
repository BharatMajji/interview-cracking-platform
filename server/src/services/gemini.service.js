// src/services/gemini.service.js
// ---------------------------------------------------------------------------
// GEMINI PROVIDER ADAPTER
//
// This file knows ONE thing: how to talk to Google Gemini. It exposes a small,
// provider-agnostic interface that the rest of the app can use WITHOUT knowing
// which AI company is behind it:
//
//   isConfigured()                         -> is the API key present?
//   askText(prompt)                        -> Promise<string>   (plain text)
//   askJSON(prompt)                        -> Promise<object>   (parsed JSON)
//   createChatSession({ systemInstruction, history }) -> chat with sendMessage()
//   MODEL, PROVIDER                        -> info strings
//
// The Groq adapter (groq.service.js) exposes the SAME shape, and ai.service.js
// picks between them based on the AI_PROVIDER env variable. That's the whole
// trick behind "switch AI providers with one .env change".
// ---------------------------------------------------------------------------

const { GoogleGenAI } = require('@google/genai');

const PROVIDER = 'gemini';
// gemini-2.5-flash is fast, capable, and free-tier friendly. Overridable via env.
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

// LAZY client: only build it the first time it's actually needed (never at
// import time). This keeps the app booting cleanly even if this provider's key
// is absent because you're using the OTHER provider.
let _client = null;
function getClient() {
  assertKey();
  if (!_client) _client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return _client;
}

function isConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

function assertKey() {
  if (!isConfigured()) {
    throw new Error('GEMINI_API_KEY is missing. Add it to server/.env');
  }
}

/** Ask Gemini a question and get PLAIN TEXT back. */
async function askText(prompt) {
  const response = await getClient().models.generateContent({ model: MODEL, contents: prompt });
  return response.text;
}

/**
 * Ask Gemini and get back a PARSED JSON object.
 * We instruct the model (via responseMimeType) to output valid JSON only,
 * then JSON.parse it. If parsing fails, we recover the first {...} block.
 */
async function askJSON(prompt) {
  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: prompt,
    config: { responseMimeType: 'application/json' },
  });
  return parseJsonLoose(response.text);
}

/**
 * Create a stateful CHAT session (used by the mock-interview feature).
 *
 * Gemini has a real chat object that remembers history in our process memory.
 * We wrap it so callers only see a tiny interface: `sendMessage(text) -> string`.
 *
 * @param {object}   opts
 * @param {string}   opts.systemInstruction - the "rules of the game" + resume
 * @param {Array<{role:'user'|'assistant', content:string}>} [opts.history] - prior turns
 */
function createChatSession({ systemInstruction, history = [] }) {
  const chat = getClient().chats.create({
    model: MODEL,
    // Convert our neutral history into Gemini's shape (assistant -> model).
    history: history.map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content }],
    })),
    config: {
      systemInstruction,
      responseMimeType: 'application/json', // force JSON on every turn
    },
  });

  return {
    async sendMessage(text) {
      const resp = await chat.sendMessage({ message: text });
      return resp.text;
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
  // exported so ai.service can reuse the same loose-JSON parser
  parseJsonLoose,
};
