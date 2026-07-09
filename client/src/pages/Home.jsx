// src/pages/Home.jsx
// ---------------------------------------------------------------------------
// Landing page. Explains the 4 features and shows whether the backend is
// reachable (a small live "health check" using our API helper).
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getJSON } from '../api/client'
import './Home.css'

const features = [
  { icon: '📊', title: 'ATS Score', desc: 'See how well your resume passes automated screening software, with tips to improve.', to: '/ats' },
  { icon: '🎯', title: 'Job Match', desc: 'Paste a job description and get a match score out of 100 — matched & missing skills.', to: '/job-match' },
  { icon: '🎤', title: 'AI Interview', desc: 'A live mock interview that asks questions tailored to YOUR resume, one at a time.', to: '/interview' },
  { icon: '🏆', title: 'Scorecard', desc: 'After the interview, get graded: strengths, weaknesses, improvements & resources.', to: '/interview' },
]

export default function Home() {
  // Backend health: 'checking' | 'online' | 'offline'
  const [health, setHealth] = useState('checking')

  useEffect(() => {
    // Runs once when the page loads. Ping the backend health endpoint.
    getJSON('/api/health')
      .then(() => setHealth('online'))
      .catch(() => setHealth('offline'))
  }, [])

  return (
    <div className="container home">
      <section className="hero">
        <span className={`status status-${health}`}>
          <span className="dot" />
          {health === 'checking' && 'Checking backend…'}
          {health === 'online' && 'Backend online'}
          {health === 'offline' && 'Backend offline — start the server'}
        </span>

        <h1>Crack your next interview<br />with an AI coach 🚀</h1>
        <p className="lead muted">
          Upload your resume and let AI score it, match it to jobs, run a real
          mock interview, and grade your answers — all in one place.
        </p>

        <div className="row hero-cta">
          <Link to="/upload" className="btn">Get started — upload resume</Link>
          <Link to="/ats" className="btn btn-ghost">Try ATS score</Link>
        </div>
      </section>

      <section className="features">
        {features.map((f) => (
          <Link key={f.title} to={f.to} className="feature card">
            <div className="feature-icon">{f.icon}</div>
            <h3>{f.title}</h3>
            <p className="muted">{f.desc}</p>
          </Link>
        ))}
      </section>
    </div>
  )
}
