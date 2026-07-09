// src/services/parser.service.js
// ---------------------------------------------------------------------------
// Turns an uploaded resume FILE into plain TEXT, so the AI can read it.
// Supports 3 file types: PDF, DOCX, and TXT.
//
// We receive the file as a "buffer" (the raw bytes in memory) — because in
// server.js we configure multer to keep uploads in memory, not on disk.
// ---------------------------------------------------------------------------

const pdfParse = require('pdf-parse'); // extracts text from PDF bytes
const mammoth = require('mammoth');    // extracts text from DOCX bytes

/**
 * Extract plain text from a resume file buffer.
 * @param {Buffer} buffer   - raw file bytes (from multer memoryStorage)
 * @param {string} mimetype - the file's MIME type (e.g. "application/pdf")
 * @param {string} filename - original filename (used as a fallback hint)
 * @returns {Promise<{ text: string, fileType: string }>}
 */
async function extractText(buffer, mimetype, filename = '') {
  const lower = filename.toLowerCase();

  // --- PDF ---
  if (mimetype === 'application/pdf' || lower.endsWith('.pdf')) {
    const data = await pdfParse(buffer);
    return { text: cleanup(data.text), fileType: 'pdf' };
  }

  // --- DOCX ---
  if (
    mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lower.endsWith('.docx')
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return { text: cleanup(result.value), fileType: 'docx' };
  }

  // --- TXT (or plain text) ---
  if (mimetype === 'text/plain' || lower.endsWith('.txt')) {
    return { text: cleanup(buffer.toString('utf-8')), fileType: 'txt' };
  }

  // --- Unsupported type ---
  throw new Error(
    'Unsupported file type. Please upload a PDF, DOCX, or TXT resume.'
  );
}

/**
 * Tidy up extracted text: collapse excessive blank lines and trim whitespace.
 * Keeps the content readable for the AI without changing meaning.
 */
function cleanup(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')          // normalize Windows line endings
    .replace(/\n{3,}/g, '\n\n')      // collapse 3+ blank lines into 1 blank line
    .replace(/[ \t]{2,}/g, ' ')      // collapse runs of spaces/tabs
    .trim();
}

module.exports = { extractText };
