// src/pages/JobMatch.jsx
// ---------------------------------------------------------------------------
// Feature 2 UI: Job Match Score.
//
// The user pastes a job description (and optionally a job title). We send it
// together with the current resume id to the backend, which asks the AI how
// well the candidate fits. We then show:
//   - a match score ring + verdict
//   - matched skills (green pills) and missing skills (red pills)
//   - suggestions to close the gaps
//
// Same 429 rate-limit handling as the ATS page.
// ---------------------------------------------------------------------------

import { useState } from 'react'
import { postJSON } from '../api/client'
import { useResume } from '../context/ResumeContext'
import RequireResume from '../components/RequireResume'
import ScoreRing from '../components/ScoreRing'
import './Analysis.css'

function JobMatchInner() {
  const { resume } = useResume()

  const [jobTitle, setJobTitle] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [retryAfter, setRetryAfter] = useState(null)
  const [result, setResult] = useState(null)

  // The job description must be a real one (backend requires 30+ chars).
  const canSubmit = jobDescription.trim().length >= 30 && !loading

  async function analyze() {
    setLoading(true)
    setError('')
    setRetryAfter(null)
    setResult(null)

    try {
      const data = await postJSON('/api/jobmatch', {
        resumeId: resume.id,
        jobDescription: jobDescription.trim(),
        jobTitle: jobTitle.trim() || undefined,
      })
      setResult(data)
    } catch (err) {
      setError(err.message || 'Something went wrong.')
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
        <h1>🎯 Job Match</h1>
        <p className="muted">
          Paste a job description and see how well <strong>{resume.fileName}</strong>{' '}
          matches it — with the skills you have and the ones you're missing.
        </p>
      </header>

      {/* Input form */}
      <div className="card stack">
        <div>
          <label htmlFor="jobTitle">Job title (optional)</label>
          <input
            id="jobTitle"
            type="text"
            placeholder="e.g. Backend Engineer"
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="jd">Job description</label>
          <textarea
            id="jd"
            placeholder="Paste the full job description here…"
            rows={9}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
          />
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 6 }}>
            <span className="muted" style={{ fontSize: 13 }}>
              {jobDescription.trim().length < 30
                ? `Add at least ${30 - jobDescription.trim().length} more characters`
                : `${jobDescription.trim().length} characters`}
            </span>
          </div>
        </div>

        <div>
          <button className="btn" onClick={analyze} disabled={!canSubmit}>
            {loading ? <><span className="spinner" /> Analyzing…</> : 'Check job match'}
          </button>
        </div>
      </div>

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

      {/* Results */}
      {result && (
        <div className="stack">
          <div className="card result-top">
            <ScoreRing score={result.matchScore} label="match" />
            <div className="result-top-text">
              <h2>{result.verdict}</h2>
              {result.summary && <p className="muted">{result.summary}</p>}
            </div>
          </div>

          <div className="card stack">
            <h3>✅ Matched skills</h3>
            {result.matchedSkills?.length > 0 ? (
              <div className="pill-group">
                {result.matchedSkills.map((s, i) => (
                  <span key={i} className="pill pill-good">{s}</span>
                ))}
              </div>
            ) : (
              <p className="muted">No clearly matched skills found.</p>
            )}
          </div>

          <div className="card stack">
            <h3>❌ Missing / weak skills</h3>
            {result.missingSkills?.length > 0 ? (
              <div className="pill-group">
                {result.missingSkills.map((s, i) => (
                  <span key={i} className="pill pill-bad">{s}</span>
                ))}
              </div>
            ) : (
              <p className="muted">Great — nothing major is missing!</p>
            )}
          </div>

          {result.suggestions?.length > 0 && (
            <div className="card stack">
              <h3>💡 How to become a stronger fit</h3>
              <ul className="tip-list">
                {result.suggestions.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function JobMatch() {
  return (
    <RequireResume>
      <JobMatchInner />
    </RequireResume>
  )
}
