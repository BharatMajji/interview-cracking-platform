// src/routes/resume.routes.js
// ---------------------------------------------------------------------------
// Endpoints for uploading a resume and reading its extracted text.
//   POST /api/resume/upload   -> upload a file, extract text, save to DB
//   POST /api/resume/ats      -> ATS analysis of a saved resume
//   GET  /api/resume/:id      -> fetch a saved resume by id
//
// AUTH: every route here now requires a logged-in user (requireAuth). The
// resume is saved under THAT user, and a user can only read/analyze their OWN
// resumes (ownership checks below).
// ---------------------------------------------------------------------------

const express = require('express');
const multer = require('multer');
const prisma = require('../db');
const { extractText } = require('../services/parser.service');
const { analyzeAts } = require('../services/ats.service');
const { sendAiError } = require('../utils/sendAiError');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();

// Lock EVERY endpoint in this file behind login. Runs before each handler and
// sets req.userId. No token → 401 before we ever touch the database.
router.use(requireAuth);

// --- Multer config: keep the uploaded file in MEMORY (not on disk) ---
// We only need the bytes long enough to extract text, so memory is simplest.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max — resumes are small
});

// POST /api/resume/upload
// `upload.single('resume')` tells multer to expect ONE file in a form field
// named "resume". The file then appears as req.file.
router.post('/upload', upload.single('resume'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded. Use form field name "resume".' });
    }

    // 1) Extract plain text from the uploaded file bytes
    const { text, fileType } = await extractText(
      req.file.buffer,
      req.file.mimetype,
      req.file.originalname
    );

    // 2) Guard against empty/garbage extractions (e.g. scanned image PDFs)
    if (!text || text.length < 30) {
      return res.status(422).json({
        error:
          'Could not read enough text from this file. If it is a scanned/image PDF, please upload a text-based PDF, DOCX, or TXT.',
      });
    }

    // 3) Save the resume into the database under the logged-in user.
    const userId = req.userId;
    const resume = await prisma.resume.create({
      data: {
        userId,
        fileName: req.file.originalname,
        fileType,
        content: text,
      },
    });

    // 4) Respond with an id + a short preview (not the whole thing)
    res.status(201).json({
      resumeId: resume.id,
      fileName: resume.fileName,
      fileType: resume.fileType,
      charCount: text.length,
      textPreview: text.slice(0, 300) + (text.length > 300 ? '…' : ''),
    });
  } catch (err) {
    console.error('Upload error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/resume/ats — analyze a saved resume's ATS-friendliness.
// Body: { "resumeId": "<uuid>" }
router.post('/ats', async (req, res) => {
  try {
    const { resumeId } = req.body;
    if (!resumeId) {
      return res.status(400).json({ error: 'resumeId is required in the request body.' });
    }

    // 1) Load the resume text from the database — and confirm it's THIS user's.
    //    We return 404 (not 403) for someone else's resume so we don't reveal
    //    that an id belongs to another account.
    const resume = await prisma.resume.findUnique({ where: { id: resumeId } });
    if (!resume || resume.userId !== req.userId) {
      return res.status(404).json({ error: 'Resume not found. Upload one first.' });
    }

    // 2) Ask the AI to analyze it (this is the slow part — a few seconds)
    const report = await analyzeAts(resume.content);

    // 3) Save the report so we keep a history of scores for this resume
    const saved = await prisma.atsReport.create({
      data: {
        resumeId: resume.id,
        score: report.score,
        breakdown: report.breakdown, // Json column
        tips: report.tips,           // Json column
      },
    });

    // 4) Return the full report to the caller
    res.status(201).json({
      atsReportId: saved.id,
      resumeId: resume.id,
      fileName: resume.fileName,
      score: report.score,
      breakdown: report.breakdown,
      tips: report.tips,
      summary: report.summary,
    });
  } catch (err) {
    sendAiError(res, err, 'ATS error:');
  }
});

// GET /api/resume/:id — fetch a stored resume (handy for testing)
router.get('/:id', async (req, res) => {
  try {
    const resume = await prisma.resume.findUnique({ where: { id: req.params.id } });
    if (!resume || resume.userId !== req.userId) {
      return res.status(404).json({ error: 'Resume not found' });
    }
    res.json(resume);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
