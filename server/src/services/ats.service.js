// src/services/ats.service.js
// ---------------------------------------------------------------------------
// Feature 1: ATS (Applicant Tracking System) Score.
//
// Given a resume's text, we ask Gemini to evaluate how well it would perform
// in automated resume-screening software, and return a structured report:
//   - score      : overall 0-100
//   - breakdown  : sub-scores per category
//   - tips        : concrete, actionable improvements
//
// The heavy lifting is the PROMPT: we clearly describe the task AND the exact
// JSON shape we want back. Good prompts = reliable output.
// ---------------------------------------------------------------------------

const { askJSON } = require('./ai.service');

/**
 * Analyze a resume's ATS-friendliness.
 * @param {string} resumeText - the plain text of the resume
 * @returns {Promise<{score:number, breakdown:object, tips:string[], summary:string}>}
 */
async function analyzeAts(resumeText) {
  const prompt = `
You are an expert ATS (Applicant Tracking System) and professional resume reviewer.
Analyze the RESUME below for how well it would pass automated ATS screening.

Evaluate these five categories, each scored 0-100:
- formatting: clean, parseable layout; no tables/columns/images that break ATS parsing.
- keywords: presence of relevant industry/role keywords and hard skills.
- sections: has standard sections (Contact, Summary, Skills, Experience, Education).
- readability: clear, concise, action-oriented bullet points with measurable impact.
- contactInfo: complete and clearly presented contact details.

Then compute an overall "score" (0-100) as a sensible weighted average.
Provide 4-7 specific, actionable "tips" to improve the ATS score.
Write a one-sentence "summary" of the resume's ATS readiness.

Return ONLY valid JSON in EXACTLY this shape:
{
  "score": <integer 0-100>,
  "breakdown": {
    "formatting": <integer 0-100>,
    "keywords": <integer 0-100>,
    "sections": <integer 0-100>,
    "readability": <integer 0-100>,
    "contactInfo": <integer 0-100>
  },
  "tips": ["<tip 1>", "<tip 2>", "..."],
  "summary": "<one sentence>"
}

RESUME:
"""
${resumeText}
"""
`.trim();

  const result = await askJSON(prompt);

  // --- Defensive normalization: make sure the shape is what we promised,
  //     even if the model returns something slightly off. ---
  const clamp = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));

  return {
    score: clamp(result.score),
    breakdown: {
      formatting: clamp(result.breakdown?.formatting),
      keywords: clamp(result.breakdown?.keywords),
      sections: clamp(result.breakdown?.sections),
      readability: clamp(result.breakdown?.readability),
      contactInfo: clamp(result.breakdown?.contactInfo),
    },
    tips: Array.isArray(result.tips) ? result.tips.slice(0, 10) : [],
    summary: typeof result.summary === 'string' ? result.summary : '',
  };
}

module.exports = { analyzeAts };
