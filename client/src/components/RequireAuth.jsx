// src/components/RequireAuth.jsx
// ---------------------------------------------------------------------------
// A route guard. Wrap any page that needs a logged-in user with <RequireAuth>.
//
//   - While we're still checking the saved token, show a tiny "loading" so we
//     don't flash the login page for already-logged-in users on refresh.
//   - If not logged in, redirect to /login and remember where they wanted to go
//     (via router "state") so we can send them back after they sign in.
//   - If logged in, render the page (children).
// ---------------------------------------------------------------------------

import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function RequireAuth({ children }) {
  const { isAuthed, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <div className="container" style={{ padding: '2rem' }}>Loading…</div>
  }

  if (!isAuthed) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return children
}
