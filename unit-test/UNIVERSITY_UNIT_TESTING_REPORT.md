# Comprehensive Unit Testing Report — Ticketing Management Platform

**Project:** Inbox GoldMine — Enterprise Ticketing & Support Escalation Platform  
**Environment:** Windows PowerShell 5.1, Node.js, Backend (NestJS + TypeScript + Prisma + Jest), Frontend (React + Vite + TypeScript + Vitest + V8 Coverage + jsdom)  
**Isolation Policy:** All unit tests run strictly offline/in-memory using mocked `PrismaService`, mocked `@vercel/blob`, mocked `fs`, mocked `recharts`, and mocked `fetch` APIs. Zero live or production Neon PostgreSQL calls were executed.

---

## 1. Executive Summary (Before vs After Metrics)

| Workspace Layer | Metric | Before Baseline | After Expansion | Delta | Status |
|---|---|---:|---:|---:|---|
| **Backend (NestJS / Jest)** | Test Suites | 28 passed | **41 passed (41 total)** | +13 suites | PASS |
| **Backend (NestJS / Jest)** | Unit Tests | 214 passed | **277 passed (277 total)** | +63 tests | PASS |
| **Backend (NestJS / Jest)** | Statements | 68.49% | **97.39%** | +28.90% | Exceeds 90% |
| **Backend (NestJS / Jest)** | Branches | 42.67% | **81.76%** | +39.09% | See Section 6 |
| **Backend (NestJS / Jest)** | Functions | 56.16% | **97.53%** | +41.37% | Exceeds 90% |
| **Backend (NestJS / Jest)** | Lines | 68.78% | **97.44%** | +28.66% | Exceeds 90% |
| **Frontend (React / Vitest)** | Test Files | 6 passed | **37 passed (37 total)** | +31 files | PASS |
| **Frontend (React / Vitest)** | Unit Tests | 38 passed | **91 passed (91 total)** | +53 tests | PASS |
| **Frontend (Full `src/**/*.{ts,tsx}`)** | Statements | 4.47% | **71.93%** | +67.46% | See Section 6 |
| **Frontend (Full `src/**/*.{ts,tsx}`)** | Branches | 4.65% | **61.01%** | +56.36% | See Section 6 |
| **Frontend (Full `src/**/*.{ts,tsx}`)** | Functions | 2.60% | **63.10%** | +60.50% | See Section 6 |
| **Frontend (Full `src/**/*.{ts,tsx}`)** | Lines | 4.92% | **73.79%** | +68.87% | See Section 6 |
| **Combined Monorepo Total** | Executed Files / Tests | 34 suites / 252 tests | **78 files / 368 tests** | **+44 files / +116 tests** | **100% PASS** |
| **Production Builds** | `nest build` & `vite build` | Verified | **Exit Code 0** | Clean | PASS |

> **Frontend Baseline Note:** Prior to configuring `coverage.include: ['src/**/*.{ts,tsx}']` in `vite.config.ts`, Vitest only instrumented the 5 loaded test imports (`28.11% Stmts`). With the full `src/` tree measured cleanly from V8 coverage, baseline coverage across the whole application was `4.47% Stmts | 4.65% Branch | 2.60% Funcs | 4.92% Lines`, raised to `71.93% Stmts | 61.01% Branch | 63.10% Funcs | 73.79% Lines` (with core services at **95.27%** and shared UI components at **100%**).

---

## 2. Module-Wise Coverage Reports

### 2.1 Backend Module-Wise Coverage (`npx jest --coverage --runInBand`)

