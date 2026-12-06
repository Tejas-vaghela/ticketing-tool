# Production Audit Report

**Target Domain:** `https://inbox-ticketing-tool.vercel.app/`  
**Repository:** `https://github.com/Tejas-vaghela/ticketing-tool.git` (`main`, live baseline commit `409ad63`)  
**Audit Date:** 2026-12-03  
**Audit Scope:** Full-stack codebase inspection, live HTTP/REST production probing, Neon PostgreSQL read-only inspection, local fixes & automated unit verification.

> [!IMPORTANT]
> Interactive headless/Chrome DevTools browser rendering checks failed to connect (`DevToolsActivePort` absent on host Chrome). Therefore, all client-side React rendering in a live browser DOM, visual layout/responsiveness checks, and runtime console error capture on `https://inbox-ticketing-tool.vercel.app/` are recorded as `NOT VERIFIED`. Local production fixes implemented during this audit are **not yet deployed** to Vercel.

---

## 1. Verified Technology Stack & Deployment Architecture

| Layer | Verified Stack / Platform | Evidence |
| :--- | :--- | :--- |
| Frontend | React 19, Vite 8.3.x, TypeScript, Tailwind CSS v4 | `frontend/package.json`, Vite production build (`vite v8.3.3`) |
| Backend | NestJS 10.4, TypeScript 5.7, Express adapter | `backend/package.json`, `backend/src/serverless.ts` |
| ORM & Database | Prisma ORM 6.19.3 on Neon PostgreSQL (`ep-noisy-silence-bdpmt6pm-pooler.c-8.us-east-2.aws.neon.tech`) | `backend/prisma/schema.prisma`, Neon read-only probe, `/api/system/health` |
| Hosting & Routing | Vercel monorepo (`vercel.json` -> `npm run build` -> `frontend/dist`; `/api/(.*)` -> `/api` via `api/index.ts`; `/((?!api/).*)` -> `/index.html`) | `vercel.json`, `api/index.ts` |
| File Storage | `@vercel/blob` v2.9.0 with local `/tmp` fallback when `BLOB_READ_WRITE_TOKEN` is absent | `backend/package.json`, `backend/src/attachments/storage/storage.service.ts` |
| Authentication & RBAC | Passport JWT Bearer auth + custom `RolesGuard` across 8 roles | `backend/src/auth/strategies/jwt.strategy.ts`, `backend/src/common/guards/roles.guard.ts` |

**Leftover / Repository Hygiene Artifacts Identified (Non-Deployed / Unused):**
- `backend/src/auth.zip` (5,666 bytes)
- `backend/check_hashes.js` (1,109 bytes) and `backend/check_vandan.js` (844 bytes)
- `wrangler.jsonc` (Cloudflare Workers configuration) and `frontend/vercel.json`
- Duplicate root-level module docs (`NOTIFICATIONS_MODULE.md` identical to `docs/modules/NOTIFICATIONS_MODULE.md`; stale `docs/modules/SPRINTS_MODULE.md` vs updated root `SPRINTS_MODULE.md`; identical `docs/modules/USER_MODULE.md` and `docs/modules/USER_MODULEe.md`).

---

## 2. Executive Summary of Production Findings (Live Baseline `409ad63`)

### What Worked in Production
1. **PostgreSQL Database Connectivity:** `GET /api/system/health` returned HTTP `200 OK` (`database.status: "up"`, `latencyMs: 46.74`) and `GET /api/system/info` reported `db=connected`, `env=production`.
2. **SPA Route Serving & Static Asset Integrity:** HTTP probes to `/`, `/login`, `/issues`, `/backlog`, `/settings`, and `/admin` all returned HTTP `200 OK` (1,865 bytes `index.html`) referencing `/assets/index-XgOK5Jd1.js` with zero hardcoded `localhost:4000` URLs and zero leaked secrets in static JS bundles.
3. **Core End-to-End CRUD & Auth API Flows:** Authenticated RBAC checks across `Admin`, `Project_Manager`, `Support_Agent`, `Technical`, `Engineer`, and `QA`, plus full live create/update/escalate/comment/sprint/notification/delete checks worked on the API layer (all temporary `AUD` records were deleted after verification).
4. **Attachment Type/Magic-Byte Rejection:** Production rejected `.exe`, `.svg`, and spoofed `.png` payloads with HTTP `415`.

