# IncidentPulse — Cloud Incident & Runbook Management Platform

IncidentPulse is a full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) application built to help engineering and SRE teams track production incidents, coordinate response timelines, execute standardized operational runbooks, and follow through on postmortem action items.

---

## Problem Statement

During cloud service degradations or outages, critical context is often scattered across chat threads, monitoring alerts, and static wiki pages. Responders waste valuable minutes searching for diagnostic commands, reconstructing what happened, or losing track of postmortem follow-up tasks.

**IncidentPulse** solves this by unifying the complete incident lifecycle into a single operational workspace:
- Declare and triage incidents with human-readable sequential IDs (`INC-1001`, `INC-1002`, ...)
- Enforce structured status transitions (`Open → Investigating → Mitigated → Resolved`) with automatic audit timeline entries and **MTTR (Mean Time To Resolve)** calculation
- Attach executable **Runbooks** with step-by-step checklists and one-click copyable CLI commands
- Capture **Root Cause Analysis (RCA)** and track **Postmortem Action Items** until completion

---

## Features & Core Workflows

- **JWT Authentication**: Engineer registration, login, bcrypt password hashing, protected API routes, and a one-click demo engineer login (`demo@incidentpulse.dev`).
- **Operations Overview Dashboard**: Live KPI metrics (Active Incidents, Critical SEV-1 Active, Average MTTR, Open Postmortem Action Items), severity and service breakdowns, active incident queue, and recent timeline activity feed.
- **Incidents Explorer**: Full-text search across key/title/service/assignee, multi-facet filtering (`Status`, `Severity`, `Service`), sorting, and server-side pagination.
- **Incident Command Workspace**:
  - Lifecycle status transitions with optional transition notes automatically recorded to the timeline
  - Chronological timeline supporting `Investigation Note`, `Mitigation Action`, and `Root Cause Finding` entries
  - Interactive linked runbook panel with checkable steps and copy-to-clipboard CLI commands
  - Root Cause & Postmortem editor
  - Postmortem Action Items checklist (`Open → In Progress → Done`) with owner tracking
- **Operational Runbooks Library**: Full CRUD for reusable service playbooks with dynamic step builders, severity targeting, tags, and search/service filtering. Deleting a runbook safely unlinks it from associated incidents.
- **Validation & Error Handling**: Strict request validation with `zod`, centralized Express error handler (`CastError`, duplicate keys, Mongoose validation, JWT expiry), security headers (`helmet`), and rate limiting.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, React Router v6, Tailwind CSS, Lucide Icons |
| **Backend** | Node.js (ESM), Express.js, Zod, JWT (`jsonwebtoken`), `bcryptjs`, Helmet, CORS, Morgan, Express Rate Limit |
| **Database** | MongoDB 7 + Mongoose ODM (supports both local Docker Compose & MongoDB Atlas) |
| **Testing** | Vitest, Supertest, `mongodb-memory-server`, React Testing Library, JSDOM |

---

## Application Architecture

```mermaid
flowchart LR
    UI["React SPA (Vite + Tailwind)"] -->|"HTTP JSON + Bearer JWT"| API["Express REST API (/api/v1)"]
    API --> VAL["Zod Validation & Auth Middleware"]
    VAL --> CTRL["Controllers (Auth, Incidents, Runbooks)"]
    CTRL --> ODM["Mongoose ODM Models"]
    ODM --> DB[("MongoDB 7 / Atlas")]
```

### Project Structure

```text
.
├── docker-compose.yml            # Local MongoDB 7 container with persistent volume
├── package.json                  # Root workspace scripts (dev, test, seed, build)
├── server/                       # Node.js + Express + Mongoose API
│   ├── .env.example
│   ├── src/
│   │   ├── app.js                # Express app configuration & middleware
│   │   ├── server.js             # Entry point & graceful shutdown
│   │   ├── config/               # Environment & MongoDB connection (Atlas / Docker / Memory)
│   │   ├── controllers/          # Request handlers (auth, incidents, runbooks)
│   │   ├── middleware/           # JWT auth guard, Zod validator, global error handler
│   │   ├── models/               # Mongoose schemas (User, Incident, Runbook, Counter)
│   │   ├── routes/               # Versioned /api/v1 route definitions
│   │   ├── scripts/              # Realistic demo data seeding script
│   │   ├── utils/                # AppError, asyncHandler, status transition & MTTR logic
│   │   └── validators/           # Zod request body schemas
│   └── tests/                    # Supertest + Vitest + mongodb-memory-server API tests
└── client/                       # React 18 + Vite + Tailwind CSS SPA
    ├── .env.example
    └── src/
        ├── api/                  # Fetch client with JWT header & typed ApiError
        ├── components/           # Layout, Modals, Badges, Toasts, ProtectedRoute
        ├── context/              # AuthContext, ToastContext
        ├── pages/                # Auth, Dashboard, Incidents, IncidentDetail, Runbooks
        ├── utils/                # Formatting & workflow display helpers
        └── tests/                # Vitest + React Testing Library UI tests
```

