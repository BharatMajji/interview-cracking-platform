// src/pages/Upload.jsx
// ---------------------------------------------------------------------------
// The Upload Resume page. This is the FIRST thing a user does — every other
// feature (ATS, Job Match, Interview) needs a resume id, which we get here.
//
// Flow:
//   1) User picks a .pdf / .docx / .txt file (or drags it in).
//   2) We POST it to /api/resume/upload as multipart/form-data.
//   3) Backend extracts the text, saves it, and returns { resumeId, ... }.
//   4) We store { id, fileName } in ResumeContext so the whole app knows it.
//   5) We show a success card + quick links to the next features.
// ---------------------------------------------------------------------------

import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { postForm } from '../api/client'
import { useResume } from '../context/ResumeContext'
import './Upload.css'

// Which file types we accept. Kept in one place so the <input> and the
// human-readable hint never drift apart.
const ACCEPT = '.pdf,.docx,.txt'
const MAX_MB = 5

export default function Upload() {
  const { resume, setResume } = useResume()
  const navigate = useNavigate()
  const inputRef = useRef(null)

  const [file, setFile] = useState(null)       // the File the user picked
  const [dragging, setDragging] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)   // backend response on success

  // Validate + remember a chosen file (used by both click and drag-drop).
  function chooseFile(f) {
    setError('')
    setResult(null)
    if (!f) return

    const okExt = /\.(pdf|docx|txt)$/i.test(f.name)
    if (!okExt) {
      setError('Unsupported file type. Please upload a PDF, DOCX, or TXT file.')
      return
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      setError(`File is too large (max ${MAX_MB} MB).`)
      return
    }
    setFile(f)
  }

  async function handleUpload() {
    if (!file) return
    setLoading(true)
    setError('')
    setResult(null)

    try {
      // FormData = how you send files. The field name MUST be "resume"
      // because the backend uses multer's upload.single('resume').
      const formData = new FormData()
      formData.append('resume', file)

      const data = await postForm('/api/resume/upload', formData)

      // Share it app-wide. NOTE: context uses { id }, backend sends { resumeId }.
      setResume({ id: data.resumeId, fileName: data.fileName })
      setResult(data)
    } catch (err) {
      setError(err.message || 'Upload failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // ---- Drag & drop handlers ----
  function onDrop(e) {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files?.[0]
    chooseFile(f)
  }

  return (
    <div className="container upload">
      <header className="page-head">
        <h1>📄 Upload your resume</h1>
        <p className="muted">
          We'll read the text from your file and use it to power the ATS score,
          job match, and AI interview. Nothing is shared — it's your resume.
        </p>
      </header>

      {/* Drop zone */}
      <div
        className={`dropzone card ${dragging ? 'dropzone-active' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
      >
        <div className="dropzone-icon">⬆️</div>
        <p className="dropzone-title">
          {file ? file.name : 'Click to browse or drag a file here'}
        </p>
        <p className="muted dropzone-hint">
          Accepts PDF, DOCX or TXT · up to {MAX_MB} MB
        </p>

        {/* The real file input is hidden; we trigger it via the drop zone. */}
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={(e) => chooseFile(e.target.files?.[0])}
        />
      </div>

      {/* Selected file + action row */}
      {file && (
        <div className="row upload-actions">
          <span className="chip" title={file.name}>
            📎 {file.name} · {(file.size / 1024).toFixed(0)} KB
          </span>
          <button className="btn" onClick={handleUpload} disabled={loading}>
            {loading ? <><span className="spinner" /> Uploading…</> : 'Upload & extract text'}
          </button>
          {!loading && (
            <button
              className="btn btn-ghost"
              onClick={() => { setFile(null); setResult(null); setError('') }}
            >
              Clear
            </button>
          )}
        </div>
      )}

      {/* Error message */}
      {error && <div className="alert alert-error">{error}</div>}

      {/* Success card */}
      {result && (
        <div className="alert alert-success stack">
          <strong>✅ Resume uploaded successfully!</strong>
          <div className="result-meta muted">
            <span>File: {result.fileName}</span>
            <span>Type: {result.fileType}</span>
            <span>{result.charCount.toLocaleString()} characters extracted</span>
          </div>

          <div>
            <label>Extracted text preview</label>
            <pre className="preview">{result.textPreview}</pre>
          </div>

          <div className="row">
            <button className="btn" onClick={() => navigate('/ats')}>
              Next: ATS Score →
            </button>
            <button className="btn btn-ghost" onClick={() => navigate('/job-match')}>
              Job Match
            </button>
            <button className="btn btn-ghost" onClick={() => navigate('/interview')}>
              Start Interview
            </button>
          </div>
        </div>
      )}

      {/* If a resume is already loaded (e.g. from a previous upload) */}
      {resume && !result && (
        <div className="alert alert-info">
          Currently loaded: <strong>{resume.fileName}</strong>. Uploading a new
          file will replace it.
        </div>
      )}
    </div>
  )
}