### Confirmed Production Defects Found (`409ad63`)
1. **Frontend Silently Discards Backend Issues (`HIGH`):** `IssuesService.findAll()` returns `{ data, meta }`, while frontend `issuesApi.listIssues()` expected a flat array without unwrapping `.data`. `Array.isArray(issuesRes.value)` in `AppContext.tsx` evaluated to `false`, causing the UI to retain seed data rather than displaying the 51 PostgreSQL issues. Additionally, `login()` only fetched users, projects, and notifications instead of hydrating issues, epics, sprints, saved filters, settings, and activity. **Status:** Fixed locally; **Pending Deploy**.
2. **Prisma Enum Mismatch on Frontend State (`HIGH`):** Backend Prisma returns underscore enums (`To_Do`, `In_Progress`, `In_Review`, `Sub_task`) while UI badges/filters expect `'To Do'`, `'In Progress'`, `'In Review'`, and `'Sub-task'`. **Status:** Fixed locally; **Pending Deploy**.
3. **Admin Panel Health Card Mismatch (`MEDIUM`):** `AdminPanelPage.tsx` checks `systemHealth.database === 'connected'` and `uptimeSeconds`, whereas `/api/system/health` returns `{ status, uptime, services: { database: { status: 'up' } } }`. **Status:** Fixed locally; **Pending Deploy**.
4. **Comment ID Sync & Hydration Gap (`MEDIUM`):** Optimistic `addComment` created `comm-${Date.now()}` IDs without updating them to the returned PostgreSQL CUIDs, and `IssueDetailPage.tsx` never fetched existing issue comments from `/api/issues/:id/comments`. **Status:** Fixed locally; **Pending Deploy**.
5. **Security Headers & Rate Limiting Stripped (`HIGH`):** Commit `5f40869` wiped `security.middleware.ts` and `security.middleware.spec.ts` to 0 bytes and removed middleware registration from `AppModule`. Live production returned `X-Powered-By: Express` and empty `X-Frame-Options` / `X-RateLimit-Limit` headers. **Status:** Restored & tested locally; **Pending Deploy**.
6. **Reports Summary Drops 4 Issue Statuses (`HIGH`):** Live `GET /api/reports/summary` reported `total=51` while summing `statusCounts` to `32` (`Open:7, In_Progress:11, Under_Review:0, Resolved:10, Closed:4`), omitting `To_Do`, `In_Review`, `Testing`, and `Blocked`. **Status:** Fixed & tested locally; **Pending Deploy**.
7. **Historical Attachment Downloads Return HTTP `404` (`HIGH`):** All 3 existing November 17 attachment rows returned HTTP `404` on `GET /api/attachments/:id/download`. Newly uploaded `.txt` downloaded `200` on a warm serverless instance, strongly indicating ephemeral `/tmp` storage or absent `BLOB_READ_WRITE_TOKEN` in Vercel (`NOT VERIFIED` directly via Vercel dashboard). Vercel serverless payload limit (4.5 MB) also conflicts with the documented/configured 25 MB limit.
8. **Completed Sprint Immutability Missing (`MEDIUM`):** Live `PATCH /api/sprints/:id` on a `completed` sprint returned `200 OK`. **Status:** Fixed & tested locally; **Pending Deploy**.
9. **Project Activity Feed Missing Issue/Attachment Events (`MEDIUM`):** Live `GET /api/activity/projects/:id` returned only 5 sprint events because `IssuesService` and `AttachmentsService` omitted `projectId` on `activityEvent.create`. **Status:** Fixed locally; **Pending Deploy**.
10. **Deleted User JWT Acceptance (`MEDIUM`):** `JwtStrategy.validate()` returned token claims even when `prisma.user.findUnique` succeeded with `null`. **Status:** Fixed & tested locally; **Pending Deploy**.

---

## 3. Audit Verification Coverage Summary

