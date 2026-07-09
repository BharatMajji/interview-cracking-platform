// src/pages/Register.jsx
// ---------------------------------------------------------------------------
// The sign-up screen. Collects name (optional) + email + password, does a
// little client-side validation, calls auth.register(), then goes Home.
//
// NOTE: the backend validates again (never trust the client alone), but
// checking here gives instant feedback without a round-trip.
// ---------------------------------------------------------------------------

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import './Auth.css'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    // Quick client-side checks for instant feedback.
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }

    setBusy(true)
    try {
      await register({ email: email.trim(), password, name: name.trim() })
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message || 'Could not create the account.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-head">
        <h1>Create your account</h1>
        <p className="muted">Start acing your interviews with AI.</p>
      </div>

      <form className="card auth-form stack" onSubmit={handleSubmit}>
        {error && <div className="alert alert-error">{error}</div>}

        <div>
          <label htmlFor="name">Name <span className="muted">(optional)</span></label>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Bharat Majji"
            autoComplete="name"
          />
        </div>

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
            placeholder="At least 6 characters"
            autoComplete="new-password"
            required
          />
        </div>

        <div>
          <label htmlFor="confirm">Confirm password</label>
          <input
            id="confirm"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Re-type your password"
            autoComplete="new-password"
            required
          />
        </div>

        <button className="btn" type="submit" disabled={busy}>
          {busy ? <><span className="spinner" /> Creating…</> : 'Create account'}
        </button>
      </form>

      <p className="auth-switch">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </div>
  )
}
