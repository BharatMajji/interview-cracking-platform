// src/pages/Placeholder.jsx
// Temporary page for features we haven't built yet. We'll replace each of
// these with a real page as we build feature-by-feature.

export default function Placeholder({ title }) {
  return (
    <div className="container" style={{ padding: '60px 20px' }}>
      <div className="card center">
        <h2>{title}</h2>
        <p className="muted">This page is coming next. 🚧</p>
      </div>
    </div>
  )
}