- **Backend Automated Verification (Post-Fix, Local):** `npx tsc -p tsconfig.json --noEmit` (0 errors), `npm run build` (exit 0), `npm test` (27/27 suites, 212/212 tests passed).
- **Frontend Automated Verification (Post-Fix, Local):** `npx tsc --noEmit` (0 errors), `npm run build` (exit 0), `vitest run --run` (6/6 test files, 33/33 tests passed).
- **Live Production HTTP/API Verification:** Executed directly against `https://inbox-ticketing-tool.vercel.app/` (commit `409ad63`).
- **Live Browser DOM / Responsive Verification:** `NOT VERIFIED` (Chrome DevTools subagent blocked by missing `DevToolsActivePort`).
- **Vercel Dashboard Environment Secret Inspection:** `NOT VERIFIED` (`BLOB_READ_WRITE_TOKEN`, production `JWT_SECRET` strength cannot be directly read from outside Vercel).

---

## 4. Final Production Readiness Assessment (20 Questions)

| # | Question | Live `409ad63` Status | Post-Local Fix Note |
| :---: | :--- | :--- | :--- |
| 1 | Is the frontend working correctly on the hosted domain? | **PARTIAL** | All SPA routes return `200 OK`, zero `localhost:4000` / secrets in bundle; however `409ad63` drops `{ data, meta }` issues, misses workspace hydration on `login()`, and shows Admin PostgreSQL card offline. Fixed locally; pending deploy. Interactive Chrome DOM checks **`NOT VERIFIED`**. |
| 2 | Is the backend working correctly on the hosted domain? | **PARTIAL** | NestJS `/api` serverless runtime is online (`83` routes mapped), `/system/health` & CRUD work; however `409ad63` lacked `SecurityMiddleware`, dropped 19/51 tickets in `reports/summary`, allowed editing completed sprints, and omitted `projectId` on issue/attachment activity. Fixed locally; pending deploy. |
| 3 | Is the production database connected and working correctly? | **YES** | Live `/api/system/health` returned `200 OK` (`database.status: "up"`, `latencyMs: 46.74`); direct Neon read-only check verified 14 tables, 23 FKs, 0 orphans, 0 plaintext passwords. (`prisma migrate status` shows `_prisma_migrations` unbaselined.) |
| 4 | Are frontend, backend and database properly integrated? | **PARTIAL** | Users, projects, auth, and notifications integrated; issues `{ data, meta }` unwrapping, enums, comments hydration, theme sync, and system health shape fixed locally (pending deploy). |
| 5 | Are all documented module features implemented? | **PARTIAL** | Backend modules & REST endpoints exist for all 8 docs (`83` mapped routes); completed sprint immutability, project-scoped activity, deleted-user JWT rejection, and issue-delete attachment cleanup were added locally (pending deploy). |
| 6 | Are all eight module documentation requirements satisfied? | **PARTIAL** | Code satisfies core behaviors after local fixes, **except** Vercel Blob persistence in prod is unresolved/unverified (`404` on historical attachments), upload cap mismatch (`25 MB` vs Vercel `4.5 MB`), `USER_MODULEe.md` is an exact duplicate, and several docs have outdated "Planned" sections. |
| 7 | Are all required API endpoints working in production? | **PARTIAL** | Core CRUD, auth, sprints, notifications, and attachments endpoints work on `409ad63`, but `reports/summary` returned incomplete counts, `activity/projects/:id` missed issue events, completed sprint `PATCH` was permitted, and historical `/attachments/:id/download` returned `404`. |
| 8 | Is authentication working correctly? | **PARTIAL** | Login, bcrypt hashing, `/auth/me`, `401` checks, and `PasswordResetToken` DB table work; `409ad63` allowed deleted-user JWTs and lacked Helmet/rate-limit middleware (both fixed locally, pending deploy). |
| 9 | Is role-based access control working correctly? | **YES** *(for tested backend roles)* | Verified across `Admin`, `Project_Manager`, `Support_Agent`, `Technical`, `Engineer`, and `QA` on live API + frontend `rbac.test.ts` (11/11). Live Chrome UI menu hiding **`NOT VERIFIED`**. |
| 10 | Is file storage working correctly? | **NO** | Historical Nov-17 attachments returned `404` on `/download`, indicating ephemeral `/tmp` loss across cold starts or missing `BLOB_READ_WRITE_TOKEN` in Vercel (`NOT VERIFIED` directly). Warm upload & `415` validation work; Vercel 4.5 MB payload limit restricts >4.5 MB uploads. |
| 11 | Are notifications working correctly? | **YES** *(API)* | Live assignment/comment notifications and self-suppression work via API & Neon (`17` rows). Live browser UI toast/drawer behavior **`NOT VERIFIED`**. |
| 12 | Is activity tracking working correctly? | **PARTIAL** | Issue & sprint events were created, but `409ad63` omitted `projectId` on issue/comment/escalation/attachment events (`GET /api/activity/projects/:id` missed them). Fixed locally; pending deploy. |
| 13 | Are project management features working correctly? | **YES** *(API)* | Project CRUD, members, stats, and cascade/relation telemetry verified via Neon & temporary `AUD` live test; UI click-through **`NOT VERIFIED`**. |
| 14 | Are sprint management features working correctly? | **PARTIAL** | Single-active-sprint rule, start, complete + rollover work on `409ad63`, but `PATCH` on `completed` sprint returned `200`. Fixed & tested locally; pending deploy. |
| 15 | Is user management working correctly? | **YES** *(API)* | User listing, creation, edits, bcrypt hashing, password change, and Admin checks verified on live API & Neon DB. |
| 16 | Is production data being stored persistently? | **PARTIAL** | **PostgreSQL data (issues, comments, sprints, users, notifications, settings):** **YES** (verified in Neon). **Uploaded attachment binaries:** **NO / NOT VERIFIED** across cold starts (Nov-17 files `404`). |
| 17 | Is production behavior consistent with localhost? | **NO** | Local workspace currently contains 9 fixes not yet deployed to Vercel (`409ad63`), and Vercel enforces serverless ephemeral `/tmp` (when `BLOB_READ_WRITE_TOKEN` is absent) plus a 4.5 MB payload cap vs localhost disk storage. |
| 18 | Have all critical and high-priority issues been resolved? | **NO** *(on live `409ad63`)* / **PARTIAL** *(overall)* | Security headers/rate-limiting, `{ data, meta }` unwrapping, `reports/summary` status drop, `IssuesService` blob cleanup, and sprint immutability are fixed **locally** (pending deploy); Vercel Blob persistence (`BLOB_READ_WRITE_TOKEN`) & 4.5 MB serverless cap require Vercel configuration/deployment. |
| 19 | Are there any remaining security or performance issues? | **YES** | **On live `409ad63`:** `SecurityMiddleware` (Helmet headers + rate limiter) is absent and deleted users' JWTs are still accepted until local fixes deploy. Local rate limiter uses in-memory sliding window per serverless instance (does not share state across concurrent Vercel lambdas). |
| 20 | Is the application ready for real production users? | **NO** | Not until: (1) local frontend & backend fixes are deployed to Vercel, (2) `BLOB_READ_WRITE_TOKEN` persistence for attachments is verified in Vercel, and (3) live browser UI rendering/workflows are verified in Chrome after deployment. |

### Verification Metrics & Coverage Summary
- **Local Post-Fix Automated Pass Rate:** **100.0%** (**212/212** backend Jest tests across 27 suites + **33/33** frontend Vitest tests across 6 files = **245/245** automated tests passed; `tsc` & builds exited 0).
- **Live Production (`409ad63`) Check Outcome Summary:** Database connectivity, SPA serving, bundle cleanliness, multi-role API RBAC, invalid MIME rejection, and temporary `AUD` CRUD/escalation/sprint/notification flows passed; **6 defect areas failed or were partial on live `409ad63`** (5 fixed locally pending deploy; 1 attachment Blob persistence unresolved/pending Vercel config).
- **Verification Coverage Gap (`NOT VERIFIED`):** Live headless Chrome UI DOM/console/responsive rendering (`DevToolsActivePort` missing) and Vercel Production dashboard env vars (`BLOB_READ_WRITE_TOKEN`, production `JWT_SECRET`) could not be directly verified from this environment.

