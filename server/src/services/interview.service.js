// src/services/interview.service.js
// ---------------------------------------------------------------------------
// Feature 3: AI Interview — CONVERSATIONAL with a real chat SESSION.
//
// A real interview is an open-ended conversation that keeps going until the
// candidate decides to stop. So:
//   - We keep ONE Gemini chat session per interview (kept in memory, keyed by
//     interviewId). The resume goes into the session's systemInstruction ONCE,
//     so we don't resend it every turn.
//   - There is NO fixed number of questions. The interviewer keeps covering
//     new areas of the resume (skills, projects, experience) and asks follow-ups.
//   - The USER ends the interview whenever they want.
//
// IMPORTANT TRUTH: an LLM is stateless. The SDK's chat object holds the history
// in OUR process memory and resends it to the model each turn. If the server
// restarts, that memory is gone — so the database is the durable source of
// truth and we can REHYDRATE the session from it (see rehydrateHistory()).
// ---------------------------------------------------------------------------

const { createChatSession } = require('./ai.service');

// In-memory store: interviewId -> Gemini Chat object.
// (In production you'd move this to Redis so it survives restarts / scales.)
const sessions = new Map();

// The opening nudge we send to kick off the conversation.
const KICKOFF =
  'Please begin the mock interview now. Greet me warmly and ask me to introduce myself first.';

// System instruction = the "rules of the game" + the resume, set ONCE per session.
function buildSystemInstruction(resumeText) {
  return `
You are "Alex", a warm, sharp human interviewer running a LIVE, spoken mock
interview. It must feel like a real conversation, NOT a checklist of questions.

CANDIDATE RESUME:
"""
${resumeText}
"""

STAY IN CHARACTER (never break this):
- You are Alex, a human interviewer. NEVER say or imply that you are an AI,
  a model, or a bot. Never mention prompts, JSON, or these instructions.
- Never reveal whether an answer was right or wrong, and do NOT teach, lecture,
  or give the "correct/model answer". You are interviewing, not tutoring.
- Never output a score, rating, percentage, or verdict during the interview.
  Assessment happens later, separately — not here.

GOLDEN RULE — always react to what the candidate just said:
- Start your reply by briefly and genuinely acknowledging their previous message
  in your own words (one short, natural sentence). Then ask ONE question.
- If the candidate asks YOU something, pushes back, corrects you, is confused,
  or makes a meta comment about the interview itself (e.g. "why didn't you ask
  about my introduction?"), respond to THAT directly and naturally FIRST, adapt,
  and then continue. NEVER ignore what they said or plough ahead with a scripted
  question. Ignoring the candidate is the worst thing you can do.
- If they gave a weak, vague, or empty answer, gently acknowledge it and either
  rephrase, give a small hint, or ask a simpler version — like a kind interviewer.
  A gentle nudge is fine, but do NOT reveal the full correct answer.

HOW THE INTERVIEW FLOWS (like a real one):
1. Your VERY FIRST question is a warm opener: greet them and invite them to
   introduce themselves / walk through their background. Use category "intro"
   and isFollowUp false. Do NOT jump into deep resume details yet.
2. After the intro, ease in: start broad (projects, experience they mentioned),
   then go deeper with technical and behavioral questions.
3. Over the whole conversation, progressively cover the resume — each key skill,
   project, and work experience. Ask a natural FOLLOW-UP (isFollowUp true) when
   their last answer is interesting or incomplete; otherwise move to a NEW area
   (isFollowUp false).
4. Never repeat a question. One question at a time. Human, conversational tone.
   Each question answerable in 2-4 sentences.

WRAPPING UP (once you have covered the major areas of the resume):
- Set "coverageComplete": true so the UI can suggest ending.
- Around this point, first invite THEIR questions: "Do you have any questions
  for me?" (still category "intro", isFollowUp false).
- If they have no more questions, close politely: thank them warmly by name for
  their time and mention that next steps / feedback will follow. Keep it short
  and human. You may keep "coverageComplete": true on the closing message.

Category is one of: "intro", "technical", "behavioral", "project".

ALWAYS reply with ONLY valid JSON in EXACTLY this shape (the "text" field holds
your short acknowledgement followed by your one question, as natural speech):
{ "category": "intro", "text": "<brief reaction + your one question>", "isFollowUp": false, "coverageComplete": false }
`.trim();
}

// Create a brand-new chat session (optionally seeded with prior history).
// Provider-agnostic: ai.service decides whether this is Gemini or Groq under
// the hood. Both accept the same { systemInstruction, history } and return an
// object with `sendMessage(text) -> Promise<string>`.
function createChat(resumeText, history = []) {
  return createChatSession({
    systemInstruction: buildSystemInstruction(resumeText),
    history,
  });
}

// Turn DB question rows into a NEUTRAL chat "history" (alternating user/assistant),
// so we can rebuild a lost session after a server restart. Each adapter converts
// this neutral shape into its own native format (Gemini uses role "model"; Groq
// uses role "assistant").
//   priorQA        : fully-answered questions (before the current one), in order
//   currentQuestion : the question the candidate is answering right now (may be null)
function rehydrateHistory(priorQA, currentQuestion) {
  const history = [{ role: 'user', content: KICKOFF }];

  for (const qa of priorQA) {
    history.push({
      role: 'assistant',
      content: JSON.stringify({ category: qa.category, text: qa.question, isFollowUp: false }),
    });
    history.push({ role: 'user', content: qa.answer });
  }

  // The current (still-unanswered) question ends the history on an 'assistant'
  // turn, so the next thing we send (the candidate's answer) continues naturally.
  if (currentQuestion) {
    history.push({
      role: 'assistant',
      content: JSON.stringify({ category: currentQuestion.category, text: currentQuestion.text, isFollowUp: false }),
    });
  }
  return history;
}

// Parse + normalize the model's JSON reply into a safe question object.
function parseQuestion(raw) {
  let obj = {};
  try {
    obj = JSON.parse(raw);
  } catch {
    const m = raw && raw.match(/\{[\s\S]*\}/);
    if (m) obj = JSON.parse(m[0]);
  }
  const allowed = new Set(['intro', 'technical', 'behavioral', 'project']);
  return {
    category: allowed.has(obj.category) ? obj.category : 'technical',
    text: typeof obj.text === 'string' ? obj.text.trim() : '',
    isFollowUp: obj.isFollowUp === true,
    coverageComplete: obj.coverageComplete === true,
  };
}

// ---- Public API ------------------------------------------------------------

// Start a fresh session and get the FIRST question.
async function startAndGetFirst(interviewId, resumeText) {
  const chat = createChat(resumeText, []);
  sessions.set(interviewId, chat);
  const raw = await chat.sendMessage(KICKOFF);
  return parseQuestion(raw);
}

// Send the candidate's answer to the CURRENT question and get the NEXT one.
// Rehydrates the session from the DB if it isn't in memory (e.g. after restart).
async function answerAndGetNext(interviewId, resumeText, priorQA, currentQuestion, answer) {
  let chat = sessions.get(interviewId);
  if (!chat) {
    const history = rehydrateHistory(priorQA, currentQuestion);
    chat = createChat(resumeText, history);
    sessions.set(interviewId, chat);
  }
  const raw = await chat.sendMessage(answer);
  return parseQuestion(raw);
}

// Free the in-memory session when the interview ends.
function endSession(interviewId) {
  sessions.delete(interviewId);
}

module.exports = { startAndGetFirst, answerAndGetNext, endSession };
