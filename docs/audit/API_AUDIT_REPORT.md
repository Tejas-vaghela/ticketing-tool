# API Audit Report

**Backend Framework:** NestJS 10.4 + Express + Class-Validator  
**Global Prefix:** `/api` (`backend/src/main.ts`, `backend/src/serverless.ts`)  
**Total Mapped Routes (Observed via NestJS `RouterExplorer`):** **83 endpoints across 16 controllers**

---

## 1. Complete Backend Endpoint Inventory & Verification Status

### AppController (`/api`) — 2 Routes
| Method | Route | Auth / Roles | Live Prod / Test Status |
| :--- | :--- | :--- | :--- |
| `GET` | `/api` | Public | Mapped; verified in serverless routing suite |
| `GET` | `/api/health` | Public | Mapped; verified in serverless routing suite |

### AuthController (`/api/auth`) — 5 Routes
| Method | Route | Auth / Roles | Findings |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Public | Live `200`; verifies bcrypt password & returns JWT + user |
| `GET` | `/api/auth/me` | JWT | Live `200` valid token / `401` unauth; `JwtStrategy` fixed locally for deleted users |
| `POST` | `/api/auth/logout` | JWT | Mapped & tested |
| `POST` | `/api/auth/forgot-password` | Public | Mapped; backed by `PasswordResetToken` table (`1` row observed in Neon) |
| `POST` | `/api/auth/reset-password` | Public | Mapped & tested |

### UsersController (`/api/users`) — 6 Routes
| Method | Route | Auth / Roles | Findings |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users` | JWT | Live `200`; strips `password` hashes |
| `GET` | `/api/users/:id` | JWT | Mapped & tested |
| `POST` | `/api/users` | JWT + Admin RBAC | Verified; hashes password with bcrypt |
| `PATCH` | `/api/users/:id` | JWT + Admin / Self | Verified |
| `DELETE` | `/api/users/:id` | JWT + Admin | Verified |
| `PATCH` | `/api/users/:id/password` | JWT | Verified |

### ProjectsController (`/api/projects`) — 5 Routes
| Method | Route | Auth / Roles | Findings |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/projects` | JWT | Live `200` |
| `GET` | `/api/projects/:id` | JWT | Live `200` |
| `POST` | `/api/projects` | JWT + Admin / Project_Manager | Verified with temporary `AUD` project |
| `PATCH` | `/api/projects/:id` | JWT + Admin / Project_Manager | Verified |
| `DELETE` | `/api/projects/:id` | JWT + Admin | Verified cleanup of temporary `AUD` project |

### IssuesController (`/api/issues`) — 11 Routes
| Method | Route | Auth / Roles | Findings |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/issues` | JWT | Verified; previously omitted `projectId` on `ActivityEvent` (fixed locally) |
| `GET` | `/api/issues` | JWT | Returns `{ data, meta }`; frontend previously failed to unwrap `.data` (fixed locally) |
| `GET` | `/api/issues/:id` | JWT | Live `200`; returns Prisma enum names |
| `PATCH` | `/api/issues/:id` | JWT | Verified; `projectId` activity logging fixed locally |
| `PATCH` | `/api/issues/:id/status` | JWT | Verified; `projectId` activity logging fixed locally |
| `POST` | `/api/issues/:id/escalate` | JWT | Verified transactional escalation; `projectId` activity logging fixed locally |
| `GET` | `/api/issues/:id/comments` | JWT | Works in API; frontend previously never hydrated comments on `/issues/:id` (fixed locally) |
| `POST` | `/api/issues/:id/comments` | JWT | Works in API; frontend previously left temp `comm-*` ID (fixed locally) |
| `PATCH` | `/api/issues/:id/comments/:commentId` | JWT | Mapped & verified |
| `DELETE` | `/api/issues/:id/comments/:commentId` | JWT | Mapped & verified |
| `DELETE` | `/api/issues/:id` | JWT + Admin / PM | Previously orphaned attachment files on disk/Blob (cleanup added locally via `AttachmentsService.deleteFilesForIssue`) |

### AttachmentsController (`/api`) — 5 Routes
| Method | Route | Auth / Roles | Findings |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/issues/:issueId/attachments` | JWT | Live warm `.txt` upload `201`; `.exe`/`.svg`/spoofed `.png` rejected `415`; `projectId` on activity event fixed locally |
| `GET` | `/api/issues/:issueId/attachments` | JWT | Live `200` |
| `GET` | `/api/attachments/:id` | JWT | Mapped & unit-tested |
| `GET` | `/api/attachments/:id/download` | JWT | Live Nov-17 attachments returned `404`; warm fresh upload returned `200` |
| `DELETE` | `/api/issues/:issueId/attachments/:attachmentId` | JWT + Admin / Project_Manager | Verified; `projectId` on activity event fixed locally |

