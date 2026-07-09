// src/pages/Login.jsx
// ---------------------------------------------------------------------------
// The login screen. Collects email + password, calls auth.login(), then sends
// the user to wherever they were trying to go (or Home).
//
// Uses "controlled inputs": each field's value is React state, so we always
// know exactly what the user typed.
// ---------------------------------------------------------------------------

import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import './Auth.css'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // If the guard sent us here, it remembered where we wanted to go.
  const from = location.state?.from || '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault() // stop the browser from reloading the page on submit
    setError('')
    setBusy(true)
    try {
      await login(email.trim(), password)
      navigate(from, { replace: true }) // go back to the intended page
    } catch (err) {
      setError(err.message || 'Could not log in.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-head">
        <h1>Welcome back 👋</h1>
        <p className="muted">Log in to continue preparing.</p>
      </div>

      <form className="card auth-form stack" onSubmit={handleSubmit}>
        {error && <div className="alert alert-error">{error}</div>}

        <div>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
        </div>

        <div>
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
            autoComplete="current-password"
            required
          />
        </div>

        <button className="btn" type="submit" disabled={busy}>
          {busy ? <><span className="spinner" /> Logging in…</> : 'Log in'}
        </button>
      </form>

      <p className="auth-switch">
        New here? <Link to="/register">Create an account</Link>
      </p>
    </div>
  )
}