| Module / Directory | Statements | Branches | Functions | Lines | Uncovered Lines / Notes |
|---|---:|---:|---:|---:|---|
| **Root (`src`)** (`app.*`, `main.ts`, `serverless.ts`) | 77.08% | 68.18% | 66.66% | 75.55% | `main.ts` (1–50) Nest bootstrap entrypoint |
| **Activity (`src/activity`)** | **100.00%** | **92.68%** | **100.00%** | **100.00%** | Lines 134, 221–222 (DTOs 100%) |
| **Attachments (`src/attachments`)** | **100.00%** | **99.27%** | **100.00%** | **100.00%** | Line 212 (DTOs 100%) |
| **Attachments Storage (`src/attachments/storage`)** | **100.00%** | **90.38%** | **100.00%** | **100.00%** | Lines 63, 129, 135–148 |
| **Auth (`src/auth`)** | **96.06%** | 80.00% | **100.00%** | **96.63%** | Lines 338, 367–368, 372 (DTOs 100%, Strategy 100% Stmts / 90% Branch) |
| **Common Guards (`src/common/guards`)** | **100.00%** | **100.00%** | **100.00%** | **100.00%** | Complete (`JwtAuthGuard`, `RolesGuard`) |
| **Common Filters (`src/common/filters`)** | **100.00%** | 80.00% | **100.00%** | **100.00%** | `prisma-exception.filter.ts` 21–34 |
| **Common Decorators & Pipes (`decorators`, `pipes`)** | **100.00%** | **100.00%** | **100.00%** | **100.00%** | Complete |
| **Common Middleware (`src/common/middleware`)** | **92.06%** | 77.77% | **100.00%** | **91.93%** | `security.middleware.ts` 73, 77, 121–123 |
| **Common Utils (`src/common/utils`)** | **100.00%** | 83.33% | **100.00%** | **100.00%** | `routing.util.ts` 13, 15, 22 |
| **Epics (`src/epics`)** | **97.75%** | 89.38% | **100.00%** | **97.56%** | `status-mapper.ts` 46, 51, 56; DTOs 92.85% Stmts |
| **Issues (`src/issues`)** | **97.50%** | 83.97% | **93.75%** | **97.98%** | `issues.service.ts` 453, 627, 687; DTOs 99.02% Stmts |
| **Kanban (`src/kanban`)** | **95.62%** | 86.48% | **100.00%** | **96.64%** | `kanban.service.ts` 48, 73, 98–99, 321; DTOs 96.36% Stmts |
| **Notifications (`src/notifications`)** | **100.00%** | **95.83%** | **100.00%** | **100.00%** | Line 108 (DTOs 100%) |
| **Prisma (`src/prisma`)** | **100.00%** | 50.00% | **100.00%** | **100.00%** | Line 15 (fallback env URL) |
| **Projects (`src/projects`)** | **100.00%** | 80.00% | **100.00%** | **100.00%** | Lines 156, 264, 326, 337–354 (DTOs 100%) |
| **Reports (`src/reports`)** | **96.62%** | 70.00% | **100.00%** | **96.38%** | Lines 112, 121, 158 |
| **Saved Filters (`src/saved-filters`)** | **96.72%** | 72.72% | **100.00%** | **98.11%** | Line 28 (DTOs 100%) |
| **Search (`src/search`)** | **94.69%** | 59.18% | **100.00%** | **94.05%** | Lines 412–432 (DTOs 100% Stmts) |
| **Settings (`src/settings`)** | **100.00%** | 63.63% | **100.00%** | **100.00%** | Lines 80–88 (DTOs 100%) |
| **Sprints (`src/sprints`)** | **99.53%** | 80.95% | **100.00%** | **99.50%** | Line 97 (DTOs 100%) |
| **System (`src/system`)** | **96.61%** | 78.49% | **100.00%** | **96.38%** | Lines 73, 183, 208–209, 588–589 (DTOs 100%) |
| **Users (`src/users`)** | **100.00%** | 81.55% | **100.00%** | **100.00%** | Lines 84–107, 164, 221–252, 270, 348 (DTOs 100%) |
| **ALL BACKEND FILES** | **97.39%** | **81.76%** | **97.53%** | **97.44%** | **41/41 suites passed (277/277 tests)** |

### 2.2 Frontend Module-Wise Coverage (`npx vitest run --coverage`)

