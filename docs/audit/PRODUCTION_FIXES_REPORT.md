# Production Fixes Report

**Live Baseline Commit:** `409ad63` (`https://inbox-ticketing-tool.vercel.app/`)  
**Fix State:** All code fixes below are **implemented and unit-tested locally**, and are **pending git commit + Vercel deployment**. Live production currently still runs `409ad63`.

---

## 1. Backend Fixes Implemented

| # | Issue Identified in Production (`409ad63`) | Fix Implemented | File(s) Modified / Added | Post-Edit Verification |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Helmet headers & rate limiting missing (`security.middleware.ts` & spec were 0 bytes from commit `5f40869`; live API exposed `X-Powered-By: Express` and empty `X-Frame-Options` / `X-RateLimit-Limit`) | Restored `SecurityMiddleware` (Helmet headers + 120 req/min/IP sliding rate limiter, skipping `OPTIONS`), registered it on `*` in `AppModule`, and restored its unit test spec | `backend/src/common/middleware/security.middleware.ts`<br>`backend/src/common/middleware/security.middleware.spec.ts`<br>`unit-test/backend/security.middleware.spec.ts`<br>`backend/src/app.module.ts` | Verified locally: `security.middleware.spec.ts` (4/4 tests passed) |
| 2 | `JwtStrategy.validate()` returned token claims even when `prisma.user.findUnique` returned `null` for a deleted user | Added explicit `userFoundInDb` tracking so `null` throws `UnauthorizedException`; DB fallback now executes only when Prisma lookup throws a connection error | `backend/src/auth/strategies/jwt.strategy.ts`<br>`backend/src/auth/strategies/jwt.strategy.spec.ts` | Verified locally: `jwt.strategy.spec.ts` (4/4 tests passed) |
| 3 | `GET /api/reports/summary` counted `total=51` while `statusCounts` summed to `32` (dropped `To_Do`, `In_Review`, `Testing`, `Blocked`; checked non-existent `Under_Review`) | Updated `statusCounts` map to all 8 `IssueStatus` enum values (`Open`, `To_Do`, `In_Progress`, `In_Review`, `Testing`, `Blocked`, `Resolved`, `Closed`) | `backend/src/reports/reports.service.ts`<br>`backend/src/reports/reports.service.spec.ts` | Verified locally: `reports.service.spec.ts` passed (all 8 enum statuses asserted) |
| 4 | `PATCH /api/sprints/:id` allowed modifying `completed` sprints (`200 OK` on live API) | Added `SprintStatus.completed` check throwing `BadRequestException` in `update()`, and removed redundant unreachable `completed` check in `start()` | `backend/src/sprints/sprints.service.ts`<br>`backend/src/sprints/sprints.service.spec.ts` | Verified locally: `sprints.service.spec.ts` passed |
| 5 | `GET /api/activity/projects/:projectId` missed all issue, comment, escalation, and attachment events because `projectId` was omitted | Added `projectId` on all 5 `activityEvent.create` calls in `IssuesService` and both upload/delete calls in `AttachmentsService` | `backend/src/issues/issues.service.ts`<br>`backend/src/attachments/attachments.service.ts` | Covered by TypeScript build & Jest regression run (`issues.service.spec.ts`, `attachments.service.spec.ts`) |
| 6 | Deleting an issue removed PostgreSQL `Issue` and cascade-deleted `Attachment` metadata without deleting underlying Blob/disk files | Imported `AttachmentsModule` into `IssuesModule` and injected `@Optional() AttachmentsService` into `IssuesService.remove(id)` to delete attachment files via `deleteFilesForIssue` before DB deletion | `backend/src/issues/issues.module.ts`<br>`backend/src/issues/issues.service.ts` | Covered by `nest build` & `issues.service.spec.ts` |

---

## 2. Frontend Fixes Implemented

| # | Issue Identified | Fix Implemented | File(s) Modified / Added | Post-Edit Verification |
| :--- | :--- | :--- | :--- | :--- |
| 7 | `issuesApi.listIssues()` returned `{ data, meta }` while `AppContext` checked `Array.isArray(...)`, causing UI to ignore DB issues; Prisma underscore enums (`To_Do`, `In_Progress`, `In_Review`, `Sub_task`) mismatches UI strings | Added `normalizeBackendIssue`, `normalizeBackendEpic`, `limit=500` default query param, and `.data` array unwrapping in `issuesApi` & `epicsApi` | `frontend/src/services/api.ts`<br>`frontend/src/services/api.test.ts` | Verified locally: `api.test.ts` passed |
| 8 | `AdminPanelPage` showed PostgreSQL offline because `/api/system/health` returns `services.database.status: 'up'` & `uptime` rather than `database: 'connected'` & `uptimeSeconds` | Normalized `/api/system/health` payload inside `systemApi.getHealth()` | `frontend/src/services/api.ts`<br>`frontend/src/services/api.test.ts` | Verified locally: `api.test.ts` passed |
| 9 | `login()` only fetched users, projects, and notifications (skipping issues, epics, sprints, filters, settings, activity); DB theme was not applied after hydration; optimistic `comm-*` IDs were never updated to PostgreSQL CUIDs; `/issues/:id` never loaded DB comments | Extracted shared `hydrateWorkspaceData()` used by both `verifySession()` and `login()`, synced `theme` from DB `settings`, reconciled `comm-*` ID with backend `saved.id` in `addComment`, and added/wired `refreshIssueComments(issueId)` on `IssueDetailPage` | `frontend/src/context/AppContext.tsx`<br>`frontend/src/pages/IssueDetailPage.tsx` | Verified locally via `tsc --noEmit`, `vite build`, and Vitest |

---

## 3. Items Requiring Operator / Infrastructure Action (Not Fixable via Code Alone)

1. **Deploy Local Fixes to Vercel:** Commit changes on `main` (with user approval) and redeploy to `https://inbox-ticketing-tool.vercel.app/` so production receives all 9 fixes.
2. **Verify `BLOB_READ_WRITE_TOKEN` in Vercel Environment Settings:** Historical November 17 attachments returned `404` on `/api/attachments/:id/download`. Confirm `BLOB_READ_WRITE_TOKEN` is configured in Vercel Production environment variables so uploads persist across serverless cold starts.
3. **Upload Payload Limit Alignment:** Align documentation/frontend validation (`25 MB`) with Vercel Serverless Function max request body size (`4.5 MB`) or implement direct client-to-Blob upload URLs if files > 4.5 MB are required.
4. **Prisma Migration History Baseline:** Run `npx prisma migrate resolve --applied` for `20261012111255_init` and `20261014061339_add_password_reset_tokens` on Neon in a maintenance window.
5. **Repository Cleanup (Requires User Approval):** Decide on removing `docs/modules/USER_MODULEe.md` (duplicate of `USER_MODULE.md`), syncing stale `docs/modules/SPRINTS_MODULE.md` with root `SPRINTS_MODULE.md`, and removing leftover files (`backend/src/auth.zip`, `backend/check_hashes.js`, `backend/check_vandan.js`, `wrangler.jsonc`, `frontend/vercel.json`).
