<div align="center">

<img src="docs/readme/banner.svg" alt="SecondLife — Good things deserve another story" width="100%" />

# SecondLife · The Good Collective

**A free, community-powered platform for giving useful things another home, another purpose and another story.**

[![Live website](https://img.shields.io/badge/Explore-SecondLife-536B49?style=for-the-badge&logo=vercel&logoColor=white)](https://secondlife-web-iota.vercel.app/)
[![API](https://img.shields.io/badge/FastAPI-API_docs-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://second-life-gilt-eight.vercel.app/docs)

[Overview](#-the-idea) · [Features](#-what-you-can-do) · [Architecture](#-architecture) · [Setup](#-run-locally) · [API](#-api-reference) · [Roadmap](#-project-status)

</div>

## 🌱 The idea

Somewhere, someone needs what you no longer use. A forgotten textbook, a spare chair, a working device or a bag of clothes can make a difference in another person's everyday life.

SecondLife connects people who have useful items to give with people who need them — without buying, selling or payment. The goal is to make reuse feel human, accessible and practical, while reducing avoidable waste.

> **Not everything old is worthless. Sometimes, it is simply waiting for its next chapter.**

## 🎨 An experience with personality

<img src="docs/readme/living-community.webp" alt="SecondLife Living Community development screenshot showing editorial typography and Lilo the cardboard-box mascot" width="100%" />

*Actual local development screenshot of the Living Community hero; the current navigation may differ.*

SecondLife combines editorial typography, a warm paper palette, an interactive cardboard-box mascot named **Lilo**, 3D object experiences and a custom leaf cursor. The interface is designed around a community noticeboard rather than a conventional marketplace dashboard.

| Design language | Color | Intent |
| --- | --- | --- |
| Paper | `#F5F3EB` | Warmth and calm |
| Forest ink | `#232822` | Readability |
| Sage | `#C8D5B9` | Growth and reuse |
| Apricot | `#E8AF78` | Human warmth |
| Lavender | `#DDD6F4` | Creative accents |

## ✨ What you can do

| Feature | Experience |
| --- | --- |
| 🎁 Give & request | Publish donations or requests with category, condition, locality and description. |
| 📸 Photo listings | Upload item photos, view galleries and manage your own listings. |
| 🧭 Around You | Discover items using locality-based search, without requiring GPS. |
| 🧩 Smart Matching | Find complementary donations and requests using title, category, description and locality signals. |
| 💬 Community inbox | Send connection requests, accept or decline them, and message accepted connections. |
| 🔔 Notifications | View connection and message updates. |
| 🌿 My Impact | Track completed exchanges after both participants confirm handover. |
| ❤️ Saved items | Keep interesting items in browser-based saved lists. |
| 🤝 Together | Organisation applications, administrator review, donation drives and contribution pledges. |
| 🛡️ Community Care | Reporting, blocking and administrative review tools. |
| 🔐 Steward Room | Administrator-only reports, member and listing restriction controls, and audit history. |

Features above have been implemented during development; hosted end-to-end verification is still in progress. Together approval is platform review, not independent certification of an organisation.

<img src="docs/readme/feature-journey.svg" alt="Illustrated four-step community experience: give and request, find a match, connect safely, see your impact" width="100%" />

*Concept illustration of the community workflow, not a screenshot.*

## 🔄 How an exchange works

```mermaid
flowchart LR
    A[Give or request an item] --> B[Discover a match]
    B --> C[Send connection request]
    C --> D{Accepted?}
    D -->|Yes| E[Arrange handover]
    D -->|No| F[Continue discovering]
    E --> G[Both confirm exchange]
    G --> H[Update impact history]
```

No payment gateway is required. Members arrange their own safe handover.

## 🧱 Architecture

<img src="docs/readme/architecture.svg" alt="Browser connects to React frontend on Vercel, FastAPI backend on Vercel, and Neon PostgreSQL" width="100%" />

<div align="center">

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-232822?style=for-the-badge&logo=threedotjs&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)

</div>

| Layer | Technologies |
| --- | --- |
| Interface | React, TypeScript, Vite, CSS, Lucide, Motion |
| Interactive graphics | Three.js, React Three Fiber, Drei |
| API | Python, FastAPI, Pydantic, Uvicorn |
| Persistence | SQLAlchemy, SQLite (local), Neon PostgreSQL (hosted configuration) |
| Authentication | JWT, Argon2 password hashing |
| Images | Pillow, multipart uploads, database-backed image records |
| Deployment | Two Vercel projects from one GitHub repository |

## 📁 Repository map

```text
SecondLife/
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI entry and core routes
│   │   ├── database.py              # Database configuration
│   │   ├── models.py                # ORM entities
│   │   ├── schemas.py               # Validation schemas
│   │   ├── security.py              # Authentication
│   │   ├── security_middleware.py   # Headers and rate limiting
│   │   ├── community_routes.py     # Connections and messaging
│   │   ├── image_routes.py         # Photo uploads and editing
│   │   ├── impact_routes.py        # Exchange confirmation
│   │   ├── matching_routes.py      # Matching logic
│   │   ├── notification_routes.py  # Notifications
│   │   ├── safety_routes.py        # Reports and blocking
│   │   ├── admin_routes.py         # Admin operations
│   │   ├── moderation_routes.py    # Enforcement actions
│   │   ├── enforcement.py          # Listing visibility filters
│   │   └── together_routes.py      # Organisations and drives
│   ├── index.py                    # Vercel entry point
│   └── requirements.txt
├── frontend/
│   ├── public/                     # Models and policy pages
│   ├── src/
│   │   ├── components/             # Interactive UI modules
│   │   ├── services/api.ts         # API client
│   │   ├── App.tsx
│   │   └── App.css
│   └── vercel.json
├── docs/readme/                    # README artwork and screenshot
├── start-secondlife.ps1
└── README.md
```

## 🚀 Run locally

**Prerequisites:** Git, Node.js compatible with the project's Vite version, npm and Python (3.11+ recommended). On Windows, use PowerShell and `npm.cmd`.

### 1. Clone

```powershell
git clone https://github.com/oishipaul45-engineer/SecondLife.git
cd SecondLife
```

Repository access is required if it is private.

### 2. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Create a fresh local secret (only if `.env` does not exist):

```powershell
if (-not (Test-Path .env)) {
    $secret = & .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))"
    "SECRET_KEY=$secret" | Set-Content .env -Encoding ascii
}
```

Start the API and keep the terminal open:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

### 3. Frontend

From a second terminal in the repository root:

```powershell
cd frontend
npm.cmd ci
$env:VITE_API_URL = "http://127.0.0.1:8001"
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

| Service | Local address |
| --- | --- |
| Website | http://127.0.0.1:5173/ |
| API | http://127.0.0.1:8001/ |
| Swagger UI | http://127.0.0.1:8001/docs |

### 4. Verify

```powershell
curl.exe http://127.0.0.1:8001/health
curl.exe http://127.0.0.1:8001/listings
npm.cmd run build
```

## ⚙️ Environment configuration

| Variable | Where | Purpose |
| --- | --- | --- |
| `SECRET_KEY` | Backend | Private signing secret; use a new random value per environment. |
| `DATABASE_URL` | Backend | PostgreSQL connection URL for hosted deployment; local fallback is SQLite. |
| `SECONDLIFE_ALLOWED_ORIGINS` | Backend | Comma-separated trusted frontend origins. |
| `VITE_API_URL` | Frontend | API base URL; public configuration, not a secret. |

Never commit `.env`, database files, credentials or signing keys. Set production secrets directly in Vercel.

## 🔌 API reference

Full interactive reference: [Swagger UI](https://second-life-gilt-eight.vercel.app/docs).

| Method | Route | Access |
| --- | --- | --- |
| GET | `/health` | Public |
| GET | `/listings` | Public |
| POST | `/auth/signup` | Public |
| POST | `/auth/login` | Public |
| GET | `/auth/me` | Authenticated |
| GET | `/listings/mine` | Authenticated |
| POST | `/listings/with-images` | Authenticated |
| POST | `/community/connections` | Authenticated |
| GET | `/matching/me` | Authenticated |
| GET | `/impact/me` | Authenticated |
| GET | `/together/campaigns` | Public |
| GET | `/moderation/members` | Administrator |

**Example: fetch community listings**

```typescript
const API = import.meta.env.VITE_API_URL;

async function getListings() {
  const response = await fetch(`${API}/listings`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}
```

**Example: authenticated request**

```powershell
# Set SECONDLIFE_TEST_TOKEN privately in your current shell first.
$headers = @{ Authorization = "Bearer $env:SECONDLIFE_TEST_TOKEN" }
Invoke-RestMethod "http://127.0.0.1:8001/auth/me" -Headers $headers
```

## 🛡️ Safety & privacy

SecondLife includes password hashing, JWT-protected routes, administrator permission checks, image validation, reporting and blocking, security headers, rate limiting and reversible moderation records. These are safeguards, not a guarantee of complete security.

The current rate limiter is process-local; distributed abuse controls, complete moderation enforcement, account recovery, data deletion procedures and final privacy review remain launch requirements. Vercel function upload limits also require further photo-upload testing. Never use real personal data for development tests.

## 🗺️ Project status

| Milestone | Status |
| --- | --- |
| Core application and Living Community UI | Implemented locally |
| Local database integrity and preliminary dependency audits | Passed during development |
| Vercel frontend and backend | Deployed |
| Neon integration | Connected; persistence testing pending |
| Online registration, uploads, messaging and Together | End-to-end testing pending |
| Distributed rate limiting and full moderation tests | Planned |
| Database migrations, recovery and privacy review | Planned |
| Public launch and search indexing | Planned |

The hosted site is a testing deployment, not a claim of production readiness. No fabricated donation statistics or user counts are included.

## 🤍 Contributing

Ideas, accessibility improvements, bug reports and thoughtful suggestions are welcome where repository access permits. Keep changes focused, do not commit secrets or personal data, and test both frontend and backend before submitting a pull request.

## 👩‍💻 Creator

Built by **[Oishi Paul](https://github.com/oishipaul45-engineer)** — a frontend developer and design enthusiast exploring technology for real-world community needs.

Project-specific source and third-party asset licensing should be reviewed before redistribution. See individual dependencies and model asset credits for their respective terms.

---

<div align="center">

### 🌿 Give a little. Change a little. Begin again.

**[Visit SecondLife](https://secondlife-web-iota.vercel.app/)**

*Built for people. Not profit.*

</div>