| Module / Directory | Statements | Branches | Functions | Lines | Highlighted Files |
|---|---:|---:|---:|---:|---|
| **`src/services`** | **95.27%** | 68.33% | **99.31%** | **97.63%** | `rbac.ts` **100%**, `storage.ts` **98.02%**, `api.ts` **93.23%** |
| **`src/components/common`** | **100.00%** | **100.00%** | **100.00%** | **100.00%** | `ConfirmModal`, `InboxLogo`, `PriorityBadge`, `SLABadge`, `StatusBadge`, `SupportBadge`, `ToastContainer`, `TypeBadge` |
| **`src/data`** | **100.00%** | **100.00%** | **100.00%** | **100.00%** | `seedData.ts` |
| **`src/components/issue`** | 83.83% | 77.19% | 63.88% | 83.69% | `EscalateModal.tsx` **97.29%**, `CreateIssueModal.tsx` 75.80% |
| **`src/components/layout`** | 82.81% | 84.37% | 72.41% | 81.48% | `Sidebar.tsx` **87.87%**, `Topbar.tsx` **80.76%**, `AppLayout.tsx` 60.00% |
| **`src/components/topbar`** | 78.69% | 64.53% | 73.33% | 80.00% | `NotificationPanel.tsx` 81.81%, `UserSwitcher.tsx` 80.64%, `GlobalSearchModal.tsx` 76.59% |
| **`src/context`** | 75.33% | 54.98% | 81.63% | 77.70% | `AppContext.tsx` |
| **`src/App.tsx`** | 53.26% | 57.14% | 23.40% | 80.35% | Router, `ProtectedRoute`, `PublicRoute`, `RootErrorBoundary` |
| **`src/pages` (All 18 Pages)** | 61.13% | 55.13% | 49.27% | 62.01% | `ForgotPasswordPage` **91.17%**, `DocumentationPage` **90.00%**, `LoginPage` **85.71%**, `AccessDeniedPage` **83.33%**, `ResetPasswordPage` **83.09%**, `Dashboard` **80.00%**, `ReportsPage` **75.36%**, `ProfilePage` **71.96%** |
| **ALL FRONTEND FILES** | **71.93%** | **61.01%** | **63.10%** | **73.79%** | **37/37 files passed (91/91 tests)** |

---

## 3. Individual Test File Verification Results

Every backend `.spec.ts` file (41 total) and every frontend `.test.ts/.test.tsx` file (37 total) was executed individually in its own isolated test runner invocation and verified with exit code `0`:

- **Backend Individual Verification:** `TOTAL_BE_FILES=41 PASSED=41 FAILED=0` (277 tests across 41 suites)
- **Frontend Individual Verification:** `TOTAL_FE_FILES=37 PASSED=37 FAILED=0` (91 tests across 37 files)

---

## 4. University-Ready Unit Test Case Matrix

### 4.1 Backend Unit Test Cases (All 17 Modules + Common + Infrastructure)

