# Local vs Production Parity Report

**Live Production URL:** `https://inbox-ticketing-tool.vercel.app/` (commit `409ad63`)  
**Local Environment Evaluated:** `c:\Users\kirit\Desktop\tp\ticketing-tool` (post-fix workspace on `main`)  
**Database Target:** Neon PostgreSQL (`ep-noisy-silence-bdpmt6pm-pooler.c-8.us-east-2.aws.neon.tech`)

---

## 1. Environment & Runtime Parity Matrix

| Dimension | Local Workspace | Live Vercel Production (`409ad63`) | Behavioral Difference & Impact |
| :--- | :--- | :--- | :--- |
| **API Entry & Routing** | Express standalone (`backend/src/main.ts`) or Nest `serverless.ts` in tests | `api/index.ts` -> `backend/src/serverless.ts` via `/api/(.*)` rewrite in `vercel.json` | Equivalent `/api/*` routing; both use global `/api` prefix and `ValidationPipe` |
| **Database Connectivity** | Prisma 6.19.3 connecting to Neon pooler/direct; root `prisma generate` hit Windows file-lock `EPERM` on `.prisma/client/query_engine-windows.dll.node` *(existing generated client usable by `nest build` & Jest)* | Neon PostgreSQL live and healthy (`200 OK`, `46.74ms` ping on `/api/system/health`) | Live DB connected and healthy |
| **Security Middleware & Headers** | **Restored locally** (`SecurityMiddleware`: Helmet headers + 120 req/min/IP rate limiter) | **Missing on live `409ad63`** (`X-Powered-By: Express`, no `X-Frame-Options`, no `X-RateLimit-Limit`) | Parity restored once local fixes are deployed to Vercel |
| **Attachment Storage** | `[StorageService] Vercel Blob not detected; using local filesystem storage` (`backend/uploads/attachments`) | Warm `.txt` upload succeeded (`201`/`200`), but 3 historical Nov-17 attachments returned `404`; prod `BLOB_READ_WRITE_TOKEN` **`NOT VERIFIED`** | Ephemeral `/tmp` loss across cold starts suspected; Vercel env var `BLOB_READ_WRITE_TOKEN` must be confirmed in Vercel dashboard |
| **Upload Body Limit** | Express/Multer enforces `25 MB` | Vercel Serverless Functions enforce `4.5 MB` hard platform limit | Uploads between 4.5 MB and 25 MB fail at Vercel edge before hitting NestJS |
| **Frontend Workspace Sync & Normalization** | **Fixed locally** (`{ data, meta }` unwrapping, enum normalization, full `hydrateWorkspaceData()` on login, health schema normalization, DB comment sync) | **Live `409ad63` stale** (silently drops `{ data, meta }` issue list, skips workspace datasets on login, leaves raw Prisma enums, shows PostgreSQL offline in Admin card) | Frontend production parity requires deploying local fixes |
| **Reports Summary Calculation** | **Fixed locally** (counts all 8 `IssueStatus` values; `reports.service.spec.ts` passes) | **Live `409ad63` broken** (`total=51`, `statusCounts` sums to `32`, 19 tickets missing) | Requires deploying local fixes |
| **Completed Sprint Immutability & Project Activity** | **Fixed locally** (`PATCH` on completed sprint rejected `400`; `projectId` logged on issue/attachment events) | **Live `409ad63` allows** mutating completed sprints (`200`) and omits `projectId` on issue/attachment events | Requires deploying local fixes |
| **Live Browser UI Verification** | N/A | **`NOT VERIFIED`** (Chrome DevTools subagent blocked by missing `DevToolsActivePort`) | Live rendered DOM, CSS layout responsiveness, and Chrome DevTools console remain unverified in an actual browser instance |