---

## API Endpoints (`/api/v1`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/health` | No | Service health and MongoDB connection state |
| `POST` | `/auth/register` | No | Register a new engineer account |
| `POST` | `/auth/login` | No | Sign in and receive a JWT |
| `GET` | `/auth/me` | Yes | Fetch authenticated user profile |
| `GET` | `/incidents` | Yes | List incidents with search, filter, sort, and pagination |
| `GET` | `/incidents/metrics` | Yes | Aggregate dashboard KPIs, breakdowns, and recent activity |
| `POST` | `/incidents` | Yes | Declare a new incident (auto-generates `INC-xxxx` key) |
| `GET` | `/incidents/:id` | Yes | Fetch full incident details with populated runbook |
| `PATCH` | `/incidents/:id` | Yes | Update incident fields, status lifecycle, or root cause |
| `DELETE` | `/incidents/:id` | Yes | Delete an incident |
| `POST` | `/incidents/:id/timeline` | Yes | Append a timeline update (`note`, `mitigation`, `root_cause`) |
| `POST` | `/incidents/:id/action-items` | Yes | Create a postmortem follow-up action item |
| `PATCH` | `/incidents/:id/action-items/:itemId` | Yes | Update action item title, owner, or status |
| `DELETE` | `/incidents/:id/action-items/:itemId` | Yes | Remove a postmortem action item |
| `PATCH` | `/incidents/:id/runbook-steps/:stepId` | Yes | Toggle persisted completion state for a linked runbook step |
| `GET` | `/runbooks` | Yes | List and search operational runbooks |
| `POST` | `/runbooks` | Yes | Create a new runbook with ordered steps |
| `PATCH` | `/runbooks/:id` | Yes | Update runbook metadata or steps |
| `DELETE` | `/runbooks/:id` | Yes | Delete a runbook and unlink it from incidents |

---

## Setup & Installation

### Prerequisites
- **Node.js** v20+ and **npm** v10+
- **MongoDB** via either:
  - **Option A (Recommended for local dev):** Docker Desktop (`docker compose`)
  - **Option B (Cloud):** A free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster URI

### 1. Clone and Install Dependencies

```bash
git clone https://github.com/mananshah1910/CloudFrigga-SDI.git
cd CloudFrigga-SDI
npm install
npm run install:all
```

### 2. Configure Environment Variables

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Edit `server/.env`:
- **For local Docker MongoDB**: keep `MONGODB_URI=mongodb://localhost:27017/incidentpulse`
- **For MongoDB Atlas**: replace `MONGODB_URI` with your `mongodb+srv://...` connection string
- Set a strong `JWT_SECRET` (at least 32 characters)

### 3. Start MongoDB & Seed Demo Data

If using Docker Compose:
```bash
npm run db:up
```

Seed realistic cloud incidents, runbooks, and the demo account:
```bash
npm run seed
```

> **Demo Credentials:** `demo@incidentpulse.dev` / `DemoPass123!`

---

## Running the Application

Start both the Express API (`http://localhost:5001`) and React Vite frontend (`http://localhost:5173`):

```bash
npm run dev
```

*(Optional quick demo without Docker/Atlas: `npm run dev:memory` starts the server with an ephemeral in-memory MongoDB pre-seeded with demo data.)*

### Running Tests

```bash
# Run both backend and frontend test suites
npm test

# Or run individually
npm run test:server
npm run test:client
```

### Production Build

```bash
npm run build
```

---

## Screenshots / Demonstration

### Operations Overview Dashboard
![Operations Overview](docs/screenshots/dashboard.png)

### Incidents Explorer
![Incidents Explorer](docs/screenshots/incidents.png)

### Incident Command Workspace (Timeline, Linked Runbook & Postmortem Action Items)
![Incident Command Workspace](docs/screenshots/incident-detail.png)

### Operational Runbooks Library
![Operational Runbooks Library](docs/screenshots/runbooks.png)

---

## AI Development Experience (Code0)

