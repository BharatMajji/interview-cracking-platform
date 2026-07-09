// src/components/ScoreBar.jsx
// ---------------------------------------------------------------------------
// A reusable horizontal progress bar for a single 0-100 sub-score.
// Used for the ATS category breakdown (formatting, keywords, ...).
// ---------------------------------------------------------------------------

import { scoreColor } from './ScoreRing'
import './ScoreBar.css'

export default function ScoreBar({ label, value = 0 }) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div className="score-bar">
      <div className="score-bar-head">
        <span>{label}</span>
        <span className="muted">{clamped}/100</span>
      </div>
      <div className="score-bar-track">
        <div
          className="score-bar-fill"
          style={{ width: `${clamped}%`, background: scoreColor(clamped) }}
        />
      </div>
    </div>
  )
}
