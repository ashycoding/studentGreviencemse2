# CampusResolve — Student Grievance Management System

A full-stack, role-based university grievance management platform built on the **MERN** stack (MongoDB, Express 5, React 19, Node.js). CampusResolve streamlines the complete lifecycle of campus concerns — from student submission and automatic tracking ID assignment to department routing, officer investigation, resolution remarks, reopening, audit timelines, and institutional analytics.

## Live Demo

- **Frontend (Vercel):** https://student-greviencemse2.vercel.app
- **Backend API (Render):** https://student-grievance-backend-6887.onrender.com
- **Health Check:** https://student-grievance-backend-6887.onrender.com/api/health

## Table of Contents

- [Screenshots](#screenshots)
- [Key Features](#key-features)
- [User Roles and Permissions](#user-roles-and-permissions)
- [Grievance Workflow](#grievance-workflow)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Project Folder Structure](#project-folder-structure)
- [Installation Prerequisites](#installation-prerequisites)
- [Local Development Setup](#local-development-setup)
- [Environment Variable Configuration](#environment-variable-configuration)
- [Backend API Documentation](#backend-api-documentation)
- [Database Models and Relationships](#database-models-and-relationships)
- [Authentication and Security](#authentication-and-security)
- [Testing Instructions](#testing-instructions)
- [Deployment Instructions](#deployment-instructions)
- [Troubleshooting](#troubleshooting)
- [Future Improvements](#future-improvements)
- [Contribution Guidelines](#contribution-guidelines)
- [License](#license)

## Screenshots

Captured directly from the live production deployment ([student-greviencemse2.vercel.app](https://student-greviencemse2.vercel.app)):

### Public Landing Page
![CampusResolve Landing Page](docs/screenshots/landing.png)

### Student Dashboard & Tracking
![Student Dashboard](docs/screenshots/student-dashboard.png)

### Grievance Details, Internal Notes & Audit Timeline
![Grievance Detail and Timeline](docs/screenshots/grievance-detail.png)

### Department Officer Workspace
![Department Officer Dashboard](docs/screenshots/officer-dashboard.png)

### Admin Analytics & Department Performance Report
![Admin Analytics and Reports](docs/screenshots/admin-analytics.png)

## Key Features

- **Role-Based Workspaces:** Dedicated interfaces and API access boundaries for Students, Department Officers, and Administrators.
- **Unique Tracking IDs:** Atomic sequence generator assigns every grievance a permanent `GRV-YYYY-NNNN` tracking identifier.
- **Enforced Lifecycle Workflow:** Server-side state machine governing valid status transitions, required resolution/rejection remarks, and configurable reopen limits.
- **Category & Department Routing:** Active categories map to default campus departments, automatically routing newly submitted grievances.
- **Threaded Communication & Internal Notes:** Public replies visible to students and officers, plus staff-only internal notes (`isInternal: true`) strictly hidden from students at the API layer.
- **Complete Audit History:** Every creation, detail update, assignment, status change, priority change, reopen, and public comment is recorded in `activityHistory`.
- **Search, Filtering, Sorting & Pagination:** Escaped regex search (tracking ID, title, description), multi-criteria filters (status, category, priority, department, assignee), allowlisted sorting, and capped server-side pagination (`limit <= 50`).
- **Live Analytics & CSV Export:** MongoDB `$facet` aggregation pipelines power dashboard metrics, status/priority/category charts, monthly trends, department performance tables, and client-side CSV report export.
- **Production-Grade Hardening:** Fail-fast environment validation, Zod strict request validation, Helmet headers, strict CORS allowlist, auth & API rate limiting, password-change token revocation (`tokenVersion`), structured secret-redacting logs, and graceful shutdown.

## User Roles and Permissions

| Capability | Student | Department Officer | Admin |
| --- | :---: | :---: | :---: |
| Register account (self-service) | Yes | Provisioned by Admin | Provisioned via seed/DB |
| Submit new grievance | Yes | No | No |
| View grievances | Own only | Assigned or own department | All |
| Edit title / description / category | Own (`Submitted` / `Under Review`) | No | Yes |
| Delete grievance | Own (`Submitted` only) | No | Yes (cascades comments) |
| Assign department / officer | No | No | Yes |
| Update status & resolution remarks | No | Authorized scope | All |
| Update priority | No | Authorized scope | All |
| Reopen `Resolved` / `Rejected` case | Own (up to `MAX_REOPEN_COUNT`) | No | Yes (up to `MAX_REOPEN_COUNT`) |
| Post & view public comments | Own cases | Authorized scope | All |
| Post & view internal staff notes | No | Authorized scope | All |
| View dashboard stats | Own scope | Department / assigned scope | Institution-wide |
| View department-wise stats | No | Own department only | All departments |
| Manage departments & categories | No | No | Yes (soft-deactivate) |
| Manage users, roles & account status | No | No | Yes |

## Grievance Workflow

Every status change is validated on the server against `ALLOWED_STATUS_TRANSITIONS` (`backend/config/constants.js`).

```mermaid
stateDiagram-v2
    [*] --> Submitted
    Submitted --> Under_Review: Review
    Submitted --> Assigned: Admin assigns
    Submitted --> Rejected: Reason required

    Under_Review --> Assigned: Admin assigns
    Under_Review --> In_Progress: Start work
    Under_Review --> Resolved: Remarks required
    Under_Review --> Rejected: Reason required

    Assigned --> In_Progress: Start work
    Assigned --> Under_Review: Return to review
    Assigned --> Resolved: Remarks required
    Assigned --> Rejected: Reason required

    In_Progress --> Resolved: Remarks required
    In_Progress --> Rejected: Reason required
    In_Progress --> Assigned: Reassign
    In_Progress --> Under_Review: Re-review

    Resolved --> Reopened: Student / Admin reopens
    Rejected --> Reopened: Student / Admin reopens

    Reopened --> Under_Review
    Reopened --> Assigned
    Reopened --> In_Progress
    Reopened --> Resolved: Remarks required
    Reopened --> Rejected: Reason required
```

*(Displayed with underscores for Mermaid syntax; actual API status strings use spaces: `Under Review`, `In Progress`.)*

- **`Resolved`** requires `resolutionRemarks` (at least 5 characters) and records `resolvedBy` and `resolvedAt`.
- **`Rejected`** requires a reason via `resolutionRemarks` or `note` (at least 5 characters).
- **`Reopened`** requires using `POST /api/grievances/:id/reopen` with a reason (at least 10 characters) and enforces `MAX_REOPEN_COUNT` (default `3`).

## Technology Stack

### Frontend (`/frontend`)
- **React 19** (`react`, `react-dom`) & **Vite 8**
- **React Router DOM 7** (role-guarded routing + `React.lazy` code splitting)
- **Context API** (`AuthContext`, `ToastContext`)
- **Axios** (centralized client with auth & `401` interceptors)
- **lucide-react** (icons)
- **Custom CSS Design System** (tokens, responsive sidebar layout, pure-SVG charts)
- **ESLint 10** (flat config with React Hooks & React Refresh plugins)

### Backend (`/backend`)
- **Node.js** (`>=20.0.0`, CommonJS) & **Express 5**
- **MongoDB** & **Mongoose 9**
- **Authentication:** `jsonwebtoken` (JWT) + `bcrypt`
- **Validation:** `zod` (`.strict()` body, query, and param schemas)
- **Security & Ops:** `helmet`, `cors`, `express-rate-limit`, `dotenv`
- **Testing:** Built-in `node:test` runner + `supertest` + `mongodb-memory-server`

## System Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend (Vercel — React + Vite)"]
        UI["Role-Based SPA\n(Landing / Student / Officer / Admin)"]
        API["Centralized Axios Client\n(Bearer JWT + 401 Interceptor)"]
        UI --> API
    end

    subgraph Server["Backend (Render — Node.js + Express 5)"]
        SEC["Helmet · CORS · Rate Limiter · Request Logger"]
        VAL["Zod Validation & Error Middleware"]
        AUTH["Auth & RBAC Middleware\n(protect / authorize)"]
        SVC["Controllers & Services"]
        SEC --> VAL --> AUTH --> SVC
    end

    subgraph Data["Database (MongoDB Atlas)"]
        COL[("Users · Grievances · Comments\nDepartments · Categories · Counters")]
    end

    API -->|"HTTPS JSON REST"| SEC
    SVC -->|"Mongoose ODM\n(Indexed Queries & Aggregations)"| COL
```

## Project Folder Structure

```text
studentGreviencemse2/
├── .gitignore
├── README.md
├── render.yaml                      # Render Blueprint for backend web service
├── backend/
│   ├── .env.example
│   ├── app.js                       # Express app factory (security, CORS, routes, errors)
│   ├── server.js                    # Entry point (env check, DB connect, 0.0.0.0 listen, shutdown)
│   ├── package.json
│   ├── config/
│   │   ├── constants.js             # Roles, statuses, transitions, priorities, defaults
│   │   ├── db.js                    # Mongoose connection & readiness helper
│   │   └── env.js                   # Fail-fast environment loader & validator
│   ├── controllers/                 # Thin HTTP handlers per domain
│   │   ├── authController.js
│   │   ├── categoryController.js
│   │   ├── departmentController.js
│   │   ├── grievanceController.js
│   │   ├── statsController.js
│   │   └── userController.js
│   ├── middleware/
│   │   ├── authMiddleware.js        # protect + authorize(...roles)
│   │   ├── errorMiddleware.js       # 404 + centralized error handler
│   │   ├── rateLimiter.js           # General API & strict auth limiters
│   │   ├── requestLogger.js         # Request ID + duration logging
│   │   └── validate.js              # Express 5–safe Zod validator (req.validated)
│   ├── models/
│   │   ├── Category.js
│   │   ├── Comment.js
│   │   ├── Counter.js               # Atomic sequence for GRV-YYYY-NNNN IDs
│   │   ├── Department.js
│   │   ├── Grievance.js
│   │   └── User.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── categoryRoutes.js
│   │   ├── departmentRoutes.js
│   │   ├── grievanceRoutes.js
│   │   ├── statsRoutes.js
│   │   └── userRoutes.js
│   ├── scripts/
│   │   └── seed.js                  # Idempotent seed for departments, categories, admin/officer
│   ├── services/
│   │   ├── authService.js
│   │   ├── grievanceService.js
│   │   └── statsService.js
│   ├── tests/
│   │   ├── auth.test.js
│   │   ├── grievances.test.js
│   │   ├── helpers.js
│   │   └── production.test.js
│   ├── utils/
│   │   ├── AppError.js
│   │   ├── apiResponse.js
│   │   ├── escapeRegex.js
│   │   ├── generateToken.js
│   │   ├── logger.js
│   │   └── trackingId.js
│   └── validators/
│       ├── adminValidators.js
│       ├── authValidators.js
│       └── grievanceValidators.js
└── frontend/
    ├── .env.example
    ├── eslint.config.js
    ├── index.html
    ├── package.json
    ├── vercel.json                  # SPA rewrites + security & cache headers
    ├── vite.config.js
    └── src/
        ├── App.jsx                  # Routes, guards & lazy-loaded pages
        ├── main.jsx
        ├── api/
        │   ├── client.js            # Axios instance & interceptors
        │   └── services.js          # Domain API wrappers
        ├── components/
        │   ├── Badges.jsx
        │   ├── Charts.jsx
        │   ├── ConfirmModal.jsx
        │   ├── ErrorBoundary.jsx
        │   ├── Pagination.jsx
        │   ├── Skeletons.jsx
        │   ├── StatCard.jsx
        │   └── States.jsx
        ├── context/
        │   ├── AuthContext.jsx
        │   └── ToastContext.jsx
        ├── layouts/
        │   └── AppLayout.jsx
        ├── pages/
        │   ├── AdminAnalytics.jsx
        │   ├── AdminDashboard.jsx
        │   ├── GrievanceDetail.jsx
        │   ├── GrievanceListPage.jsx
        │   ├── Landing.jsx
        │   ├── Login.jsx
        │   ├── ManageDepartments.jsx
        │   ├── ManageUsers.jsx
        │   ├── NotFound.jsx
        │   ├── OfficerDashboard.jsx
        │   ├── Profile.jsx
        │   ├── Register.jsx
        │   ├── StudentDashboard.jsx
        │   └── SubmitGrievance.jsx
        ├── styles/
        │   ├── components.css
        │   ├── global.css
        │   └── tokens.css
        └── utils/
            ├── constants.js
            └── format.js
```

## Installation Prerequisites

- **Node.js:** `>=20.0.0` (verified on Node `v22.18.0`)
- **npm:** `>=10.0.0`
- **MongoDB:** Local MongoDB instance or a **MongoDB Atlas** cluster

## Local Development Setup

### 1. Clone the Repository

```bash
git clone https://github.com/ashycoding/studentGreviencemse2.git
cd studentGreviencemse2
```

### 2. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your MONGODB_URI and a strong JWT_SECRET (min 16 chars in dev, 32 in prod)
npm run seed
npm run dev
```

On Windows PowerShell, copy the template with:

```powershell
Copy-Item .env.example .env
```

The API listens on `http://localhost:5000` (health check: `http://localhost:5000/api/health`).

### 3. Seeded Accounts (Non-Production)

Running `npm run seed` idempotently creates 7 default departments (`ACAD`, `HOST`, `TRNS`, `ITIN`, `LIBR`, `FINA`, `ADMN`), 7 mapped categories, and:
- **Admin:** email from `SEED_ADMIN_EMAIL` (default `admin@university.edu`), password from `SEED_ADMIN_PASSWORD` (default fallback applies only when `NODE_ENV !== production` — always set your own password in `.env`).
- **Academic Officer (non-production only):** email from `SEED_OFFICER_EMAIL` (default `officer.acad@university.edu`), password from `SEED_OFFICER_PASSWORD`.

*(Students self-register through `/register`.)*

### 4. Frontend Setup

Open a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
# Confirm VITE_API_URL=http://localhost:5000
npm run dev
```

The frontend runs on `http://localhost:5173`.

## Environment Variable Configuration

### Backend (`backend/.env`)

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |
| `PORT` | No | `5000` | Port bound on `0.0.0.0` (managed automatically by Render) |
| `LOG_LEVEL` | No | `info` (`silent` in test) | Structured JSON log level (`error`, `warn`, `info`, `debug`, `silent`) |
| `MONGODB_URI` | **Yes** | — | MongoDB connection string |
| `JWT_SECRET` | **Yes** | — | Signing secret (min **32 chars** in `production`, **16 chars** in `development`/`test`) |
| `JWT_EXPIRES_IN` | No | `1d` | JWT expiration duration (e.g. `12h`, `1d`) |
| `BCRYPT_SALT_ROUNDS` | No | `10` (`4` in test) | Bcrypt hashing cost factor |
| `CLIENT_URL` | Prod **Yes** | `http://localhost:5173,http://localhost:3000` | Comma-separated allowed CORS origins (no trailing slashes) |
| `RATE_LIMIT_WINDOW_MS` | No | `900000` | Rate-limit window in milliseconds (15 min) |
| `RATE_LIMIT_MAX` | No | `200` | Max general `/api` requests per IP per window |
| `AUTH_RATE_LIMIT_MAX` | No | `20` | Max auth endpoint requests per IP per window |
| `MAX_REOPEN_COUNT` | No | `3` | Maximum times a resolved/rejected grievance can be reopened |
| `SEED_ADMIN_EMAIL` | Seed | `admin@university.edu` | Email for seeded admin account |
| `SEED_ADMIN_PASSWORD` | Seed (Prod **Yes**) | Dev fallback only | Password for seeded admin account |
| `SEED_OFFICER_EMAIL` | No (dev) | `officer.acad@university.edu` | Optional override for seeded demo officer |
| `SEED_OFFICER_PASSWORD` | No (dev) | Dev fallback only | Optional override for seeded demo officer |

### Frontend (`frontend/.env`)

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `VITE_API_URL` | Prod **Yes** | `http://localhost:5000` | Base URL of the deployed backend API (no trailing slash) |

> Never commit `.env` files. Only commit `.env.example` templates with placeholder values.

## Backend API Documentation

All API responses use a consistent JSON envelope:

```json
// Success
{
  "success": true,
  "message": "Grievances retrieved successfully",
  "data": [],
  "meta": { "page": 1, "limit": 10, "total": 1, "totalPages": 1, "hasNextPage": false, "hasPrevPage": false }
}

// Error
{
  "success": false,
  "message": "Validation failed",
  "code": "VALIDATION_ERROR",
  "details": [{ "field": "title", "message": "Title must be at least 5 characters" }]
}
```

### Health & Info

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/` | Public | API name, version, and health path |
| `GET` | `/api/health` | Public | Readiness check (`200` when MongoDB connected, `503` otherwise) |

### Authentication (`/api/auth`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public (rate-limited) | Register a student account (`role` always forced to `student`) |
| `POST` | `/api/auth/login` | Public (rate-limited) | Authenticate and return `{ user, token }` |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile |
| `PATCH` | `/api/auth/me` | Authenticated | Update `name` or `studentId` |
| `PATCH` | `/api/auth/change-password` | Authenticated (rate-limited) | Change password, increment `tokenVersion` (revokes old tokens), return fresh token |

### Grievances (`/api/grievances`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/grievances` | Authenticated | Role-scoped list with `search`, `status`, `category`, `priority`, `department`, `assignedTo` (`me`/`unassigned`/id), `sortBy`, `sortOrder`, `page`, `limit` (`<= 50`) |
| `POST` | `/api/grievances` | `student` | Create grievance, auto-generate `GRV-YYYY-NNNN` tracking ID and route to category's default department |
| `GET` | `/api/grievances/:id` | Owner / Officer (dept or assigned) / `admin` | Full grievance detail including `activityHistory` |
| `PATCH` | `/api/grievances/:id` | Owner (`Submitted`/`Under Review`) / `admin` | Update `title`, `description`, or `category` |
| `DELETE` | `/api/grievances/:id` | Owner (`Submitted`) / `admin` | Delete grievance and cascade-delete associated comments |
| `PATCH` | `/api/grievances/:id/assign` | `admin` | Assign `departmentId` and/or `assignedTo` officer (enforces department match) |
| `PATCH` | `/api/grievances/:id/status` | `admin`, `department_officer` | Transition status per state machine; requires remarks for `Resolved`/`Rejected` |
| `PATCH` | `/api/grievances/:id/priority` | `admin`, `department_officer` | Update priority (`Low`, `Medium`, `High`, `Urgent`) |
| `POST` | `/api/grievances/:id/reopen` | Owner / `admin` | Reopen `Resolved`/`Rejected` grievance with `reason` (respects `MAX_REOPEN_COUNT`) |
| `GET` | `/api/grievances/:id/comments` | Authorized viewer | List comments (internal notes stripped for students) |
| `POST` | `/api/grievances/:id/comments` | Authorized viewer | Post comment; `isInternal: true` permitted only for `admin` and `department_officer` |

### Departments & Categories (`/api/departments`, `/api/categories`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/departments` | Authenticated | List active departments (`?includeInactive=true` for admins) |
| `POST` | `/api/departments` | `admin` | Create department (`name`, `code`, optional `description`) |
| `PATCH` | `/api/departments/:id` | `admin` | Update department or toggle `isActive` |
| `DELETE` | `/api/departments/:id` | `admin` | Soft-deactivate department (`isActive: false`) |
| `GET` | `/api/categories` | Authenticated | List active categories (`?includeInactive=true` for admins) |
| `POST` | `/api/categories` | `admin` | Create category (`name`, optional `description`, `defaultDepartment`) |
| `PATCH` | `/api/categories/:id` | `admin` | Update category or default department routing |
| `DELETE` | `/api/categories/:id` | `admin` | Soft-deactivate category (`isActive: false`) |

### Users & Statistics (`/api/users`, `/api/stats`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/users` | `admin` | Paginated user listing (`role`, `department`, `search`, `isActive`, `page`, `limit`) |
| `GET` | `/api/users/officers` | `admin` | List active department officers (optional `?department=<id>`) |
| `PATCH` | `/api/users/:id` | `admin` | Update user `role`, `department`, or `isActive` (blocks self-deactivation) |
| `GET` | `/api/stats/dashboard` | Authenticated | Role-scoped totals, status/category/priority counts, avg resolution hours, 6-month trend |
| `GET` | `/api/stats/departments` | `admin`, `department_officer` | Department performance breakdown (officers see own department only) |

## Database Models and Relationships

```mermaid
erDiagram
    DEPARTMENT ||--o{ USER : "employs"
    DEPARTMENT ||--o{ CATEGORY : "default route"
    DEPARTMENT ||--o{ GRIEVANCE : "owns queue"
    CATEGORY ||--o{ GRIEVANCE : "classifies"
    USER ||--o{ GRIEVANCE : "submits"
    USER ||--o{ GRIEVANCE : "assignedTo / resolvedBy"
    GRIEVANCE ||--o{ COMMENT : "has"
    USER ||--o{ COMMENT : "authors"

    USER {
        ObjectId _id
        string name
        string email UK
        string password "select: false"
        string role "student | department_officer | admin"
        string studentId UK "sparse"
        ObjectId department FK
        boolean isActive
        number tokenVersion
        date passwordChangedAt
    }

    GRIEVANCE {
        ObjectId _id
        string trackingId UK "GRV-YYYY-NNNN"
        string title
        string description
        string category
        ObjectId categoryRef FK
        string priority "Low | Medium | High | Urgent"
        number priorityRank "1..4"
        string status
        ObjectId user FK
        ObjectId department FK
        ObjectId assignedTo FK
        string resolutionRemarks
        ObjectId resolvedBy FK
        date resolvedAt
        number reopenedCount
        array activityHistory
    }

    COMMENT {
        ObjectId _id
        ObjectId grievance FK
        ObjectId author FK
        string authorRole
        string body
        boolean isInternal
    }

    DEPARTMENT {
        ObjectId _id
        string name UK
        string code UK
        string description
        boolean isActive
    }

    CATEGORY {
        ObjectId _id
        string name UK
        string description
        ObjectId defaultDepartment FK
        boolean isActive
    }

    COUNTER {
        ObjectId _id
        string key UK
        number seq
    }
```

### Key Indexes
- **`Grievance`:** `{ trackingId: 1 }` (unique), `{ user: 1, createdAt: -1 }`, `{ department: 1, status: 1, createdAt: -1 }`, `{ assignedTo: 1, status: 1, createdAt: -1 }`, `{ status: 1, category: 1, priorityRank: -1, createdAt: -1 }`, `{ createdAt: -1 }`
- **`User`:** `{ email: 1 }` (unique), `{ studentId: 1 }` (sparse unique), `{ role: 1, department: 1, isActive: 1 }`
- **`Comment`:** `{ grievance: 1, isInternal: 1, createdAt: 1 }`
- **`Department` & `Category`:** `{ isActive: 1, name: 1 }`

## Authentication and Security

- **Password Hashing:** `bcrypt` hashes passwords with configurable salt rounds (`BCRYPT_SALT_ROUNDS`, default `10`). The `password` field uses `select: false` and is stripped in Mongoose `toJSON`/`toObject` transforms. Unknown email lookups perform a constant-time dummy `bcrypt.compare`.
- **JWT Lifecycle:** Tokens carry `{ id, role, tv }` signed with `JWT_SECRET` and expire after `JWT_EXPIRES_IN` (default `1d`). Changing a password increments `tokenVersion` and sets `passwordChangedAt`, immediately revoking older tokens.
- **Role & Ownership Authorization:** `protect` rejects missing/malformed headers, expired/revoked tokens, deleted users, and deactivated accounts. `authorize(...roles)` restricts routes by role, and `grievanceService` verifies ownership/department scope on every read and mutation.
- **Input Validation & Mass-Assignment Protection:** Every route validates `body`, `params`, and `query` with strict Zod schemas. Disallowed fields (such as injecting `role: "admin"` on registration or `status: "Resolved"` on student edit) return `400 VALIDATION_ERROR`.
- **Safe Search:** User search queries are escaped via `escapeRegex` before building MongoDB regex filters to prevent regex injection/ReDoS crashes.
- **HTTP Hardening:** `helmet()`, `x-powered-by` disabled, `10kb` payload limit, strict `CLIENT_URL` CORS allowlist, `trust proxy` enabled in production, and rate limiters on `/api` and `/api/auth`.
- **Redacted Logging & Error Masking:** Structured JSON logs assign an `X-Request-Id` per request and redact keys matching `password`, `token`, `secret`, `authorization`, `cookie`, and `jwt`. Internal 500 error messages and stack traces are hidden when `NODE_ENV=production`.
- **No File Uploads:** The current implementation accepts text payloads only.

## Testing Instructions

### Backend Integration Tests

Uses Node's built-in test runner (`node:test`), `supertest`, and an isolated in-memory MongoDB (`mongodb-memory-server`) — no external database needed:

```bash
cd backend
npm test
```

Latest verified test suite status: **23 / 23 tests passing** across 9 suites covering health/headers/CORS, registration/login/revocation/rate limiting, grievance creation & tracking IDs, RBAC isolation, full workflow & reopen limits, internal note protection, search/filtering/pagination, stats aggregations, admin management, env validation, logger redaction, malformed JSON (`400`), payload cap (`413`), and cascade comment deletion.

### Frontend Lint & Production Build

```bash
cd frontend
npm run lint
npm run build
```

Latest verified status: **0 ESLint errors/warnings** and clean Vite 8 production build (`dist/`).

### Dependency Security Audits

```bash
cd backend && npm audit
cd frontend && npm audit
```

Latest verified status: **0 vulnerabilities** in both `backend/` and `frontend/`.

## Deployment Instructions

### 1. MongoDB Atlas Configuration

1. Create a MongoDB Atlas cluster (free M0 tier works for small deployments).
2. Under **Database Access**, create a database user with `readWrite` privileges on your database.
3. Under **Network Access**, allow connections from your backend host (e.g., Render egress IPs or `0.0.0.0/0` with strong credentials if dynamic IPs are used).
4. Copy the connection string (`mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority`).

### 2. Backend Deployment on Render

The repository includes a ready-to-use Render Blueprint at [render.yaml](render.yaml):

- **Runtime:** `node` (`>=20.0.0`)
- **Root Directory:** `backend`
- **Build Command:** `npm ci`
- **Start Command:** `npm start` (binds `0.0.0.0` on Render's injected `PORT`)
- **Health Check Path:** `/api/health`

Steps:
1. In Render, click **New → Blueprint** and connect this GitHub repository (or create a Web Service manually with the settings above).
2. Provide the required environment variables:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your MongoDB Atlas URI>`
   - `JWT_SECRET=<random string of at least 32 characters>` (generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   - `CLIENT_URL=<your deployed Vercel frontend URL, e.g. https://your-app.vercel.app>` (comma-separate multiple origins if needed, no trailing slashes)
   - `JWT_EXPIRES_IN=1d`
   - `MAX_REOPEN_COUNT=3`
3. After the first successful deploy, run the seed script once from Render Shell (or locally pointing `MONGODB_URI` to Atlas) with `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` set:
   ```bash
   SEED_ADMIN_EMAIL=admin@yourdomain.edu SEED_ADMIN_PASSWORD="StrongPasswordHere123!" npm run seed
   ```

### 3. Frontend Deployment on Vercel

1. In Vercel, click **Add New → Project** and import this repository.
2. Set **Root Directory** to `frontend` (Vercel auto-detects Vite).
3. Add Environment Variable:
   - `VITE_API_URL=<your deployed Render backend URL, no trailing slash>`
4. Deploy.

### 4. CORS & SPA Routing Configuration

- **CORS (`backend`):** The backend only accepts browser requests whose `Origin` matches an entry in `CLIENT_URL` (trailing slashes are stripped automatically). If you add a custom domain or Vercel preview URL, add it to `CLIENT_URL` as a comma-separated value (no spaces around trailing slashes) and restart the Render service.
- **SPA Routing (`frontend/vercel.json`):** Rewrites all routes (`/(.*)`) to `/index.html` so direct navigation and browser refreshes on deep links (like `/student/grievances/:id` or `/admin/analytics`) work cleanly. It also sets `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and immutable caching for `/assets/*`.

## Troubleshooting

| Symptom | Cause | Resolution |
| --- | --- | --- |
| Backend exits immediately on startup | Missing `MONGODB_URI`, missing `JWT_SECRET`, or `JWT_SECRET` shorter than 32 chars in `production` | Check `.env` or Render env vars against [Environment Variable Configuration](#environment-variable-configuration) |
| Browser shows CORS error (`403 CORS_FORBIDDEN`) | Frontend origin is not listed in backend `CLIENT_URL` | Add the exact origin (including `https://`, no trailing slash) to `CLIENT_URL` and restart the backend |
| Direct URL refresh returns 404 on static host | Host lacks SPA fallback rewrite | Confirm `frontend/vercel.json` is present and Vercel **Root Directory** is set to `frontend` |
| `429 AUTH_RATE_LIMIT_EXCEEDED` on login | Too many login/register attempts from the same IP in 15 min | Wait for window reset or adjust `AUTH_RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_MS` |
| First request on Render takes 30–50 seconds | Render free-tier web service spun down after inactivity | Expected on free tier; upgrade plan or add an external uptime ping to `/api/health` |
| `400 INVALID_CATEGORY` when submitting a grievance | Active categories not seeded in MongoDB | Run `npm run seed` in `backend/` |
| Logged out immediately after changing password | Old JWT revoked by design (`tokenVersion` incremented) | Use the fresh token returned by `/api/auth/change-password` or log in again |

## Future Improvements

- Evidence/file attachment support using signed object storage (e.g., S3/Cloudinary) with strict MIME and size validation
- Email/in-app notifications on status changes, assignments, and replies
- Refresh-token + `httpOnly` cookie session flow for stricter XSS protection
- SLA escalation timers and overdue grievance alerts
- Automated frontend component tests (Vitest + React Testing Library) and Playwright E2E CI workflow (GitHub Actions)
- Forgot-password / email verification flow

## Contribution Guidelines

1. Fork the repository and create a feature branch from `main` (`git checkout -b feat/your-feature`).
2. Follow existing project conventions (Zod validation for new backend inputs, centralized `api/services.js` for frontend API calls, no hardcoded dummy data).
3. Run verification before opening a pull request:
   - `cd backend && npm test`
   - `cd frontend && npm run lint && npm run build`
4. Keep commits focused and descriptive, and never commit `.env` files or secrets.
5. Open a pull request explaining what changed, why, and how it was verified.

## License

This project is licensed under the **ISC License** (see `backend/package.json`). Add a root `LICENSE` file if you plan to distribute under specific copyright terms.
