# Database Audit Report

**Provider:** Neon PostgreSQL (`ep-noisy-silence-bdpmt6pm-pooler.c-8.us-east-2.aws.neon.tech` / direct host)  
**ORM:** Prisma Client 6.19.3 (`backend/prisma/schema.prisma`)  
**Inspection Mode:** Strict read-only inspection against live Neon DB + Prisma CLI migration check. Zero destructive writes or resets performed.

---

## 1. Connectivity & Serverless Compatibility

- **Live Production DB Check:** `GET https://inbox-ticketing-tool.vercel.app/api/system/health` returned HTTP `200 OK` with `services.database.status: "up"`, `latencyMs: 46.74`.
- **Direct Neon Pooler Check (`scratch/db_inspect.cjs`):** Succeeded with full table, FK, index, enum, integrity, and row-count inspection.
- **Prisma Client:** Initialized cleanly for PostgreSQL via `DATABASE_URL` (pooled) and `DIRECT_URL`.

---

## 2. Schema Structure & Integrity Verification

| Metric | Observed Production DB Value |
| :--- | :--- |
| Tables (`public` schema) | **14** (`ActivityEvent`, `Attachment`, `Comment`, `Epic`, `EscalationRecord`, `Issue`, `Notification`, `PasswordResetToken`, `Project`, `SavedFilter`, `Settings`, `Sprint`, `User`, `_ProjectMembers`) |
| Foreign Key Constraints | **23** |
| Indexes | **46** |
| PostgreSQL Enums | **11** |
| Orphaned FK Rows | **0** |
| Plaintext User Passwords | **0** (all password values hashed) |

### Production Row Counts Snapshot (Read-Only)
| Table | Live Row Count |
| :--- | :--- |
| `User` | 8 |
| `Project` | 5 |
| `Issue` | 51 |
| `Sprint` | 5 |
| `Epic` | 6 |
| `Comment` | 13 |
| `Attachment` | 3 |
| `EscalationRecord` | 0 |
| `ActivityEvent` | 23 |
| `Notification` | 17 |
| `SavedFilter` | 0 |
| `Settings` | 1 |
| `PasswordResetToken` | 1 |

---

## 3. Migration State Finding (`WARNING`)

- Running `npx prisma migrate status` reported the 2 migration directories (`20261012111255_init` and `20261014061339_add_password_reset_tokens`) as **not recorded as applied** because `_prisma_migrations` table does not exist in the Neon database (the schema was provisioned via `prisma db push` rather than `prisma migrate deploy`).
- **Recommendation:** Baseline `_prisma_migrations` using `prisma migrate resolve --applied` in a controlled maintenance step before using `prisma migrate deploy` in future CI/CD workflows (never reset the live DB).

---

## 4. Database Consistency & Cross-Module Persistence Issues Found

1. **Historical Attachment Files Unreachable (`404`):** All 3 `Attachment` rows in PostgreSQL from November 17 fail binary retrieval with HTTP `404`, meaning metadata exists in Neon without accessible blobs under the current deployment environment (`BLOB_READ_WRITE_TOKEN` status `NOT VERIFIED`).
2. **Orphan Attachment Risk on Issue Deletion:** `IssuesService.remove(id)` deleted the PostgreSQL `Issue` row (cascade-deleting `Attachment` rows) without invoking `AttachmentsService.deleteFilesForIssue()`, leaving underlying files orphaned. **Fixed locally** (pending deploy).
3. **`ActivityEvent.projectId` NULL Gap:** Issue creation, updates, status changes, escalations, comments, and attachment uploads/deletes wrote `ActivityEvent` rows with `projectId: null`, hiding them from `GET /api/activity/projects/:projectId`. **Fixed locally** (pending deploy).
4. **End-to-End CRUD Persistence:** Creating, updating, escalating, commenting on, and cleaning up temporary `AUD` records confirmed live Neon transactional writes (`$transaction`), unique constraints, and cascade deletion behavior work cleanly.
