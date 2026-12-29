# HackTrack

<div align="center">
  <p><strong>An Intelligent Developer Opportunity Discovery Ecosystem</strong></p>

  <p>
    <a href="#features">Features</a> •
    <a href="#architecture">Architecture</a> •
    <a href="#progressive-disclosure-map">UX Hierarchy</a> •
    <a href="#installation">Installation</a> •
    <a href="#usage">Usage</a> •
    <a href="#configuration">Configuration</a>
  </p>
</div>

---

## 🚀 Overview

**HackTrack** is an elite, production-grade opportunity matching engine and career platform designed for developers. It eliminates scattered developer tools by providing a unified ecosystem for career tracking, project collaboration, real-time opportunity discovery, and skill trajectory mapping.

Built on a highly sophisticated, cyber-dark design system, HackTrack enforces visual restraint and breathing room. It behaves like an elegant, premium, developer-first opportunity discovery platform—comparable in UX design to Linear, GitHub, and Vercel.

---

## ✨ Features

*   📱 **Workflow-First Portal**: Clean primary sidebar housing only 6 core paths (*Dashboard, Discover, Recommendations, Saved, Community, Profile*) to prevent cockpit clutter.
*   📡 **Live Opportunity Stream**: Embedded scrolling scraper ticker inside the Discover page, showcasing live regional developer activity.
*   💼 **Advanced Career Pathfinder**: Seamlessly integrated inside the Developer Profile, contextually exposing the **AI Career Coach**, Pathfinder roadmaps, and internship matches.
*   🤝 **Sprint Productivity Workspace**: Contextual planning boards that appear *only* when a user saves or registers for a specific milestone event.
*   🧩 **Chrome Scraper Extension**: Housed cleanly inside the Settings integrations modal, displaying sync credentials and Manifest V3 downloads.
*   📚 **Pune College Chapters & Guilds**: Unified local guild community cards directly inside the natural social Feed.
*   🎯 **Explainable Recommendations**: Rules-based upcoming event matches built from real profile skills, city, and saved-event history, with truthful reasons and a clear discovery fallback.
*   🔒 **Enterprise Security Upgrades**: Protected via asynchronous JWT credentials, restricted CORS origins, and strict type constraints.

---

## 🏗️ Architecture & Decoupling

HackTrack uses a decoupled, modular monorepo structure designed for horizontal scalability:

```text
HackTrack Monorepo
├── frontend/                     # Next.js 16 UI Application (React 19, TypeScript)
│   ├── src/app/                  # App Router Core Pages & BFF proxy
│   └── src/components/           # Modular Components & Portal Frames
├── backend/                      # FastAPI Python 3.12 Services Layer
│   ├── app/core/                 # Settings configs, RBAC & CORS
│   └── app/api/                  # Endpoint route handlers
├── .github/workflows/            # GitHub Actions CI, CodeQL & Dependency Review
├── docs/stabilization/           # Release freeze, audit, governance & runbooks
├── requirements/                 # Pinned Python base, dev & prod requirements
├── scrapers/                     # Python event scrapers & parsers
├── recommender/                  # ML models & telemetry datasets
└── infrastructure/               # Docker and deployment configs
```

---

## 🧩 Progressive Disclosure Map

To prevent visual overload and "feature soup," advanced platform capabilities are strictly hidden behind contextual workflows:

| Future Module | Correct UI Placement | Intended Meaning |
| :--- | :--- | :--- |
| **AI Career Coach** | `Profile Page` → AI Suite | Optional conversational career planner. |
| **Productivity Workspace** | `Dashboard Page` → Contextual saved card button | Milestone sprint tracking, visible only upon registration. |
| **Browser Extension** | `Settings Gear` → Integrations tab | Companion web scraper utility and sync keys. |
| **AI Command Center** | Direct `/command-center` route | Power-user API telemetry and market forecasting metrics. |
| **Guild Networks** | `Community Feed` → College Chapters panel | Local community Chapters with active counters. |
| **Live Stream** | `Discover Page` → Left sidebar scrolling ticker | Real-time browser scraper telemetry feed. |
| **Mobile Emulator** | **COMPLETELY HIDDEN** (Direct developer path `/mobile`) | Dev testing environment for Simulated layouts. |

---

## ⚙️ Installation

### 1. Setup Frontend
Ensure Node.js (v22+) is installed:
```bash
cd frontend
npm ci
npm run dev
```
*The portal will be active at `http://localhost:3000`.*

### 2. Setup Backend (Development)
Ensure Python 3.12+ is installed:
```bash
cd backend
python -m venv venv
# On Linux: source venv/bin/activate
# On Windows:
venv\Scripts\activate
pip install -r ../requirements/dev.txt
uvicorn app.main:app --reload
```
*The API gateway will be active at `http://localhost:8000`.*

---

## 🔐 Configuration

### Frontend Config (`frontend/.env.local`)
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000/ws
NEXT_PUBLIC_USE_REAL_WS=false
NEXT_PUBLIC_USE_REAL_AI=false
```

### Backend Config

Copy `.env.example` to `.env` and use local-only values. Do not commit `.env` or real API keys. Authentication uses `SECRET_KEY` (not `JWT_SECRET_KEY`), PostgreSQL, Redis, and the explicit auth-state settings. See [`docs/development/auth-local-setup.md`](docs/development/auth-local-setup.md) for local Redis mode, the guarded development memory mode, readiness checks, test services and administrator bootstrap.

---

## 🚀 Performance & Security

*   **Next.js Build**: Verified production build generates all app and API routes cleanly (`tsc --noEmit` 0 errors, `npm run lint` 0 errors / 88 warnings, 23/23 frontend unit tests, 39/39 Playwright E2E tests in CI).
*   **Backend & CI**: 369/369 pytest tests passing against PostgreSQL 19 + Redis 8, linear Alembic migrations (`001` → `011_event_submissions`), CodeQL and Dependency Review passing on `master`.
*   **Authentication & Security**: Legacy HttpOnly session cookies with Redis-backed revocation/rate limiting, double-submit CSRF + Origin validation, and deny-by-default PostgreSQL RBAC. WorkOS AuthKit integration (`legacy`, `parallel`, `workos` modes) is merged via PR #33 (`docs/authkit-end-to-end.md`); live hosted WorkOS Staging verification remains pending owner configuration.
*   **License Status**: The `LICENSE` file is currently empty (`NOASSERTION`). Maintainer decision on license choice (MIT, Apache-2.0, or GPL-3.0) is pending.

---

## 📜 License

No software license has been selected yet (`LICENSE` is currently empty / `NOASSERTION`). Maintainer approval is required before adopting a license (such as MIT, Apache-2.0, or GPL-3.0). Third-party reuse rights are not granted until a license is chosen and committed.

*Built with ❤️ by the **HackTrack Core Engineering Team**.*