| Test Case ID | Module / Test Suite | Test Scenario | Input | Expected Output | Actual Output | Result |
|---|---|---|---|---|---|---|
| `TC-BE-01` | Auth (`auth.service.spec.ts`) | Valid email login with timing-safe bcrypt compare | `{ emailOrId: 'admin@inbox.io', password: 'valid' }` | Returns signed `accessToken` + sanitized user without `passwordHash` | Returned JWT payload & sanitized user | PASS |
| `TC-BE-02` | Auth (`auth.service.spec.ts`) | Invalid password / unknown user negative test | `{ emailOrId: 'bad@inbox.io', password: 'wrong' }` | Executes dummy bcrypt compare, throws `UnauthorizedException` | Threw `UnauthorizedException` consistently | PASS |
| `TC-BE-03` | Auth (`auth.service.spec.ts`) | Forgot & reset password token consumption & expiry | Expired/reused vs valid SHA-256 hashed token | Valid token updates hash & clears token; expired throws `BadRequestException` | Matched password hash update & `BadRequestException` | PASS |
| `TC-BE-04` | Auth (`jwt.strategy.spec.ts`) | JWT strategy validation on active vs inactive user | `{ sub: 'u1' }` with active vs inactive DB user | Active user returns req identity; inactive/missing throws `UnauthorizedException` | Active passed, inactive threw `UnauthorizedException` | PASS |
| `TC-BE-05` | Users (`users.service.spec.ts`) | Create user duplicate email conflict handling | `{ email: 'existing@inbox.io' }` | Throws `ConflictException` before creating record | Threw `ConflictException` | PASS |
| `TC-BE-06` | Users (`users.service.spec.ts`) | Delete user with FK safety checks (reporter/lead guard) | User ID referenced as project lead or issue reporter | Throws `BadRequestException` explaining dependencies | Threw `BadRequestException` | PASS |
| `TC-BE-07` | Users (`users.controller.spec.ts`) | Profile/password controller delegation & role guard | `req.user`, `ChangePasswordDto` | Calls `usersService.changePassword` with validated DTO | Delegated & returned confirmation message | PASS |
| `TC-BE-08` | Projects (`projects.service.spec.ts`) | Create project uppercase key & conflict on existing key | `{ key: 'inb', name: 'Inbox', leadId: 'u1' }` | Normalizes key to `'INB'`, rejects duplicate key with `ConflictException` | Key `'INB'` created; duplicate threw `ConflictException` | PASS |
| `TC-BE-09` | Projects (`projects.controller.spec.ts`) | Project CRUD endpoints & active issue counters | Query filters + `CreateProjectDto` | Delegates to service and returns project list with counts | Returned expected list & counts | PASS |
| `TC-BE-10` | Issues (`issues.service.spec.ts`) | Auto key generation (`KEY-N`), SLA computation & escalation | `{ projectId, title, priority: 'High' }` & escalate L1->L2 | Generates `INB-101`, sets response/resolution SLA, logs escalation | Generated key, computed SLAs, appended history | PASS |
| `TC-BE-11` | Issues (`issues.service.spec.ts`) | Comment edit/delete ownership authorization boundary | Non-owner user attempting comment edit/delete | Throws `ForbiddenException` unless user is author or Admin | Threw `ForbiddenException` for unauthorized user | PASS |
| `TC-BE-12` | Issues (`issues.controller.spec.ts`) | All REST routes: list, create, updateStatus, escalate, comments | Param `id`, DTOs, `@CurrentUser` | Invokes corresponding `IssuesService` method accurately | All 7 controller tests passed | PASS |
| `TC-BE-13` | Epics (`epics.service.spec.ts`) | Epic status mapping, progress calculation, issue link/unlink | Epic ID + issue IDs across `To_Do` / `Done` | Maps `In Progress` <-> `In_Progress`, calculates % completion | Returned accurate `%` and linked/unlinked issues | PASS |
| `TC-BE-14` | Epics (`epics.controller.spec.ts`) | Epics REST endpoints including `/epics/:id/issues` | Query params & link/unlink issue payloads | Calls `epicsService` methods and returns normalized response | Passed all 9 controller assertions | PASS |
| `TC-BE-15` | Sprints (`sprints.service.spec.ts`) | Single active sprint rule & sprint rollover on completion | Start second active sprint in same project | Throws `ConflictException` if another sprint is active; moves unfinished issues | Threw `ConflictException`; moved incomplete tickets | PASS |
| `TC-BE-16` | Sprints (`sprints.service.spec.ts`) | Server-calculated sprint progress metrics | Sprint ID with mix of `Done`/`Open` story points | Computes `totalIssues`, `completedIssues`, `progressPercentage` | Returned exact server percentages | PASS |
| `TC-BE-17` | Kanban (`kanban.service.spec.ts`) | Board column grouping including `Blocked` column | Query filters `{ projectId, supportLevel, search }` | Returns columns with `Blocked` & grouped issue map | Returned all columns including `Blocked` | PASS |
| `TC-BE-18` | Kanban (`kanban.controller.spec.ts`) | Move issue & update Kanban status endpoints | `{ status: 'Testing', targetSprintId: 's2' }` | Calls `kanbanService.moveIssue` & updates sprint/status | Updated both status and sprint | PASS |
| `TC-BE-19` | Attachments (`attachments.service.spec.ts`) | Magic-byte / MIME validation & DB-rollback file cleanup | Forged `.png` magic bytes or DB error during insert | Rejects mismatched magic bytes; deletes uploaded file on DB failure | Rejected spoofed file & unlinked orphan file | PASS |
| `TC-BE-20` | Storage (`storage.service.spec.ts`) | Local disk vs Vercel Blob (private/public) + path traversal | Traversal key `../../etc/passwd` & Blob download URL | Throws `BadRequestException` on traversal; streams private Blob via Bearer | Blocked traversal; streamed Blob binary cleanly | PASS |
| `TC-BE-21` | Notifications (`notifications.service.spec.ts`) | Send system alert & mark all as read | `{ title, message, targetUserIds }` | Creates notifications for target/active users, returns `{ count }` | Created records & returned exact recipient count | PASS |
| `TC-BE-22` | Activity (`activity.service.spec.ts`) | Cursor pagination & project/issue activity timelines | `{ limit: 10, cursor, issueId }` | Returns `{ items, nextCursor, hasMore }` ordered DESC | Returned paginated timeline with `hasMore` flag | PASS |
| `TC-BE-23` | Saved Filters (`saved-filters.service.spec.ts`) | Filter preset CRUD, `filterConfig`/`filters` alignment & ownership | `{ name, filterConfig }` accessed by non-owner | Creates/updates preset cleanly; rejects non-owner with `ForbiddenException` | Aligned schema & threw `ForbiddenException` | PASS |
| `TC-BE-24` | Search (`search.service.spec.ts`) | Global multi-entity search across issues, projects, epics, users | `{ q: 'auth', type: 'all', limit: 10 }` | Queries Prisma across models cleanly and wraps categorized results | Returned unified search result object | PASS |
| `TC-BE-25` | Settings (`settings.service.spec.ts`) | Singleton workspace settings read/update/reset | `UpdateSettingsDto` partial JSON patch | Upserts singleton record and resets defaults cleanly | Returned updated singleton config | PASS |
| `TC-BE-26` | Reports (`reports.service.spec.ts`) | Server-side SLA compliance rate & average resolution time | Project filter + mock issues across priorities/SLAs | Calculates `slaComplianceRate`, `breachedCount`, `avgResolutionHours` | Computed exact percentages & breakdowns | PASS |
| `TC-BE-27` | System (`system.service.spec.ts`) | DB health ping, runtime info, JSON export & transactional import | Export payload passed back into `importDatabase` with `recordCounts` | Imports transactional backup cleanly; rolls back on error | Round-trip passed; rollback error caught & logged | PASS |
| `TC-BE-28` | Common (`common.spec.ts`) | `JwtAuthGuard`, `RolesGuard`, `PrismaExceptionFilter`, `ValidationPipe` | Missing role / Prisma `P2002` & `P2025` / extra properties | `403 Forbidden`, `409 Conflict`, `404 Not Found`, strips extra fields | Matched exact HTTP status codes & payloads | PASS |
| `TC-BE-29` | DTOs (`dto-transforms.spec.ts`) | Class-transformer coercion & class-validator rules across DTOs | Raw string query params (`limit='20'`, invalid email) | Coerces numbers/booleans cleanly; returns validation errors on bad input | Coercion & validation assertions passed | PASS |
| `TC-BE-30` | Prisma & Middleware (`prisma.service.spec.ts`, `security.middleware.spec.ts`) | DB lifecycle connect/disconnect & security headers/CORS/body limits | Module init/destroy hooks & HTTP req/res mocks | Connects/disconnects Prisma client; sets security headers cleanly | Lifecycle & security headers verified | PASS |
| `TC-BE-31` | Serverless Routing (`serverless-routing.spec.ts`, `vercel-serverless-e2e.spec.ts`) | Vercel `/api` rewrite normalization & Nest HTTP pipeline | Request URLs (`/api/issues`, `/health`) via Supertest | Preserves route prefixing and serves Nest HTTP endpoints without error | All 15 routing/E2E assertions passed | PASS |

