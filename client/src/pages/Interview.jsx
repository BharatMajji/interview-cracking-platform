// src/pages/Interview.jsx
// ---------------------------------------------------------------------------
// Feature 3 UI: the CONVERSATIONAL, VOICE-BASED mock interview.
//
// Flow (a real mock interview):
//   1) Click "Start interview" -> backend creates the session, returns Q1.
//   2) The question is shown (and optionally read aloud via text-to-speech).
//   3) The candidate SPEAKS the answer: click 🎤, talk, click stop.
//      The spoken words become editable text (fix any mistakes if you like).
//   4) Click "Submit answer" -> backend saves it and returns the NEXT question.
//   5) Repeat as long as you want (no fixed number of questions).
//   6) Click "End interview" -> backend marks it complete.
//   7) Then "Generate scorecard" -> go to the graded results.
//
// Voice input uses the browser's Web Speech API (useSpeechRecognition hook).
// If the browser doesn't support it, the same box still works by typing.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { postJSON } from '../api/client'
import { useResume } from '../context/ResumeContext'
import RequireResume from '../components/RequireResume'
import { useSpeechRecognition } from '../hooks/useSpeechRecognition'
import { speak, stopSpeaking, speechSupported } from '../utils/speak'
import './Interview.css'

function InterviewInner() {
  const { resume } = useResume()
  const navigate = useNavigate()

  // Voice input hook
  const {
    supported: micSupported,
    listening,
    transcript,
    interim,
    error: micError,
    start: startMic,
    stop: stopMic,
    reset: resetMic,
    setTranscript,
  } = useSpeechRecognition()

  // 'idle' before start, 'active' during, 'ended' after the user stops.
  const [phase, setPhase] = useState('idle')
  const [interviewId, setInterviewId] = useState(null)
  const [current, setCurrent] = useState(null)   // current question object
  const [history, setHistory] = useState([])      // [{ category, question, answer }]
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [retryAfter, setRetryAfter] = useState(null)
  const [readAloud, setReadAloud] = useState(speechSupported())
  const [endSummary, setEndSummary] = useState(null)

  // Auto-scroll the transcript to the bottom as new turns arrive.
  const bottomRef = useRef(null)
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [history, current])

  // Read each new question aloud (if enabled). Runs whenever the question changes.
  useEffect(() => {
    if (current && readAloud) speak(current.text)
    // Stop any speech if we leave the page.
    return () => stopSpeaking()
  }, [current, readAloud])

  function handleAiError(err) {
    setError(err.message || 'Something went wrong.')
    if (err.retryAfterSeconds != null) {
      setRetryAfter(err.retryAfterSeconds)
    }
  }

  async function startInterview() {
    setLoading(true); setError(''); setRetryAfter(null)
    try {
      const data = await postJSON('/api/interview/start', { resumeId: resume.id })
      setInterviewId(data.interviewId)
      setCurrent(data.question)
      setHistory([])
      setPhase('active')
      resetMic()
    } catch (err) {
      handleAiError(err)
    } finally {
      setLoading(false)
    }
  }

  async function submitAnswer() {
    const answer = transcript.trim()
    if (!answer || loading) return

    if (listening) stopMic()
    stopSpeaking()
    setLoading(true); setError(''); setRetryAfter(null)

    // Optimistically add this Q&A to the visible transcript.
    const answeredQuestion = current
    setHistory((h) => [
      ...h,
      { category: answeredQuestion.category, question: answeredQuestion.text, answer },
    ])
    setCurrent(null)

    try {
      const data = await postJSON('/api/interview/reply', { interviewId, answer })
      setCurrent(data.question)
      resetMic()
    } catch (err) {
      // On failure, restore the question so the user can retry submitting.
      setCurrent(answeredQuestion)
      setHistory((h) => h.slice(0, -1))
      setTranscript(answer)
      handleAiError(err)
    } finally {
      setLoading(false)
    }
  }

  async function endInterview() {
    if (loading) return
    if (listening) stopMic()
    stopSpeaking()
    setLoading(true); setError(''); setRetryAfter(null)
    try {
      const data = await postJSON('/api/interview/end', { interviewId })
      setEndSummary(data)
      setCurrent(null)
      setPhase('ended')
    } catch (err) {
      handleAiError(err)
    } finally {
      setLoading(false)
    }
  }

  function toggleMic() {
    if (listening) stopMic()
    else { stopSpeaking(); startMic() }  // don't record ourselves reading aloud
  }

  // ---------------------- RENDER ----------------------

  // IDLE: intro + start button
  if (phase === 'idle') {
    return (
      <div className="container interview">
        <header className="page-head">
          <h1>🎤 AI Mock Interview</h1>
          <p className="muted">
            A live, spoken interview based on <strong>{resume.fileName}</strong>.
            The AI asks one question at a time and reacts to your answers — just
            like a real interviewer. Speak your answers out loud.
          </p>
        </header>

        <div className="card stack">
          <ul className="how-list">
            <li>🗣️ Click the mic and <strong>speak</strong> your answer.</li>
            <li>✏️ Your words appear as text — edit them if needed.</li>
            <li>➡️ Submit to get the next question (no fixed limit).</li>
            <li>🏁 End whenever you want, then get your scorecard.</li>
          </ul>

          {!micSupported && (
            <div className="alert alert-info">
              Your browser doesn't support voice input. You can still type your
              answers. For voice, use Chrome or Edge on desktop.
            </div>
          )}

          <div className="center">
            <button className="btn" onClick={startInterview} disabled={loading}>
              {loading ? <><span className="spinner" /> Starting…</> : 'Start interview'}
            </button>
          </div>
        </div>

        {error && (
          <div className="alert alert-error stack">
            <span>{error}</span>
            {retryAfter != null && <span className="muted">Try again in about <strong>{retryAfter}s</strong>.</span>}
          </div>
        )}
      </div>
    )
  }

  // ENDED: summary + generate scorecard
  if (phase === 'ended') {
    return (
      <div className="container interview">
        <header className="page-head">
          <h1>🏁 Interview finished</h1>
          <p className="muted">Nice work! Here's a quick summary.</p>
        </header>

        <div className="card stack center">
          <div className="end-stats">
            <div><strong>{endSummary?.questionsAsked ?? 0}</strong><span className="muted"> asked</span></div>
            <div><strong>{endSummary?.questionsAnswered ?? 0}</strong><span className="muted"> answered</span></div>
          </div>
          <p className="muted">
            Generate your scorecard to see strengths, weaknesses, and a score out
            of 100 based on everything you answered.
          </p>
          <div className="row center">
            <button className="btn" onClick={() => navigate(`/scorecard/${interviewId}`)}>
              🏆 Generate scorecard →
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => { setPhase('idle'); setInterviewId(null); setHistory([]); setEndSummary(null) }}
            >
              Start a new interview
            </button>
          </div>
        </div>

        {history.length > 0 && (
          <div className="card stack transcript">
            <h3>Transcript</h3>
            {history.map((turn, i) => (
              <div key={i} className="turn">
                <div className="bubble bubble-q">
                  <span className="turn-tag">{turn.category || 'Question'}</span>
                  {turn.question}
                </div>
                <div className="bubble bubble-a">{turn.answer}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  // ACTIVE: the live interview
  return (
    <div className="container interview">
      <header className="page-head interview-head">
        <div>
          <h1>🎤 Interview in progress</h1>
          <p className="muted">Question {history.length + 1} · speak or type your answer</p>
        </div>
        <label className="read-toggle">
          <input type="checkbox" checked={readAloud} onChange={(e) => setReadAloud(e.target.checked)} />
          🔊 Read questions aloud
        </label>
      </header>

      {/* Conversation transcript */}
      <div className="card stack transcript">
        {history.map((turn, i) => (
          <div key={i} className="turn">
            <div className="bubble bubble-q">
              <span className="turn-tag">{turn.category || 'Question'}</span>
              {turn.question}
            </div>
            <div className="bubble bubble-a">{turn.answer}</div>
          </div>
        ))}

        {/* Current (unanswered) question */}
        {current && (
          <div className="turn">
            <div className="bubble bubble-q bubble-current">
              <span className="turn-tag">
                {current.category || 'Question'}{current.isFollowUp ? ' · follow-up' : ''}
              </span>
              {current.text}
              {speechSupported() && (
                <button
                  className="icon-btn"
                  title="Replay question"
                  onClick={() => speak(current.text)}
                >🔊</button>
              )}
            </div>
          </div>
        )}

        {!current && loading && (
          <div className="bubble bubble-q bubble-current muted">
            <span className="spinner" /> Interviewer is thinking…
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Answer area */}
      <div className="card stack answer-area">
        <label>Your answer</label>
        <textarea
          rows={4}
          placeholder={micSupported ? 'Click the mic and speak — or type here…' : 'Type your answer here…'}
          value={transcript + (interim ? (transcript ? ' ' : '') + interim : '')}
          onChange={(e) => setTranscript(e.target.value)}
          disabled={loading}
        />

        {listening && (
          <div className="listening-indicator">
            <span className="pulse" /> Listening… {interim && <em className="muted">"{interim}"</em>}
          </div>
        )}
        {micError && (
          <div className="alert alert-error">
            {micError === 'not-allowed'
              ? 'Microphone permission was blocked. Allow mic access in your browser to speak.'
              : `Voice error: ${micError}. You can still type your answer.`}
          </div>
        )}

        <div className="row answer-actions">
          {micSupported && (
            <button
              className={`btn ${listening ? 'btn-recording' : 'btn-ghost'}`}
              onClick={toggleMic}
              disabled={loading}
            >
              {listening ? '⏹ Stop' : '🎤 Speak'}
            </button>
          )}
          <button className="btn" onClick={submitAnswer} disabled={loading || !transcript.trim()}>
            {loading ? <><span className="spinner" /> Sending…</> : 'Submit answer →'}
          </button>
          {transcript && !loading && (
            <button className="btn btn-ghost" onClick={() => { resetMic() }}>Clear</button>
          )}
          <button className="btn btn-danger-ghost" onClick={endInterview} disabled={loading}>
            🏁 End interview
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error stack">
          <span>{error}</span>
          {retryAfter != null && (
            <span className="muted">
              The AI is busy right now. Try again in about <strong>{retryAfter}s</strong>.
              Your answer is safe — just press Submit again.
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export default function Interview() {
  return (
    <RequireResume>
      <InterviewInner />
    </RequireResume>
  )
}
