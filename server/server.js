// server.js — the entry point of our backend.
// This file starts an Express web server that will (later) handle:
//   - resume uploads
//   - talking to Gemini AI
//   - ATS / job-match / interview / scorecard features
//
// For STEP 1, we just get a basic server running with a "health check" route.

// 1) Load environment variables from the .env file into process.env
//    (e.g. process.env.PORT, process.env.GEMINI_API_KEY later on)
require('dotenv').config();

// 2) Import the packages we installed
const express = require('express'); // the web framework
const cors = require('cors');       // lets our React frontend (different port) call this API
const prisma = require('./src/db'); // our shared Prisma database client

// Feature routes (each file groups related endpoints)
const authRoutes = require('./src/routes/auth.routes');
const resumeRoutes = require('./src/routes/resume.routes');
const jobmatchRoutes = require('./src/routes/jobmatch.routes');
const interviewRoutes = require('./src/routes/interview.routes');
const scorecardRoutes = require('./src/routes/scorecard.routes');
const { askText } = require('./src/services/ai.service');

// 3) Create the Express application
const app = express();

// 4) Global middleware — code that runs on EVERY request, before our routes
// CORS: in production the React site is served from a DIFFERENT domain (e.g.
// Vercel) than this API (e.g. Render). We allow the frontend's origin from the
// CLIENT_URL env var, plus localhost for local dev. If CLIENT_URL is not set,
// we fall back to allowing all origins (fine for a personal/demo project).
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:4173', // vite preview
];
if (process.env.CLIENT_URL) {
  // Support a comma-separated list, e.g. "https://a.vercel.app,https://b.vercel.app"
  process.env.CLIENT_URL.split(',').forEach((o) => allowedOrigins.push(o.trim()));
}
app.use(
  cors({
    origin(origin, cb) {
      // Allow non-browser tools (no origin) and any explicitly allowed origin.
      if (!origin || allowedOrigins.includes(origin) || !process.env.CLIENT_URL) {
        return cb(null, true);
      }
      return cb(new Error(`CORS: origin ${origin} not allowed`));
    },
  })
);
app.use(express.json());      // automatically parse JSON request bodies into req.body

// 5) A simple "health check" route.
//    Open http://localhost:5000/api/health in the browser to confirm the server is alive.
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Interview Platform API is running 🚀',
    time: new Date().toISOString(),
  });
});

// 6) A friendly root route so visiting http://localhost:5000/ isn't a 404.
app.get('/', (req, res) => {
  res.send('Interview Cracking Platform API. Try /api/health');
});

// 6b) Database health check — confirms we can actually reach Supabase Postgres.
//     `SELECT 1` is the classic "is the DB alive?" query.
app.get('/api/db-health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ database: 'connected ✅' });
  } catch (err) {
    res.status(500).json({
      database: 'not connected ❌',
      hint: 'Check DATABASE_URL / DIRECT_URL in your .env',
      error: err.message,
    });
  }
});

// 6c) Feature routes — everything under /api/resume is handled in resume.routes.js
app.use('/api/auth', authRoutes);
app.use('/api/resume', resumeRoutes);
app.use('/api/jobmatch', jobmatchRoutes);
app.use('/api/interview', interviewRoutes);
app.use('/api/scorecard', scorecardRoutes);

// 6d) AI health check — confirms Gemini responds. Visit /api/ai-health.
app.get('/api/ai-health', async (req, res) => {
  try {
    const reply = await askText('Reply with exactly: AI is ready');
    res.json({ ai: 'connected ✅', reply: reply.trim() });
  } catch (err) {
    res.status(500).json({ ai: 'not connected ❌', error: err.message });
  }
});

// 7) Start listening for requests.
//    PORT comes from .env if set, otherwise defaults to 5000.
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
  console.log(`   Health check: http://localhost:${PORT}/api/health`);
});