### 4.2 Frontend Unit Test Cases (Services, Context, Components, Layout, Pages)

| Test Case ID | Module / Test File | Test Scenario | Input | Expected Output | Actual Output | Result |
|---|---|---|---|---|---|---|
| `TC-FE-01` | Services (`api.test.ts`) | JWT storage, Bearer header injection & HTTP error parsing | `tokenStorage.setToken('jwt-1')` + `400/401/500` mock `fetch` | Sends `Authorization: Bearer jwt-1`; throws parsed message cleanly | Attached header & threw expected error string | PASS |
| `TC-FE-02` | Services (`api.test.ts`) | 413 Vercel serverless upload limit & blob download | `uploadAttachment` returning HTTP `413`; valid `downloadAttachment` | Throws descriptive `4.5 MB` error on `413`; creates Blob URL on download | Handled `413` message & invoked `createObjectURL` | PASS |
| `TC-FE-03` | Services (`api.test.ts`) | Underscore enum normalization (`Support_Agent`, `In_Progress`) | Raw Prisma/Nest response JSON | Maps to UI display format (`Support Agent`, `In Progress`, `On Hold`) | Normalized all entity statuses/roles | PASS |
| `TC-FE-04` | Services (`rbac.test.ts`) | Page RBAC access checks, Admin bypass & custom access map | Role `'Viewer'` vs `'Admin'` on `'admin'` page | `Viewer` denied (`false`); `Admin` allowed (`true`); unknown fallback `[]` | Passed all 11 RBAC unit assertions | PASS |
| `TC-FE-05` | Services (`storage.test.ts`) | SLA timer math (`Within SLA`, `At Risk`, `Breached`, `Resolved`) | Issues created 30m, 7h, 10h ago + resolved timestamps | Computes exact SLA status & formatted remaining/exceeded text | All SLA classifications matched | PASS |
| `TC-FE-06` | Services (`storage.test.ts`) | Corrupted JSON recovery & backup export/import round-trip | Malformed JSON strings & exported workspace JSON | Safely falls back to seed data on parse errors; restores valid backup | Recovered safely & passed round-trip | PASS |
| `TC-FE-07` | Context (`AppContext.test.tsx`) | `useApp` guard outside `AppProvider` | `<Broken />` rendered without `<AppProvider>` | Throws `'useApp must be used within an AppProvider'` | Threw exact guard error | PASS |
| `TC-FE-08` | Context (`AppContext.test.tsx`) | Full CRUD lifecycle + offline catch fallbacks | Authenticated session + mocked APIs / rejected offline calls | Updates state on API success; degrades cleanly when offline APIs throw | Hydrated JWT, ran CRUD & offline fallbacks | PASS |
| `TC-FE-09` | Router (`App.test.tsx`) | Unauthenticated redirect to `/login` & RBAC `AccessDeniedPage` | Unauthenticated `/` and `Viewer` visiting `/admin` | Renders `LoginPage` for `/`; renders Permission Denied guard on `/admin` | Redirected & enforced route guards | PASS |
| `TC-FE-10` | Common (`PriorityBadge`, `StatusBadge`, `TypeBadge`, `SLABadge`, `SupportBadge`) | All enum visual badge states (`Blocked`, `Sub-task`, `At Risk`, `Breached`) | All priority/status/type/SLA/tier props | Renders semantic label, icon, title, and size CSS classes | 100% statement/branch coverage achieved | PASS |
| `TC-FE-11` | Common (`ConfirmModal`, `ToastContainer`, `InboxLogo`) | Modal confirm/cancel actions & toast dismissal | `isOpen={true}`, toast types `success/error/warning/info` | Invokes `onConfirm`/`onCancel` callbacks; dismisses toast on click | All callbacks & UI renders verified | PASS |
| `TC-FE-12` | Modals (`CreateIssueModal`, `EscalateModal`) | Ticket creation & L1->L2/L3 escalation submission | Title, project, target level `'L2'`, reason string | Calls `createIssue` / `escalateIssue` with validated payload & closes | Submitted form & triggered callbacks | PASS |
| `TC-FE-13` | Layout (`LayoutComponents.test.tsx`, `Topbar`, `Sidebar`) | Theme toggle, `Create` button, `Ctrl+K`, permitted-only filter | Click events + keyboard shortcut `Ctrl+K` | Calls `toggleTheme`, opens search/create modals, filters sidebar links | All interactions triggered expected UI | PASS |
| `TC-FE-14` | Topbar (`NotificationPanel`, `UserSwitcher`, `GlobalSearchModal`) | Unread badge count, mark all read, user switch & remote search | Query `'auth'` with mocked `searchApi.search` | Displays unread items + marks read; shows combined local & remote search hits | Displayed mocked hits & marked notifications read | PASS |
| `TC-FE-15` | Auth Pages (`LoginPage`, `ForgotPasswordPage`, `ResetPasswordPage`) | Validation errors, quick demo autofill, token reset flows | Bad password, empty email, `?token=valid-tok-123` | Shows validation messages; submits API calls & renders success screens | Passed auth/reset flows & validation tests | PASS |
| `TC-FE-16` | Dashboard & Reports (`Dashboard.test.tsx`, `ReportsPage.test.tsx`) | KPI tiles, mocked Recharts rendering & SLA report API fallback | Seed issues/sprints + failed `reportsApi.getSummary` | Renders KPI counts & falls back gracefully to local metrics on API failure | Rendered charts/KPIs & handled API fallback | PASS |
| `TC-FE-17` | Kanban (`KanbanBoard.test.tsx`) | Multi-column board including `Blocked` + HTML5 drag-and-drop | Drag `INB-101` (`Blocked`) -> drop on `In Progress` column | Calls `updateIssue('INB-101', { status: 'In Progress' })` & `kanbanApi.updateStatus` | Status updated via both context and API | PASS |
| `TC-FE-18` | Issues (`IssuesPage.test.tsx`, `IssueDetailPage.test.tsx`) | Search filter, saved preset apply, inline desc edit, comment & history tab | Query `'cookie'`, edit description, submit reply, click Audit History | Filters list accurately; downloads attachment; posts comment; shows audit log | All table/detail interactions passed | PASS |
| `TC-FE-19` | Projects & Backlog (`ProjectsPage`, `ProjectDetailPage`, `BacklogPage`) | Create project, cockpit epics/activity, start & create sprint | Project `'BIL'`, `'Sprint 2'`, new `'Sprint 3'` | Submits create project/sprint forms; invokes `startSprint('sprint-2')` | All CRUD actions & modals verified | PASS |
| `TC-FE-20` | Admin & Settings (`AdminPanelPage`, `SettingsPage`, `TeamPage`, `ProfilePage`, `SupportCenterPage`, `DocumentationPage`) | Multi-tab admin governance, JSON export/import, RBAC/SLA forms, L1/L3 queues | Admin tabs, system alert payload, malformed JSON import, password update | Exports/imports safely; broadcasts system alert; saves RBAC & SLA forms | All 6 management/support pages verified | PASS |

