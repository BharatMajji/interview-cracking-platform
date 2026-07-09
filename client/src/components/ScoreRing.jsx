// src/components/ScoreRing.jsx
// ---------------------------------------------------------------------------
// A reusable circular "gauge" that shows a 0-100 score. Built with plain SVG:
// two overlapping circles, where the top circle's dash length is set from the
// score so the ring "fills up". Color changes with the score (red→amber→green).
//
// Reused by ATS, Job Match, and Scorecard pages.
// ---------------------------------------------------------------------------

import './ScoreRing.css'

// Pick a color based on how good the score is.
export function scoreColor(score) {
  if (score >= 75) return 'var(--success)'
  if (score >= 50) return 'var(--warning)'
  return 'var(--danger)'
}

export default function ScoreRing({ score = 0, size = 140, label = '' }) {
  const stroke = 12
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, score))
  const offset = circumference - (clamped / 100) * circumference
  const color = scoreColor(clamped)

  return (
    <div className="score-ring" style={{ width: size }}>
      <svg width={size} height={size}>
        {/* Track (background circle) */}
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke="var(--border)" strokeWidth={stroke}
        />
        {/* Progress arc — rotated so it starts at the top (12 o'clock) */}
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke={color} strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 0.6s ease' }}
        />
        {/* Number in the middle */}
        <text
          x="50%" y="50%" dominantBaseline="central" textAnchor="middle"
          fontSize={size * 0.26} fontWeight="700" fill="var(--text)"
        >
          {clamped}
        </text>
      </svg>
      {label && <div className="score-ring-label muted">{label}</div>}
    </div>
  )
}