### SprintsController (`/api/sprints`) — 10 Routes
| Method | Route | Auth / Roles | Findings |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/sprints` | JWT + Admin / PM | Verified |
| `GET` | `/api/sprints` | JWT | Live `200` |
| `GET` | `/api/sprints/:id` | JWT | Verified |
| `GET` | `/api/sprints/:id/issues` | JWT | Verified |
| `GET` | `/api/sprints/:id/progress` | JWT | Mapped |
| `PATCH` | `/api/sprints/:id` | JWT + Admin / PM | **Live `409ad63` allowed editing `completed` sprint (`200`)**; blocked with `400` locally |
| `POST` | `/api/sprints/:id/start` | JWT + Admin / PM | Verified single-active-sprint rule |
| `POST` | `/api/sprints/:id/complete` | JWT + Admin / PM | Verified rollover of unresolved tickets |
| `PATCH` | `/api/sprints/:id/complete` | JWT + Admin / PM | Compatibility alias mapped |
| `DELETE` | `/api/sprints/:id` | JWT + Admin / PM | Verified |

### ActivityController (`/api`) — 5 Routes
| Method | Route | Auth / Roles | Findings |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/activity` | JWT | Live `200` |
| `GET` | `/api/activity/issues/:issueId` | JWT | Live `200` |
| `GET` | `/api/issues/:issueId/activity` | JWT | Compatibility alias mapped |
| `GET` | `/api/activity/projects/:projectId` | JWT | Live `409ad63` returned only sprint events (fixed locally in `IssuesService` & `AttachmentsService`) |
| `GET` | `/api/projects/:projectId/activity` | JWT | Compatibility alias mapped |

### NotificationsController (`/api/notifications`) — 5 Routes
- `GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/mark-all-read`, `POST /api/notifications/system-alert` — all operational and verified.

### EpicsController (`/api/epics`) — 8 Routes
- `POST /api/epics`, `GET /api/epics`, `GET /api/epics/:id`, `GET /api/epics/:id/issues`, `PATCH /api/epics/:id`, `DELETE /api/epics/:id`, `POST /api/epics/:id/issues/:issueId`, `DELETE /api/epics/:id/issues/:issueId` — all mapped; frontend enum normalization added locally.

### KanbanController (`/api/kanban`) — 5 Routes
- `GET /api/kanban/columns`, `GET /api/kanban/board`, `GET /api/kanban/issues/:id`, `PATCH /api/kanban/issues/:id/status`, `PATCH /api/kanban/issues/:id/move` — all mapped & covered by NestJS unit suites.

### SavedFiltersController (`/api/saved-filters`) — 5 Routes
- `GET /api/saved-filters`, `GET /api/saved-filters/:id`, `POST /api/saved-filters`, `PATCH /api/saved-filters/:id`, `DELETE /api/saved-filters/:id` — all mapped.

### SearchController (`/api/search`) — 1 Route
- `GET /api/search` — mapped & covered by Jest suite.

### SystemController (`/api/system`) — 5 Routes
- `GET /api/system/health`, `GET /api/system/info`, `GET /api/system/export`, `POST /api/system/import`, `POST /api/system/reset` — live health `200` (`46.74ms`), info `200` (`db=connected`). Frontend `systemApi.getHealth()` payload shape mismatch fixed locally.

### SettingsController (`/api/settings`) — 3 Routes
- `GET /api/settings`, `PATCH /api/settings`, `POST /api/settings/reset` — verified (`POST /reset` unauthenticated returned HTTP `401`).

### ReportsController (`/api/reports`) — 2 Routes
- `GET /api/reports/summary` — **Live `409ad63` omitted 4 `IssueStatus` values (19/51 tickets dropped)**; fixed & verified locally.
- `GET /api/reports/sla` — mapped & unit-tested.

---

## 2. Frontend <-> Backend Contract Discrepancies Resolved Locally

1. **`GET /api/issues` pagination wrapper:** `IssuesService.findAll()` returns `{ data, meta }`, whereas `issuesApi.listIssues()` expected `Issue[]`. Fixed by unwrapping `.data` and supplying `limit=500`.
2. **Prisma enum underscore formatting:** `To_Do`, `In_Progress`, `In_Review`, `Sub_task` vs UI labels `'To Do'`, `'In Progress'`, `'In Review'`, `'Sub-task'`. Fixed in `normalizeBackendIssue` and `normalizeBackendEpic`.
3. **`GET /api/system/health` response format:** `{ status, uptime, services: { database: { status: 'up' } } }` vs `AdminPanelPage` expectation `{ database: 'connected', uptimeSeconds }`. Fixed in `systemApi.getHealth()`.
4. **Comment ID reconciliation & page hydration:** `AppContext.addComment` now updates optimistic `comm-*` IDs with the persisted DB CUID, and `IssueDetailPage.tsx` calls `refreshIssueComments(issue.id)`.