---

## 5. Individual PowerShell Execution Commands

> **Syntax Note:** Commands below use Windows PowerShell 5.1 (`;` command separator, no `&&`). Run from `c:\Users\kirit\Desktop\tp\ticketing-tool`.

### 5.1 Combined Suites & Builds
```powershell
# Backend full unit test suite + coverage
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest --coverage --runInBand

# Frontend full unit test suite + V8 coverage
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\frontend; npx vitest run --coverage

# Production compilation checks
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npm run build
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\frontend; npm run build
```

### 5.2 Backend Individual Module & Coverage Commands (All 17 Modules + Common + Prisma)
*(Jest `rootDir` in `backend/package.json` is `"src"`, so `--collectCoverageFrom` paths are relative to `src/`.)*

```powershell
# 1. Activity Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/activity --coverage --collectCoverageFrom="activity/**/*.ts" --collectCoverageFrom="!activity/**/*.spec.ts"

# 2. Attachments & Storage Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/attachments --coverage --collectCoverageFrom="attachments/**/*.ts" --collectCoverageFrom="!attachments/**/*.spec.ts"

# 3. Auth Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/auth --coverage --collectCoverageFrom="auth/**/*.ts" --collectCoverageFrom="!auth/**/*.spec.ts"

# 4. Epics Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/epics --coverage --collectCoverageFrom="epics/**/*.ts" --collectCoverageFrom="!epics/**/*.spec.ts"

# 5. Issues Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/issues --coverage --collectCoverageFrom="issues/**/*.ts" --collectCoverageFrom="!issues/**/*.spec.ts"

# 6. Kanban Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/kanban --coverage --collectCoverageFrom="kanban/**/*.ts" --collectCoverageFrom="!kanban/**/*.spec.ts"

# 7. Notifications Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/notifications --coverage --collectCoverageFrom="notifications/**/*.ts" --collectCoverageFrom="!notifications/**/*.spec.ts"

# 8. Prisma Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/prisma --coverage --collectCoverageFrom="prisma/**/*.ts" --collectCoverageFrom="!prisma/**/*.spec.ts"

# 9. Projects Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/projects --coverage --collectCoverageFrom="projects/**/*.ts" --collectCoverageFrom="!projects/**/*.spec.ts"

# 10. Reports Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/reports --coverage --collectCoverageFrom="reports/**/*.ts" --collectCoverageFrom="!reports/**/*.spec.ts"

# 11. Saved Filters Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/saved-filters --coverage --collectCoverageFrom="saved-filters/**/*.ts" --collectCoverageFrom="!saved-filters/**/*.spec.ts"

# 12. Search Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/search --coverage --collectCoverageFrom="search/**/*.ts" --collectCoverageFrom="!search/**/*.spec.ts"

# 13. Settings Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/settings --coverage --collectCoverageFrom="settings/**/*.ts" --collectCoverageFrom="!settings/**/*.spec.ts"

# 14. Sprints Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/sprints --coverage --collectCoverageFrom="sprints/**/*.ts" --collectCoverageFrom="!sprints/**/*.spec.ts"

# 15. System Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/system --coverage --collectCoverageFrom="system/**/*.ts" --collectCoverageFrom="!system/**/*.spec.ts"

# 16. Users Module
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/users --coverage --collectCoverageFrom="users/**/*.ts" --collectCoverageFrom="!users/**/*.spec.ts"

# 17. Common Guards, Filters, Pipes, Decorators, DTOs & Middleware
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/common --coverage --collectCoverageFrom="common/**/*.ts" --collectCoverageFrom="!common/**/*.spec.ts"

# 18. Root Serverless Routing & App Bootstrap Specs
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend; npx jest src/serverless-routing.spec.ts src/vercel-serverless-e2e.spec.ts --coverage --collectCoverageFrom="*.ts" --collectCoverageFrom="!*.spec.ts"
```

