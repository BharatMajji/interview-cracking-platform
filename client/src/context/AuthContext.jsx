// src/context/AuthContext.jsx
// ---------------------------------------------------------------------------
// Shared LOGIN state for the whole app.
//
// WHY: many parts of the app need to know "who is logged in?" — the Navbar
// (show name + logout), the route guard (redirect if not logged in), and pages
// (attach the user's resumes). Context lets any component read it with useAuth().
//
// WHAT IT HOLDS:
//   user    -> { id, email, name } | null
//   loading -> true while we check a saved token on first load
//   login(), register(), logout()
//
// The TOKEN itself lives in localStorage (see api/client.js). Here we keep the
// USER object in React state and, on refresh, ask the backend /me to confirm
// the saved token is still valid and re-load the user.
// ---------------------------------------------------------------------------

import { createContext, useContext, useEffect, useState } from 'react'
import { postJSON, getJSON, getToken, setToken } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true) // true until first token check finishes

  // On first mount: if we have a saved token, verify it by calling /me.
  useEffect(() => {
    const token = getToken()
    if (!token) {
      setLoading(false)
      return
    }
    getJSON('/api/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => {
        // Token was invalid/expired — clear it so the app treats us as logged out.
        setToken(null)
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  // Log in: save the token, set the user. Errors bubble up to the form.
  async function login(email, password) {
    const data = await postJSON('/api/auth/login', { email, password })
    setToken(data.token)
    setUser(data.user)
    return data.user
  }

  // Register: same shape as login (backend logs the user in immediately).
  async function register({ email, password, name }) {
    const data = await postJSON('/api/auth/register', { email, password, name })
    setToken(data.token)
    setUser(data.user)
    return data.user
  }

  // Log out: forget the token and the user.
  function logout() {
    setToken(null)
    setUser(null)
  }

  const value = { user, loading, isAuthed: !!user, login, register, logout }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// Custom hook so components just call useAuth().
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
