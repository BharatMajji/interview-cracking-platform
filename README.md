# 🎯 InterviewAce — Crack Your Next Interview with AI

An AI-powered interview preparation platform that helps candidates get job-ready.
Upload your resume and get an **ATS score**, check how well you **match a job
description**, and practice with a **conversational AI mock interviewer** that asks
questions based on *your* resume — then receive a detailed **scorecard**.

🔗 **Live app:** https://interview-cracking-platform.vercel.app
🖥️ **API:** https://interview-cracking-platform.onrender.com

> ⏳ The backend runs on a free tier that sleeps after inactivity, so the **first
> request may take ~30–50s to wake up**. Refresh once and it's fast.

---

## ✨ Features

| # | Feature | What it does |
|---|---------|--------------|
| 1 | **AI Mock Interview** | A conversational interviewer ("Alex") reads your resume and asks intro, technical, behavioral, and project questions — with natural follow-ups. |
| 2 | **ATS Score** | Scores your resume out of 100 for Applicant Tracking System friendliness, with a breakdown and improvement tips. |
| 3 | **Job Match** | Paste a job description and get a 0–100 match score, matched vs. missing skills, a verdict, and suggestions. |
| 4 | **Scorecard** | After a mock interview, get an overall score, strengths, weaknesses, improvement areas, learning resources, and a motivational note. |
| — | **Authentication** | Secure sign-up / login with JWT and bcrypt-hashed passwords. |

---

## 🛠️ Tech Stack

**Frontend**
- React (Vite, JavaScript)
- React Router
- Plain CSS (no framework)

**Backend**
- Node.js + Express (REST API)
- Prisma ORM
- JWT authentication + bcrypt
- `multer` for file uploads; `pdf-parse` / `mammoth` for PDF & DOCX text extraction

**Database**
- PostgreSQL (hosted on Supabase)

**AI**
- Switchable provider layer (**adapter pattern**) supporting **Groq** and **Google Gemini**
- Change providers with a single environment variable — no code changes

**Deployment**
- Frontend → **Vercel**
- Backend → **Render**
- Database → **Supabase**

---

## 🔀 Switchable AI Provider (design highlight)

The app talks to AI through one neutral interface, so the underlying provider can
be swapped with a single env var:

```
AI_PROVIDER=groq     # or: gemini
```

```
server/src/services/
├── ai.service.js       # router — reads AI_PROVIDER and delegates
├── groq.service.js     # Groq adapter   (isConfigured/askText/askJSON/createChatSession)
└── gemini.service.js   # Gemini adapter (same interface)
```

Both adapters expose the **identical interface**, so every feature
(`ats`, `jobmatch`, `scorecard`, `interview`) works unchanged regardless of which
AI is active. Clients are built lazily, so the app boots fine even when the
unused provider's key is absent.

---

## 🗄️ Data Model

The **Resume** is the center of the schema — every AI feature links back to it.

```
User ──1:N──> Resume ──1:N──> AtsReport
                     ├──1:N──> JobMatch
                     └──1:N──> Interview ──1:N──> Question
                                         └──1:1──> Scorecard
```

- 1-to-many, 1-to-1 (enforced with a `@unique` FK), and an enum (`InterviewStatus`)
- `onDelete: Cascade` keeps data consistent
- Indexes on foreign keys for fast lookups

Full schema: [`server/prisma/schema.prisma`](server/prisma/schema.prisma)

---

## 🌐 API Overview

Base URL: `/api`

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/auth/register` | Create an account, returns a JWT |
| `POST` | `/auth/login` | Log in, returns a JWT |
| `GET`  | `/auth/me` | Current user (auth required) |
| `POST` | `/resume/upload` | Upload a resume (PDF/DOCX/TXT), extract text |
| `POST` | `/resume/ats` | Generate an ATS score for a saved resume |
| `GET`  | `/resume/:id` | Fetch a saved resume |
| `POST` | `/jobmatch` | Match a resume against a job description |
| `POST` | `/interview/start` | Begin a mock interview, get the first question |
| `POST` | `/interview/reply` | Send an answer, get the next question |
| `POST` | `/interview/end` | End the interview |
| `POST` | `/scorecard/generate` | Generate the final scorecard |
| `GET`  | `/scorecard/:interviewId` | Fetch a scorecard |

All routes except register/login require an `Authorization: Bearer <token>` header.

---

## 🚀 Running Locally

### Prerequisites
- Node.js 18+
- A PostgreSQL database (a free [Supabase](https://supabase.com) project works great)
- An API key for **Groq** ([console.groq.com](https://console.groq.com)) and/or **Gemini** ([aistudio.google.com](https://aistudio.google.com/apikey))

### 1. Clone
```bash
git clone https://github.com/BharatMajji/interview-cracking-platform.git
cd interview-cracking-platform
```

### 2. Backend
```bash
cd server
npm install
cp .env.example .env      # then fill in the values (see below)
npx prisma db push        # create the tables in your database
npm run dev               # starts on http://localhost:5000
```

`server/.env`:
```
PORT=5000
CLIENT_URL=                        # leave blank for local dev

AI_PROVIDER=groq                   # groq | gemini
GROQ_API_KEY=your_groq_key
GROQ_MODEL=openai/gpt-oss-120b
GEMINI_API_KEY=your_gemini_key     # optional fallback
# GEMINI_MODEL=gemini-2.5-flash

DATABASE_URL=your_supabase_pooled_url     # port 6543
DIRECT_URL=your_supabase_direct_url       # port 5432

JWT_SECRET=some_long_random_string
JWT_EXPIRES_IN=7d
```

### 3. Frontend
```bash
cd client
npm install
npm run dev               # starts on http://localhost:5173
```

For local dev the frontend proxies `/api` to `localhost:5000`, so no
`VITE_API_URL` is needed. For production, set `VITE_API_URL` to the deployed
backend URL.

---

## 📦 Deployment

| Layer | Host | Notes |
|-------|------|-------|
| Frontend | Vercel | Root dir `client`, framework Vite, set `VITE_API_URL` to the backend URL |
| Backend | Render | Root dir `server`, build `npm install && npx prisma generate`, start `node server.js` |
| Database | Supabase | Free Postgres; provides pooled + direct connection strings |

The backend's CORS allowlist is driven by `CLIENT_URL`, so only the deployed
frontend origin is trusted in production.

---

## 📄 License

MIT — free to use and learn from.

---

Built as a personal learning project by [**Bharat Majji**](https://github.com/BharatMajji).