During development, the **Code0 VS Code Extension** (`frigga.code0`, connected via OpenRouter) was used inside VS Code for codebase understanding, backend security/lifecycle auditing, frontend UX polish, and integration test expansion. Every suggestion and edit from Code0 was independently verified by reading the code, running automated tests (`npm test`), and checking the build (`npm run build`).

### 1. Application Understanding — Middleware & Unified Error Contract
- **How Code0 helped:** Asked Code0 to trace how `auth.middleware.js`, `validate.middleware.js`, and `error.middleware.js` handle invalid JWT tokens, Zod schema validation failures, and Mongoose `CastError`s. Code0 mapped all three flows across the middlewares and `AppError.js` and documented the shared `{ success: false, error: { message, details } }` error contract.
- **What I independently verified:** Inspected each middleware file directly to confirm status-code mapping (`401` for missing/expired/malformed JWTs, `400` for Zod field errors and invalid ObjectId `CastError`, `409` for Mongoose duplicate key `11000`) and verified they match the assertions in `server/tests/auth.test.js` and `server/tests/incidents.test.js`.
- **Outcome:** Confirmed consistent error handling across the entire Express API before adding further endpoints and tests.

### 2. Backend Audit & Bug Fix — Status Transition Edge Cases (`incident.controller.js`)
- **How Code0 helped:** Asked Code0 to audit `server/src/controllers/incident.controller.js` for input validation, regex escaping, and status-transition edge cases. Code0 spotted a genuine lifecycle bug: transitioning an incident from `mitigated → investigating` did not clear `incident.mitigatedAt` (unlike `resolved → investigating`, which cleared `resolvedAt`), leaving a stale mitigation timestamp. Code0 then applied the fix in `updateIncident`.
- **What I independently verified:** Reviewed every finding critically and caught two false positives in Code0's initial audit: (1) Code0 flagged missing validation inside controller functions because it hadn't checked `incident.routes.js`, where Zod `validateBody(...)` middleware already validates all payloads before reaching the controller; (2) Code0 warned about ReDoS in search queries, whereas `escapeRegex()` escapes all regex metacharacters so queries execute as literal substring matches. Confirmed the `mitigatedAt` reset logic and verified `npm run test:server` passed.
- **Outcome:** Closed a real timestamp-consistency bug on reopened mitigated incidents without adding redundant controller validation.

### 3. Frontend UX Polish — Copy Postmortem Confirmation (`IncidentDetailPage.jsx`)
- **How Code0 helped:** Asked Code0 to review `client/src/pages/IncidentDetailPage.jsx` for UX/accessibility improvements and apply a clean enhancement. Code0 enhanced the **Copy Postmortem** button to show inline visual state (`Copied!` with a green checkmark icon) while briefly disabling the button for 1.5 seconds to prevent accidental double-clicks.
- **What I independently verified:** Reviewed the diff in `IncidentDetailPage.jsx`, confirmed it complements the existing toast notification without breaking clipboard error handling, and ran `npm run test:client` and `npm run build` to verify zero warnings or regressions.
- **Outcome:** Improved responder feedback when copying postmortem Markdown reports out of the incident workspace.

### 4. Integration Testing & Debugging — Runbook Update Test (`runbooks.test.js`)
- **How Code0 helped:** Asked Code0 to review `server/tests/runbooks.test.js` and add an integration test verifying that `PATCH /api/v1/runbooks/:id` persists updated steps and returns `404` for an unknown runbook ID.
- **What I independently verified:** Ran `npm run test:server` immediately after Code0 added the test and caught a failing assertion (`expected 400 to be 404`): Code0's generated `PATCH` request for the unknown ID omitted a request body, so Zod's `updateRunbookSchema` rejected the empty payload with `400` before the request reached `updateRunbook`. Added `.send({ steps: updatedSteps })` so the test exercises the true controller `404` branch, then re-ran the full suite.
- **Outcome:** Expanded backend test coverage to 9 integration tests (13 total across backend + frontend), all passing cleanly.

---

## Known Limitations & Future Improvements

- **Real-time updates**: The UI refreshes on user actions or manual refresh rather than streaming live updates over WebSockets/SSE.
- **Role-based access control (RBAC)**: Users have a `role` field (`engineer`, `lead`, `admin`), but destructive actions (such as deleting incidents or runbooks) are currently permitted for any authenticated user.
- **External alerting integrations**: Future iterations could add inbound webhooks (PagerDuty, Prometheus Alertmanager, Datadog) and outbound Slack notifications.
