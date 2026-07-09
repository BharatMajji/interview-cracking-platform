// src/pages/Ats.jsx
// ---------------------------------------------------------------------------
// Feature 1 UI: ATS Score.
//
// Reads the current resume id from context, asks the backend to analyze it,
// and shows: an overall score ring, a per-category breakdown (bars), a plain
// summary, and a list of actionable tips.
//
// The backend AI call can hit Gemini's free-tier rate limit (HTTP 429). We
// handle that gracefully by showing how long to wait (retryAfterSeconds).
// ---------------------------------------------------------------------------

import { useState } from 'react'
import { postJSON } from '../api/client'
import { useResume } from '../context/ResumeContext'
import RequireResume from '../components/RequireResume'
import ScoreRing from '../components/ScoreRing'
import ScoreBar from '../components/ScoreBar'
import './Analysis.css'

// Human-friendly labels for the breakdown keys the backend returns.
const CATEGORY_LABELS = {
  formatting: 'Formatting',
  keywords: 'Keywords',
  sections: 'Sections',
  readability: 'Readability',
  contactInfo: 'Contact Info',
}

function AtsInner() {
  const { resume } = useResume()

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [retryAfter, setRetryAfter] = useState(null)
  const [report, setReport] = useState(null)

  async function analyze() {
    setLoading(true)
    setError('')
    setRetryAfter(null)
    setReport(null)

    try {
      const data = await postJSON('/api/resume/ats', { resumeId: resume.id })
      setReport(data)
    } catch (err) {
      setError(err.message || 'Something went wrong.')
      // Transient AI errors (429 rate limit / 503 overloaded) carry a retry hint.
      if (err.retryAfterSeconds != null) {
        setRetryAfter(err.retryAfterSeconds)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container analysis">
      <header className="page-head">
        <h1>📊 ATS Score</h1>
        <p className="muted">
          See how well <strong>{resume.fileName}</strong> would pass automated
          resume-screening software, and how to improve it.
        </p>
      </header>

      {!report && (
        <div className="card center stack">
          <p className="muted">
            We'll send your resume text to the AI reviewer and score it out of 100.
          </p>
          <div className="center">
            <button className="btn" onClick={analyze} disabled={loading}>
              {loading ? <><span className="spinner" /> Analyzing…</> : 'Analyze ATS score'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="alert alert-error stack">
          <span>{error}</span>
          {retryAfter != null && (
            <span className="muted">
              The AI is busy right now. Try again in about{' '}
              <strong>{retryAfter}s</strong>.
            </span>
          )}
        </div>
      )}

      {report && (
        <div className="stack">
          {/* Overall score + summary */}
          <div className="card result-top">
            <ScoreRing score={report.score} label="ATS score" />
            <div className="result-top-text">
              <h2>Overall: {report.score}/100</h2>
              {report.summary && <p className="muted">{report.summary}</p>}
              <button className="btn btn-ghost" onClick={analyze} disabled={loading}>
                {loading ? <><span className="spinner" /> Re-analyzing…</> : '↻ Re-analyze'}
              </button>
            </div>
          </div>

          {/* Category breakdown */}
          <div className="card stack">
            <h3>Breakdown</h3>
            {Object.entries(report.breakdown || {}).map(([key, val]) => (
              <ScoreBar key={key} label={CATEGORY_LABELS[key] || key} value={val} />
            ))}
          </div>

          {/* Tips */}
          {report.tips?.length > 0 && (
            <div className="card stack">
              <h3>💡 Tips to improve</h3>
              <ul className="tip-list">
                {report.tips.map((tip, i) => <li key={i}>{tip}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// Wrap in RequireResume so the page only runs when a resume exists.
export default function Ats() {
  return (
    <RequireResume>
      <AtsInner />
    </RequireResume>
  )
}
