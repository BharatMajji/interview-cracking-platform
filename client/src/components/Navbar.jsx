// src/components/Navbar.jsx
// ---------------------------------------------------------------------------
// Top navigation bar. Uses React Router's <NavLink> so the active page is
// highlighted automatically. It also shows the currently uploaded resume.
// ---------------------------------------------------------------------------

import { NavLink, useNavigate } from 'react-router-dom'
import { useResume } from '../context/ResumeContext'
import { useAuth } from '../context/AuthContext'
import './Navbar.css'

// The feature links shown in the navbar (only when logged in).
const links = [
  { to: '/', label: 'Home', end: true },
  { to: '/upload', label: 'Upload' },
  { to: '/ats', label: 'ATS Score' },
  { to: '/job-match', label: 'Job Match' },
  { to: '/interview', label: 'Interview' },
]

export default function Navbar() {
  const { resume } = useResume()
  const { isAuthed, user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="nav">
      <div className="container nav-inner">
        <NavLink to="/" className="brand">
          🎯 <span>InterviewAce</span>
        </NavLink>

        <nav className="nav-links">
          {isAuthed ? (
            links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                {l.label}
              </NavLink>
            ))
          ) : (
            <NavLink to="/" end className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              Home
            </NavLink>
          )}
        </nav>

        {isAuthed ? (
          <div className="nav-right">
            {resume ? (
              <span className="chip" title={resume.fileName}>📄 {resume.fileName}</span>
            ) : (
              <span className="chip chip-dim">No resume</span>
            )}
            <span className="chip user-chip" title={user?.email}>
              👤 {user?.name || user?.email}
            </span>
            <button className="btn btn-ghost btn-sm" onClick={handleLogout}>Log out</button>
          </div>
        ) : (
          <div className="nav-right">
            <NavLink to="/login" className="btn btn-ghost btn-sm">Log in</NavLink>
            <NavLink to="/register" className="btn btn-sm">Sign up</NavLink>
          </div>
        )}
      </div>
    </header>
  )
}
