// src/utils/speak.js
// ---------------------------------------------------------------------------
// Text-to-speech using the browser's built-in speechSynthesis API. Used to
// read the interviewer's question aloud so it feels like a real interview.
// No library, no API key. Safe to call even if unsupported (it just no-ops).
// ---------------------------------------------------------------------------

export function speak(text) {
  if (typeof window === 'undefined' || !window.speechSynthesis) return
  // Stop anything currently being spoken so questions don't overlap.
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'en-US'
  utterance.rate = 1       // normal speed
  utterance.pitch = 1
  window.speechSynthesis.speak(utterance)
}

export function stopSpeaking() {
  if (typeof window === 'undefined' || !window.speechSynthesis) return
  window.speechSynthesis.cancel()
}

export function speechSupported() {
  return typeof window !== 'undefined' && !!window.speechSynthesis
}
