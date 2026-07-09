// src/api/client.js
// ---------------------------------------------------------------------------
// A tiny wrapper around fetch() so every page talks to the backend the same
// way. Instead of repeating fetch + JSON + error handling in every component,
// we do it ONCE here.
//
// Because vite.config.js proxies "/api" to http://localhost:5000, we can use
// relative URLs like "/api/resume/ats" and it just works in development.
//
// AUTH: after login we store the token in localStorage. Every request below
// automatically attaches it as an "Authorization: Bearer <token>" header, so
// protected endpoints know who we are. We keep the token in localStorage (not
// React state) so it survives a page refresh.
// ---------------------------------------------------------------------------

const TOKEN_KEY = 'ia_token' // localStorage key

// In DEVELOPMENT we leave this empty and rely on Vite's proxy ("/api" ->
// localhost:5000). In PRODUCTION we set VITE_API_URL to the deployed backend
// URL (e.g. https://your-api.onrender.com) so the built site knows where the
// API lives. Trailing slash is trimmed so "BASE + /api/..." is always clean.
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

// Turn a relative path like "/api/resume/ats" into a full URL when a base is set.
function url(path) {
  return API_BASE + path
}

// --- token helpers (used by AuthContext) ---
export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

// Build the auth header only if we have a token.
function authHeaders() {
  const token = getToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

// Send a JSON POST and return the parsed JSON response.
// Throws an Error (with the backend's message) if the response is not OK.
export async function postJSON(path, body) {
  const res = await fetch(url(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(body),
  })
  return handle(res)
}

// Send a file (and optional extra fields) as multipart/form-data.
// Used for resume upload. We do NOT set Content-Type — the browser sets the
// correct multipart boundary automatically when you pass a FormData object.
export async function postForm(path, formData) {
  const res = await fetch(url(path), {
    method: 'POST',
    headers: { ...authHeaders() }, // no Content-Type here on purpose
    body: formData,
  })
  return handle(res)
}

// Simple GET returning parsed JSON.
export async function getJSON(path) {
  const res = await fetch(url(path), { headers: { ...authHeaders() } })
  return handle(res)
}

// Shared response handler: parse JSON, throw a friendly error on failure.
async function handle(res) {
  let data
  try {
    data = await res.json()
  } catch {
    data = null
  }
  if (!res.ok) {
    // Our backend always returns { error: "..." } on failures.
    const message = (data && data.error) || `Request failed (${res.status})`
    const err = new Error(message)
    err.status = res.status
    err.retryAfterSeconds = data && data.retryAfterSeconds // used for AI rate limits
    throw err
  }
  return data
}
