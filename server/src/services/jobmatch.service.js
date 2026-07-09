// src/services/jobmatch.service.js
// ---------------------------------------------------------------------------
// Feature 2: Job Match Score.
//
// Given a resume's text AND a job description, we ask Gemini to compare them
// and return how well the candidate matches the role:
//   - matchScore    : overall 0-100
//   - matchedSkills : skills/requirements the resume DOES satisfy
//   - missingSkills : skills/requirements the JD wants but the resume LACKS
//   - verdict        : short label (e.g. "Strong match")
//   - suggestions    : how to close the gaps
//
// KEY DIFFERENCE vs ATS: here the prompt has TWO inputs to compare, not one.
// ---------------------------------------------------------------------------

const { askJSON } = require('./ai.service');

/**
 * Compare a resume against a job description.
 * @param {string} resumeText
 * @param {string} jobDescription
 * @returns {Promise<{matchScore:number, matchedSkills:string[], missingSkills:string[], verdict:string, suggestions:string[], summary:string}>}
 */
async function analyzeJobMatch(resumeText, jobDescription) {
  const prompt = `
You are an expert technical recruiter and hiring manager.
Compare the CANDIDATE RESUME against the JOB DESCRIPTION and judge how well
the candidate fits this specific role.

Do the following:
- Identify the key skills/requirements from the JOB DESCRIPTION.
- "matchedSkills": requirements the resume clearly satisfies (with evidence in the resume).
- "missingSkills": requirements the job wants but the resume lacks or does not show.
- "matchScore": an integer 0-100 representing overall fit (weight must-have skills higher).
- "verdict": a short 2-4 word label, one of: "Strong match", "Good match", "Partial match", "Weak match".
- "suggestions": 3-6 concrete actions the candidate can take to become a stronger fit.
- "summary": one sentence explaining the score.

Return ONLY valid JSON in EXACTLY this shape:
{
  "matchScore": <integer 0-100>,
  "verdict": "<label>",
  "matchedSkills": ["<skill>", "..."],
  "missingSkills": ["<skill>", "..."],
  "suggestions": ["<action>", "..."],
  "summary": "<one sentence>"
}

JOB DESCRIPTION:
"""
${jobDescription}
"""

CANDIDATE RESUME:
"""
${resumeText}
"""
`.trim();

  const result = await askJSON(prompt);

  // Defensive normalization so the response shape is always predictable.
  const clamp = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
  const arr = (v) => (Array.isArray(v) ? v.map(String) : []);

  return {
    matchScore: clamp(result.matchScore),
    verdict: typeof result.verdict === 'string' ? result.verdict : 'Unknown',
    matchedSkills: arr(result.matchedSkills),
    missingSkills: arr(result.missingSkills),
    suggestions: arr(result.suggestions),
    summary: typeof result.summary === 'string' ? result.summary : '',
  };
}

module.exports = { analyzeJobMatch };
