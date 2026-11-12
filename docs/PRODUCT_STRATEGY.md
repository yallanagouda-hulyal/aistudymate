# AI StudyMate – Product Architecture & Strategic Roadmap

> **Tagline:** Learn Smarter. Practice Better. Achieve More.  
> **Platform Category:** AI-Powered Student Learning and Competitive Examination Preparation SaaS.  
> **Target Audience:** Indian competitive examination aspirants (SSC, Railway, Police, State Public Service, Defence).  
> **Languages Supported:** English and Kannada (ಕನ್ನಡ).

---

## 1. Executive Product Vision

AI StudyMate is **NOT** merely a quiz generator. It is an end-to-end, integrated **Student Learning and Preparation Workspace** designed to help candidates:
1. **Understand** complex concepts from textbooks and study notes.
2. **Organize** personal and platform revision materials.
3. **Practise** through structured exam-aligned questions.
4. **Revise** with spaced repetition flashcards, summaries, and mind maps.
5. **Measure** performance with weak-subject diagnostics.

---

## 2. Shared AI Architecture (Single-Source Extraction Pipeline)

```
                       [ Uploaded PDF / Library Material ]
                                       │
                                       ▼
                     [ DocumentProcessingService ]
               - Max 5 MB, Max 25 pages, text-selectable check
               - SHA-256 Checksum deduplication
               - Zero redundant parsing
                                       │
                                       ▼
                   [ Document & DocumentPages in MongoDB ]
                                       │
              ┌────────────────────────┼────────────────────────┐
              ▼                        ▼                        ▼
       [ AI Notes ]             [ AI Summarizer ]        [ AI Quiz & Practice ]
   - Formulas & Definitions   - Chapter & Quick Rev    - 4-Option Exam MCQs
   - Markdown Structured      - Key Takeaways          - Server-side Grading
              │                        │                        │
              ├────────────────────────┼────────────────────────┤
              ▼                        ▼                        ▼
     [ AI Mind Maps ]          [ AI Flashcards ]        [ AI Study Tutor ]
   - Nodes & Relationships    - Spaced Repetition      - Grounded Q&A
```

### Key Architectural Tenets:
- **Parse Once, Use Everywhere**: An uploaded document is converted to verified `DocumentPage` records once. Notes, summaries, quizzes, flashcards, and tutor answers all consume the cached pages without re-extracting the raw PDF.
- **Asynchronous MongoDB Job Queue (`GenerationJob`)**: No long-running HTTP connections. Jobs enter `pending` state, process asynchronously, and frontend polls status (`pending` &rarr; `processing` &rarr; `completed` | `failed`).
- **Grounded & Fact-Checked Output**: All generation prompts enforce strict JSON schemas validated via Zod. Prompts mandate source page number citations to prevent hallucinations.
- **Bilingual Core**: Prompts, terminology, and explanations natively support English and Kannada with regional exam accuracy.

---

## 3. Product Modules Breakdown

| # | Module | MVP Status | Purpose & Capabilities |
|---|---|---|---|
| **1** | **AI Notes Maker** | **MVP** | Short, detailed, and chapter-wise notes; extracted definitions and mathematical formulas with page references. |
| **2** | **AI Summarizer** | **MVP** | Rapid chapter summaries, topic summaries, and key takeaways for quick revision before exams. |
| **3** | **AI Mind Maps** | *v1.1* | Visual concept hierarchy, node-edge relationships, and interactive chapter topic graphs. |
| **4** | **AI Flashcards** | *v1.1* | Spaced repetition flashcards with SM-2 ease factors and review scheduling. |
| **5** | **AI Quiz & Practice** | **MVP** | 4-option MCQs (5, 10, 20 counts), difficulty tiers, timer, mark-for-review, and server-side scoring. |
| **6** | **Full Mock Tests** | *v1.2* | Timed exam simulations with section cutoffs and negative marking settings (e.g. 0.25/0.50). |
| **7** | **AI Study Tutor** | *v2.0* | Interactive chat tutor answering student doubts strictly grounded in their uploaded PDF notes. |
| **8** | **Smart Study Planner** | *v1.1* | Daily/weekly targets, exam countdowns, and scheduled revision slots. |
| **9** | **Performance Analytics**| *v1.2* | Weak-subject diagnostics, accuracy trends, and personalized study recommendations. |
| **10**| **Previous-Year Question Bank** | *v1.2* | Verified historical papers categorized by exam year, shift, and subject (legally usable content only). |
| **11**| **Current Affairs** | *v2.0* | Dated national and state news summaries with daily practice MCQs and reliable source citations. |
| **12**| **Personal Study Library**| **MVP** | Student vault organizing uploaded PDFs, generated notes, saved quizzes, and bookmarks. |

---

## 4. Phased Development Roadmap

```
Phase 1: Foundation (COMPLETED)
└── Modular Monolith setup, Vite + React + TS, Express + TS, MongoDB connection, /api/health.

Phase 2: Homepage & Design System (COMPLETED)
└── Responsive purple-themed landing page, English/Kannada switcher, exam cards, demo modal, FAQ.

Phase 3: Product Strategy Upgrade (CURRENT)
├── Comprehensive 12-module product architecture.
├── Single-source DocumentProcessingService & AIEngineService.
├── Asynchronous MongoDB GenerationJob queue.
├── Unified database schema: Users, Documents, Jobs, Notes, Summaries, Quizzes, Flashcards, Governance.
└── Workspace navigation structure & bilingual tokens.

Next Immediate Phase: Authentication & Student Profile Module
├── Backend JWT + HttpOnly secure cookie authentication (register, login, refresh, logout, me).
├── Password hashing with bcrypt.
├── Student onboarding & profile setup (target exam selection, daily goals, language preference).
└── Frontend authentication screens & protected route guards.
```

---

## 5. Security, Governance & Beta Safeguards

1. **Private Document Isolation**: Every student document and extracted page is protected with ownership checks (`userId == req.user.id`).
2. **Quota & Rate Limits**: Free Beta accounts receive structured generation credits logged via `CreditTransaction` records to prevent API abuse.
3. **AI Transparency**: Practice questions generated by AI are explicitly labeled as `isAiGenerated: true` and distinguished from verified Previous Year Questions (`isPreviousYearQuestion: true`).
4. **User Feedback & Report Flagging**: The `ContentReport` model allows students to flag hallucinated content, translation anomalies, or incorrect answer keys for human review.
