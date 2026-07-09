// src/services/scorecard.service.js
// ---------------------------------------------------------------------------
// Feature 4: Interview Scorecard.
//
// After the mock interview ends, we grade the WHOLE thing. We give Gemini:
//   - the candidate's resume (so it can judge answers "against the whole resume")
//   - the full transcript (every question + the candidate's answer)
// and ask for a structured report card:
//   - overallScore : 0-100
//   - strengths / weaknesses / improvements : arrays of short points
//   - resources   : learning links [{title, url}]
//   - motivation  : an encouraging closing message
//
// Same reliable pattern as ATS/JobMatch: strict JSON prompt + defensive
// normalization so our code always gets a predictable shape.
// ---------------------------------------------------------------------------

const { askJSON } = require('./ai.service');

/**
 * Grade a completed interview.
 * @param {string} resumeText
 * @param {Array<{order:number, category:string, question:string, answer:string}>} transcript
 * @returns {Promise<{overallScore:number, strengths:string[], weaknesses:string[],
 *                    improvements:string[], resources:{title:string,url:string}[],
 *                    motivation:string}>}
 */
async function generateScorecard(resumeText, transcript) {
  // Turn the Q&A rows into a readable transcript for the prompt.
  const conversation = transcript
    .map(
      (t) =>
        `Q${t.order} (${t.category}): ${t.question}\nAnswer: ${
          t.answer && t.answer.trim() ? t.answer : '(no answer given)'
        }`
    )
    .join('\n\n');

  const prompt = `
You are a senior interviewer writing an honest, constructive SCORECARD for a
candidate right after a mock interview. Judge the candidate's answers in the
context of their whole resume (what they claim to know vs how they actually
answered).

Give:
- "overallScore": integer 0-100. Base it on correctness, depth, clarity, and
  how well the answers backed up the resume. Be fair but honest — an empty or
  weak interview should score low.
- "strengths": 2-5 short points on what the candidate did well.
- "weaknesses": 2-5 short points on where they were weak, vague, or wrong.
- "improvements": 3-6 concrete, actionable things to work on next.
- "resources": 3-5 learning resources as objects { "title": "...", "url": "..." }.
  Use real, well-known resources (official docs, MDN, freeCodeCamp, etc.).
- "motivation": 2-3 warm, encouraging sentences to keep the candidate going.

Return ONLY valid JSON in EXACTLY this shape:
{
  "overallScore": <integer 0-100>,
  "strengths": ["..."],
  "weaknesses": ["..."],
  "improvements": ["..."],
  "resources": [{ "title": "...", "url": "..." }],
  "motivation": "<2-3 sentences>"
}

CANDIDATE RESUME:
"""
${resumeText}
"""

INTERVIEW TRANSCRIPT:
"""
${conversation}
"""
`.trim();

  const result = await askJSON(prompt);

  // --- Defensive normalization: never trust raw LLM output. ---
  const clamp = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
  const arr = (v) => (Array.isArray(v) ? v : []);

  // Keep only well-formed resource objects.
  const resources = arr(result.resources)
    .filter((r) => r && typeof r.title === 'string')
    .map((r) => ({
      title: r.title.trim(),
      url: typeof r.url === 'string' ? r.url.trim() : '',
    }))
    .slice(0, 8);

  return {
    overallScore: clamp(result.overallScore),
    strengths: arr(result.strengths).filter((s) => typeof s === 'string').slice(0, 8),
    weaknesses: arr(result.weaknesses).filter((s) => typeof s === 'string').slice(0, 8),
    improvements: arr(result.improvements).filter((s) => typeof s === 'string').slice(0, 8),
    resources,
    motivation: typeof result.motivation === 'string' ? result.motivation.trim() : '',
  };
}

module.exports = { generateScorecard };