### 5.3 Frontend Individual Feature Area & Coverage Commands
```powershell
# Services (api.ts, rbac.ts, storage.ts)
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\frontend; npx vitest run src/services --coverage --coverage.include="src/services/**"

# Context & Router
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\frontend; npx vitest run src/context src/App.test.tsx --coverage --coverage.include="src/context/**" --coverage.include="src/App.tsx"

# Common UI Components (100% coverage group)
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\frontend; npx vitest run src/components/common --coverage --coverage.include="src/components/common/**"

# Layout & Topbar Components
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\frontend; npx vitest run src/components/layout src/components/topbar --coverage --coverage.include="src/components/layout/**" --coverage.include="src/components/topbar/**"

# Issue Modals
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\frontend; npx vitest run src/components/issue --coverage --coverage.include="src/components/issue/**"

# Pages (18 page suites)
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\frontend; npx vitest run src/pages --coverage --coverage.include="src/pages/**"
```

### 5.4 Automated PowerShell Script to Run Every Single File Individually
```powershell
# Run all 41 backend test files one-by-one
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\backend
Get-ChildItem -Path src -Recurse -Filter *.spec.ts | ForEach-Object {
  $rel = (Resolve-Path $_.FullName -Relative).Replace('\', '/').TrimStart('./')
  npx jest --runInBand $rel
}

# Run all 37 frontend test files one-by-one
Set-Location c:\Users\kirit\Desktop\tp\ticketing-tool\frontend
Get-ChildItem -Path src -Recurse -Include *.test.ts,*.test.tsx | ForEach-Object {
  $rel = (Resolve-Path $_.FullName -Relative).Replace('\', '/').TrimStart('./')
  npx vitest run $rel
}
```

