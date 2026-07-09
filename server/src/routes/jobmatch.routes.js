// src/routes/jobmatch.routes.js
// ---------------------------------------------------------------------------
// Feature 2 endpoint: compare a saved resume to a pasted job description.
//   POST /api/jobmatch   { resumeId, jobDescription, jobTitle? }
// ---------------------------------------------------------------------------

const express = require('express');
const prisma = require('../db');
const { analyzeJobMatch } = require('../services/jobmatch.service');
const { sendAiError } = require('../utils/sendAiError');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();

// Require login for job-match.
router.use(requireAuth);

// POST /api/jobmatch
router.post('/', async (req, res) => {
  try {
    const { resumeId, jobDescription, jobTitle } = req.body;

    // 1) Validate input
    if (!resumeId) {
      return res.status(400).json({ error: 'resumeId is required.' });
    }
    if (!jobDescription || jobDescription.trim().length < 30) {
      return res.status(400).json({
        error: 'jobDescription is required and should be a real job description (30+ characters).',
      });
    }

    // 2) Load the resume text — and confirm it belongs to the logged-in user.
    const resume = await prisma.resume.findUnique({ where: { id: resumeId } });
    if (!resume || resume.userId !== req.userId) {
      return res.status(404).json({ error: 'Resume not found. Upload one first.' });
    }

    // 3) Ask the AI to compare resume vs job description
    const result = await analyzeJobMatch(resume.content, jobDescription);

    // 4) Persist the result
    const saved = await prisma.jobMatch.create({
      data: {
        resumeId: resume.id,
        jobTitle: jobTitle || null,
        jobDescription,
        matchScore: result.matchScore,
        matchedSkills: result.matchedSkills, // Json
        missingSkills: result.missingSkills, // Json
        verdict: result.verdict,
        suggestions: result.suggestions,     // Json
      },
    });

    // 5) Respond
    res.status(201).json({
      jobMatchId: saved.id,
      resumeId: resume.id,
      jobTitle: jobTitle || null,
      matchScore: result.matchScore,
      verdict: result.verdict,
      matchedSkills: result.matchedSkills,
      missingSkills: result.missingSkills,
      suggestions: result.suggestions,
      summary: result.summary,
    });
  } catch (err) {
    sendAiError(res, err, 'Job match error:');
  }
});

module.exports = router;
