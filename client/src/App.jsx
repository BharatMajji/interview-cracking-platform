// src/App.jsx
// ---------------------------------------------------------------------------
// The root component. It defines the app's LAYOUT (navbar on top, page below)
// and the ROUTES (which URL shows which page).
//
// <Routes> works like a switch: it renders the <Route> whose path matches the
// current URL. We'll swap the Placeholder pages for real ones as we build them.
// ---------------------------------------------------------------------------

import { Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import RequireAuth from './components/RequireAuth'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import Upload from './pages/Upload'
import Ats from './pages/Ats'
import JobMatch from './pages/JobMatch'
import Interview from './pages/Interview'
import Scorecard from './pages/Scorecard'
import Placeholder from './pages/Placeholder'

export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Routes>
          {/* Public pages */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Protected pages — must be logged in (RequireAuth redirects to /login) */}
          <Route path="/upload" element={<RequireAuth><Upload /></RequireAuth>} />
          <Route path="/ats" element={<RequireAuth><Ats /></RequireAuth>} />
          <Route path="/job-match" element={<RequireAuth><JobMatch /></RequireAuth>} />
          <Route path="/interview" element={<RequireAuth><Interview /></RequireAuth>} />
          <Route path="/scorecard/:interviewId" element={<RequireAuth><Scorecard /></RequireAuth>} />

          <Route path="*" element={<Placeholder title="Page not found" />} />
        </Routes>
      </main>
    </>
  )
}