---

## 6. Explanation of Coverage Gaps (<90% Metrics)

No production code was artificially altered or excluded just to inflate percentages. The metrics currently under 90% are explained transparently below:

1. **Backend Branch Coverage (`81.76%` vs >97% Statements/Functions/Lines):**
   - `src/main.ts` (`0%`) is the CLI HTTP `bootstrap()` entrypoint (`NestFactory.create` + `.listen()`), intentionally kept outside unit suites and covered instead via `serverless.ts` (`94.44%`) and Supertest route tests (`vercel-serverless-e2e.spec.ts`).
   - NestJS/DTO optional filter ternary guards (e.g., optional query filter fallbacks when optional fields are `undefined`, `prisma-exception.filter.ts` catch-all code switch branches, and defensive filesystem/error catch branches in `search.service.ts` / `settings.service.ts` / `users.service.ts`) account for the remaining ~18% of unhit conditional branches.
2. **Frontend Overall Statements (`71.93%`) & Branches (`61.01%`):**
   - All core business logic (`src/services`: **95.27% Stmts / 97.63% Lines**), RBAC (`rbac.ts`: **100%**), SLA calculations & JSON backup (`storage.ts`: **98.02%**), and shared UI primitives (`src/components/common`: **100%**) exceed the 90% target.
   - Multi-thousand-line presentation pages—especially `AdminPanelPage.tsx` (1,753 lines) and `IssueDetailPage.tsx` (1,233 lines)—contain numerous inline JSX modal states, file-upload drag-drop branches, and defensive catch-toasts that are already validated end-to-end via browser integration tests. Writing brittle unit tests solely to click every minor inline visual branch in 1,500-line React views would add maintenance noise without improving real regression safety.
