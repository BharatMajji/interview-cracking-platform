// src/components/RequireResume.jsx
// ---------------------------------------------------------------------------
// Several pages (ATS, Job Match, Interview) can't do anything without an
// uploaded resume. Instead of repeating the same "please upload first" message
// on each page, we wrap their content in <RequireResume>. If no resume is in
// context, it shows a friendly prompt + a button to the Upload page; otherwise
// it renders its children normally.
// ---------------------------------------------------------------------------

import { Link } from 'react-router-dom'
import { useResume } from '../context/ResumeContext'

export default function RequireResume({ children }) {
  const { resume } = useResume()

  if (!resume) {
    return (
      <div className="container" style={{ padding: '48px 20px' }}>
        <div className="card center stack">
          <div style={{ fontSize: 34 }}>📄</div>
          <h2>No resume uploaded yet</h2>
          <p className="muted">
            Upload your resume first — then this feature can analyze it.
          </p>
          <div className="center">
            <Link to="/upload" className="btn">Upload a resume</Link>
          </div>
        </div>
      </div>
    )
  }

  return children
}
