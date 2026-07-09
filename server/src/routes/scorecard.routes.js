// src/routes/scorecard.routes.js
// ---------------------------------------------------------------------------
// Feature 4 endpoints: grade a completed interview.
//
//   POST /api/scorecard/generate  { interviewId }
//        -> reads the whole interview (resume + transcript), asks the AI to
//           grade it, saves a Scorecard (1-to-1 with the interview), returns it.
//
//   GET  /api/scorecard/:interviewId
//        -> fetch an already-generated scorecard.
//
// DATA MODEL: Interview (1) <-> (1) Scorecard  — enforced by @unique on
// Scorecard.interviewId. We UPSERT so re-grading updates the same row.
// ---------------------------------------------------------------------------

const express = require('express');
const prisma = require('../db');
const { generateScorecard } = require('../services/scorecard.service');
const { sendAiError } = require('../utils/sendAiError');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();

// Require login for scorecard endpoints.
router.use(requireAuth);

// POST /api/scorecard/generate
router.post('/generate', async (req, res) => {
  try {
    const { interviewId } = req.body;
    if (!interviewId) {
      return res.status(400).json({ error: 'interviewId is required.' });
    }

    // 1) Load the interview with its questions + the resume it was based on.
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

    // 2) Need at least one answered question to grade anything.
    const answered = interview.questions.filter((q) => q.answer && q.answer.trim());
    if (answered.length === 0) {
      return res.status(400).json({
        error: 'This interview has no answered questions to grade. Answer at least one question first.',
      });
    }

    // 3) Build the transcript and ask the AI to grade it.
    const transcript = interview.questions.map((q) => ({
      order: q.order,
      category: q.category,
      question: q.text,
      answer: q.answer || '',
    }));
    const card = await generateScorecard(interview.resume.content, transcript);

    // 4) Save (or update) the scorecard. upsert enforces the 1-to-1 link:
    //    one interview => at most one scorecard row.
    const saved = await prisma.scorecard.upsert({
      where: { interviewId },
      create: {
        interviewId,
        overallScore: card.overallScore,
        strengths: card.strengths,
        weaknesses: card.weaknesses,
        improvements: card.improvements,
        resources: card.resources,
        motivation: card.motivation,
      },
      update: {
        overallScore: card.overallScore,
        strengths: card.strengths,
        weaknesses: card.weaknesses,
        improvements: card.improvements,
        resources: card.resources,
        motivation: card.motivation,
      },
    });

    // 5) Make sure the interview is marked complete (in case user hit generate
    //    without pressing End first).
    if (interview.status !== 'COMPLETED') {
      await prisma.interview.update({
        where: { id: interviewId },
        data: { status: 'COMPLETED' },
      });
    }

    res.status(201).json({
      interviewId,
      questionsAnswered: answered.length,
      questionsAsked: interview.questions.length,
      scorecard: saved,
    });
  } catch (err) {
    sendAiError(res, err, 'Scorecard generate error:');
  }
});

// GET /api/scorecard/:interviewId — fetch an existing scorecard.
router.get('/:interviewId', async (req, res) => {
  try {
    const scorecard = await prisma.scorecard.findUnique({
      where: { interviewId: req.params.interviewId },
      include: { interview: { include: { resume: { select: { userId: true } } } } },
    });
    if (!scorecard || scorecard.interview.resume.userId !== req.userId) {
      return res.status(404).json({ error: 'No scorecard yet. Generate one first.' });
    }
    // Don't leak the joined interview/resume back to the client — return just the card.
    const { interview, ...card } = scorecard;
    res.json(card);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
