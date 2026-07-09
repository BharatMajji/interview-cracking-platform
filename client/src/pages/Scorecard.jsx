// src/pages/Scorecard.jsx
// ---------------------------------------------------------------------------
// Feature 4 UI: the interview Scorecard.
//
// URL: /scorecard/:interviewId  (we read the id from the URL with useParams).
//
// Flow:
//   1) On load, GET /api/scorecard/:interviewId — this is FREE (no AI call).
//        - If a scorecard already exists (e.g. you regenerated), show it.
//        - If 404 (not graded yet), auto-generate it once.
//   2) Generating calls POST /api/scorecard/generate { interviewId } which asks
//      the AI to grade the whole interview against the resume. This DOES use an
//      AI call, so it can hit the 429 rate limit — handled with a retry button.
//   3) Show: overall score ring, strengths, weaknesses, improvements,
//      learning resources (links), and a motivational note.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { getJSON, postJSON } from '../api/client'
import ScoreRing from '../components/ScoreRing'
import './Scorecard.css'

export default function Scorecard() {
  const { interviewId } = useParams()

  // 'loading' = checking for an existing card; 'generating' = AI grading;
  // 'done' = showing a card; 'error' = something failed.
  const [status, setStatus] = useState('loading')
  const [card, setCard] = useState(null)
  const [error, setError] = useState('')
  const [retryAfter, setRetryAfter] = useState(null)

  // Guard so the auto-generate effect only fires once (React runs effects twice
  // in dev StrictMode; this prevents a double AI call).
  const startedRef = useRef(false)

  async function generate() {
    setStatus('generating')
    setError('')
    setRetryAfter(null)
    try {
      const data = await postJSON('/api/scorecard/generate', { interviewId })
      setCard(data.scorecard)
      setStatus('done')
    } catch (err) {
      setError(err.message || 'Could not generate the scorecard.')
      if (err.retryAfterSeconds != null) setRetryAfter(err.retryAfterSeconds)
      setStatus('error')
    }
  }

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true

    // Step 1: is there already a scorecard? (free GET, no AI)
    getJSON(`/api/scorecard/${interviewId}`)
      .then((existing) => {
        setCard(existing)
        setStatus('done')
      })
      .catch((err) => {
        // 404 = not graded yet -> generate it. Any other error -> show it.
        if (err.status === 404) {
          generate()
        } else {
          setError(err.message || 'Could not load the scorecard.')
          setStatus('error')
        }
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interviewId])

  // ---- Loading / generating states ----
  if (status === 'loading' || status === 'generating') {
    return (
      <div className="container scorecard">
        <div className="card center stack">
          <span className="spinner" style={{ width: 28, height: 28 }} />
          <h2>{status === 'generating' ? 'Grading your interview…' : 'Loading…'}</h2>
          <p className="muted">
            {status === 'generating'
              ? 'The AI is reviewing every answer against your resume. This takes a few seconds.'
              : 'Checking for your scorecard.'}
          </p>
        </div>
      </div>
    )
  }

  // ---- Error state (with retry) ----
  if (status === 'error') {
    return (
      <div className="container scorecard">
        <div className="alert alert-error stack">
          <strong>{error}</strong>
          {retryAfter != null && (
            <span className="muted">
              The AI is busy right now. Wait about <strong>{retryAfter}s</strong>, then retry.
            </span>
          )}
        </div>
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn" onClick={generate}>↻ Try again</button>
          <Link to="/interview" className="btn btn-ghost">Back to interview</Link>
        </div>
      </div>
    )
  }

  // ---- Done: show the scorecard ----
  return (
    <div className="container scorecard">
      <header className="page-head">
        <h1>🏆 Your Interview Scorecard</h1>
        <p className="muted">An honest grade based on how you answered, against your resume.</p>
      </header>

      <div className="stack">
        {/* Score + motivation */}
        <div className="card result-top">
          <ScoreRing score={card.overallScore} label="overall" />
          <div className="result-top-text">
            <h2>{card.overallScore}/100</h2>
            {card.motivation && <p className="motivation">{card.motivation}</p>}
          </div>
        </div>

        {/* Strengths + weaknesses side by side */}
        <div className="two-col">
          <div className="card stack">
            <h3>💪 Strengths</h3>
            <PointList items={card.strengths} empty="No strengths captured." />
          </div>
          <div className="card stack">
            <h3>⚠️ Weaknesses</h3>
            <PointList items={card.weaknesses} empty="No weaknesses captured." />
          </div>
        </div>

        {/* Improvements */}
        <div className="card stack">
          <h3>🛠️ What to work on next</h3>
          <PointList items={card.improvements} empty="No improvement points captured." />
        </div>

        {/* Resources */}
        {card.resources?.length > 0 && (
          <div className="card stack">
            <h3>📚 Learning resources</h3>
            <ul className="resource-list">
              {card.resources.map((r, i) => (
                <li key={i}>
                  {r.url ? (
                    <a href={r.url} target="_blank" rel="noopener noreferrer">{r.title} ↗</a>
                  ) : (
                    <span>{r.title}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Actions */}
        <div className="row">
          <button className="btn btn-ghost" onClick={generate}>↻ Regenerate</button>
          <Link to="/interview" className="btn btn-ghost">New interview</Link>
          <Link to="/" className="btn btn-ghost">Home</Link>
        </div>
      </div>
    </div>
  )
}

// Small helper component: renders a bullet list, or a muted empty message.
function PointList({ items, empty }) {
  if (!items || items.length === 0) return <p className="muted">{empty}</p>
  return (
    <ul className="point-list">
      {items.map((p, i) => <li key={i}>{p}</li>)}
    </ul>
  )
}
