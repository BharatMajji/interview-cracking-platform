// src/routes/interview.routes.js
// ---------------------------------------------------------------------------
// Feature 3 — CONVERSATIONAL mock interview driven by a chat session.
//
//   POST /api/interview/start   { resumeId }
//        -> creates an Interview + chat session, returns the FIRST question.
//
//   POST /api/interview/reply   { interviewId, answer }
//        -> saves the answer to the current question, returns the NEXT question.
//           There is NO fixed limit — it keeps going until the user ends it.
//
//   POST /api/interview/end     { interviewId }
//        -> the candidate chose to stop. Marks the interview COMPLETED and frees
//           the session. (Scoring the whole thing happens in Feature 4.)
//
//   GET  /api/interview/:id     -> the full transcript so far.
//
// At any moment there is exactly ONE unanswered question = "the current one".
// ---------------------------------------------------------------------------

const express = require('express');
const prisma = require('../db');
const {
  startAndGetFirst,
  answerAndGetNext,
  endSession,
} = require('../services/interview.service');
const { sendAiError } = require('../utils/sendAiError');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();

// Require login for every interview endpoint.
router.use(requireAuth);

function toClientQuestion(q, meta) {
  return {
    questionId: q.id,
    order: q.order,
    category: q.category,
    text: q.text,
    isFollowUp: meta.isFollowUp,
    coverageComplete: meta.coverageComplete,
  };
}

// POST /api/interview/start
router.post('/start', async (req, res) => {
  try {
    const { resumeId } = req.body;
    if (!resumeId) {
      return res.status(400).json({ error: 'resumeId is required.' });
    }

    const resume = await prisma.resume.findUnique({ where: { id: resumeId } });
    if (!resume || resume.userId !== req.userId) {
      return res.status(404).json({ error: 'Resume not found. Upload one first.' });
    }

    // Create the interview session (questions are added as the chat unfolds).
    const interview = await prisma.interview.create({
      data: { resumeId: resume.id, status: 'IN_PROGRESS' },
    });

    // Ask the AI for the opening question.
    const first = await startAndGetFirst(interview.id, resume.content);
    if (!first.text) {
      return res.status(502).json({ error: 'AI did not return a question. Please try again.' });
    }

    const q = await prisma.question.create({
      data: {
        interviewId: interview.id,
        order: 1,
        category: first.category,
        text: first.text,
      },
    });

    res.status(201).json({
      interviewId: interview.id,
      status: interview.status,
      questionNumber: 1,
      done: false,
      question: toClientQuestion(q, first),
    });
  } catch (err) {
    sendAiError(res, err, 'Interview start error:');
  }
});

// POST /api/interview/reply
router.post('/reply', async (req, res) => {
  try {
    const { interviewId, answer } = req.body;
    if (!interviewId) {
      return res.status(400).json({ error: 'interviewId is required.' });
    }
    if (typeof answer !== 'string' || answer.trim().length === 0) {
      return res.status(400).json({ error: 'answer (non-empty text) is required.' });
    }

    const interview = await prisma.interview.findUnique({
      where: { id: interviewId },
      include: {
        questions: { orderBy: { order: 'asc' } },
        resume: true,
      },
    });
    if (!interview) {
      return res.status(404).json({ error: 'Interview not found.' });
    }
    if (interview.resume.userId !== req.userId) {
      return res.status(404).json({ error: 'Interview not found.' });
    }
    if (interview.status === 'COMPLETED') {
      return res.status(400).json({ error: 'This interview is already completed.' });
    }

    // Find the question still waiting for an answer.
    let current = interview.questions.find((q) => q.answer === null);
    let answerToSend;

    if (current) {
      // NORMAL path: save the candidate's answer to the pending question.
      await prisma.question.update({
        where: { id: current.id },
        data: { answer: answer.trim(), answeredAt: new Date() },
      });
      answerToSend = answer.trim();
    } else {
      // RETRY path: the previous answer was already saved, but generating the
      // NEXT question failed last time (e.g. the AI was briefly rate-limited or
      // overloaded). We must NOT save again — instead, regenerate the next
      // question from the transcript we already have, so the interview isn't
      // stuck. The last answered question is our context.
      const answered = interview.questions.filter((q) => q.answer !== null);
      if (answered.length === 0) {
        return res.status(400).json({ error: 'No question to answer yet. Start the interview first.' });
      }
      current = answered[answered.length - 1];
      answerToSend = current.answer;      // reuse the stored answer
      endSession(interview.id);           // drop any half-finished in-memory session
    }

    // Prior Q&A = everything answered BEFORE this turn (used to rehydrate the
    // chat session if it was lost, e.g. after a server restart or the retry above).
    const priorQA = interview.questions
      .filter((q) => q.answer !== null && q.id !== current.id)
      .map((q) => ({ category: q.category, question: q.text, answer: q.answer }));

    // Ask the AI for the next question, feeding it the answer for this turn.
    const next = await answerAndGetNext(
      interview.id,
      interview.resume.content,
      priorQA,
      { category: current.category, text: current.text },
      answerToSend
    );
    if (!next.text) {
      return res.status(502).json({ error: 'AI did not return the next question. Please try again.' });
    }

    const nextQ = await prisma.question.create({
      data: {
        interviewId: interview.id,
        order: current.order + 1,
        category: next.category,
        text: next.text,
      },
    });

    res.json({
      interviewId: interview.id,
      status: 'IN_PROGRESS',
      questionNumber: nextQ.order,
      done: false,
      question: toClientQuestion(nextQ, next),
    });
  } catch (err) {
    sendAiError(res, err, 'Interview reply error:');
  }
});

// POST /api/interview/end — the candidate chose to stop.
router.post('/end', async (req, res) => {
  try {
    const { interviewId } = req.body;
    if (!interviewId) {
      return res.status(400).json({ error: 'interviewId is required.' });
    }

    const interview = await prisma.interview.findUnique({
      where: { id: interviewId },
      include: { questions: true, resume: { select: { userId: true } } },
    });
    if (!interview || interview.resume.userId !== req.userId) {
      return res.status(404).json({ error: 'Interview not found.' });
    }

    await prisma.interview.update({
      where: { id: interviewId },
      data: { status: 'COMPLETED' },
    });
    endSession(interviewId); // free the in-memory chat session

    const answered = interview.questions.filter((q) => q.answer !== null).length;

    res.json({
      interviewId,
      status: 'COMPLETED',
      done: true,
      questionsAsked: interview.questions.length,
      questionsAnswered: answered,
      message: 'Interview ended. You can now generate your scorecard.',
    });
  } catch (err) {
    console.error('Interview end error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/interview/:id — full transcript.
router.get('/:id', async (req, res) => {
  try {
    const interview = await prisma.interview.findUnique({
      where: { id: req.params.id },
      include: {
        questions: { orderBy: { order: 'asc' } },
        resume: { select: { userId: true } },
      },
    });
    if (!interview || interview.resume.userId !== req.userId) {
      return res.status(404).json({ error: 'Interview not found.' });
    }
    res.json(interview);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
