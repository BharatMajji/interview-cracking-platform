// src/hooks/useSpeechRecognition.js
// ---------------------------------------------------------------------------
// A small React hook around the browser's built-in Web Speech API
// (SpeechRecognition). It turns the user's spoken words into text — no external
// library and no API key needed. Works in Chrome and Edge (desktop). Firefox
// does not support it, so we expose `supported` and the UI falls back to typing.
//
// What it gives you:
//   supported   - is speech recognition available in this browser?
//   listening   - is the mic currently on?
//   transcript  - the FINAL recognized text so far (editable by the caller)
//   interim     - the in-progress words being recognized right now (live)
//   error       - last error (e.g. 'not-allowed' if mic permission denied)
//   start/stop  - turn the mic on/off
//   reset       - clear the transcript (call before the next question)
//   setTranscript - overwrite the transcript (used when the user edits the box)
// ---------------------------------------------------------------------------

import { useCallback, useEffect, useRef, useState } from 'react'

// The API is called SpeechRecognition in the spec, but Chrome/Edge still expose
// it under the webkit- prefix, so we check both.
function getSpeechRecognition() {
  if (typeof window === 'undefined') return null
  return window.SpeechRecognition || window.webkitSpeechRecognition || null
}

export function useSpeechRecognition() {
  const SR = getSpeechRecognition()
  const supported = !!SR

  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [interim, setInterim] = useState('')
  const [error, setError] = useState('')

  // A ref that holds the accumulated FINAL transcript. We keep it in a ref (not
  // just state) because the recognition callbacks are set up once and need the
  // latest value without re-registering.
  const finalRef = useRef('')
  const recognitionRef = useRef(null)

  useEffect(() => {
    if (!supported) return

    const recognition = new SR()
    recognition.continuous = true      // keep listening across pauses
    recognition.interimResults = true  // stream partial words as we speak
    recognition.lang = 'en-US'

    // Fires repeatedly as speech is recognized.
    recognition.onresult = (event) => {
      let interimText = ''
      // Only look at results from resultIndex onward (the new ones).
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const text = result[0].transcript
        if (result.isFinal) {
          // Append finalized text (collapse extra spaces).
          finalRef.current = (finalRef.current + ' ' + text).replace(/\s+/g, ' ').trimStart()
        } else {
          interimText += text
        }
      }
      setTranscript(finalRef.current)
      setInterim(interimText)
    }

    recognition.onerror = (event) => {
      setError(event.error || 'speech-error')
      setListening(false)
    }

    // Fires when recognition stops (user pressed stop, or browser timed out).
    recognition.onend = () => {
      setListening(false)
      setInterim('')
    }

    recognitionRef.current = recognition

    // Cleanup when the component using the hook unmounts.
    return () => {
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null
      try { recognition.stop() } catch { /* already stopped */ }
      recognitionRef.current = null
    }
  }, [supported, SR])

  const start = useCallback(() => {
    const r = recognitionRef.current
    if (!r) return
    setError('')
    try {
      r.start()
      setListening(true)
    } catch {
      // .start() throws if it's already running — safe to ignore.
    }
  }, [])

  const stop = useCallback(() => {
    const r = recognitionRef.current
    if (!r) return
    try { r.stop() } catch { /* already stopped */ }
    setListening(false)
  }, [])

  const reset = useCallback(() => {
    finalRef.current = ''
    setTranscript('')
    setInterim('')
  }, [])

  // Let the caller overwrite the transcript (e.g. when the user edits the box).
  const setTranscriptValue = useCallback((text) => {
    finalRef.current = text
    setTranscript(text)
  }, [])

  return {
    supported,
    listening,
    transcript,
    interim,
    error,
    start,
    stop,
    reset,
    setTranscript: setTranscriptValue,
  }
}
