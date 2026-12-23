# MOSAIC Project Architecture & Deployment Readiness

Inspection snapshot: 2026-12-23. This document describes the repository as inspected and does not change its runtime configuration. “Verified” means present in source/configuration; “proposed” means a deployment recommendation that is not currently configured in the repository.

## 1. Project overview

MOSAIC is a React learning application with a FastAPI backend. It uses PostgreSQL through SQLAlchemy, Alembic migrations, cookie-based sessions, and Google Gemini for AI-assisted learning. The browser communicates with the backend through JSON HTTP APIs. No WebSocket, server-sent event, or streaming AI implementation was found.

| Area | Existing implementation |
|---|---|
| Frontend | React 18, TypeScript, Vite, React Router, Tailwind CSS v4 |
| Backend | FastAPI, SQLAlchemy, Pydantic Settings, Uvicorn |
| Database | PostgreSQL, including JSONB fields; psycopg 3 driver |
| Authentication | Argon2 password hashes and opaque, database-backed session tokens stored in HttpOnly cookies |
| AI | `google-genai` SDK, Gemini model selected by backend configuration, usage metadata persisted per request |
| External services | Google Gemini API; Google Fonts from `index.html`; PostgreSQL host is configured through `DATABASE_URL` (Neon tooling is present, but the runtime connection host depends on that value) |
| Local development | Vite on port 5173; Vite proxies `/api` to `127.0.0.1:8000`; FastAPI/Uvicorn runs from `backend/` |
| Production | Vercel + Railway are requested targets, but no provider deployment configuration is present |

## 2. Repository structure

Generated/source and configuration files are listed below. `.git`, `node_modules`, `backend/.venv`, build outputs and caches are excluded. `.env.local` exists but its contents were not read or included; keep it out of version control.

```text
.
├── .env.example
├── .gitignore
├── .neon
├── MOSAIC_PROJECT_SPEC.md
├── PROJECT_ARCHITECTURE.md
├── index.html
├── neon.ts
├── package.json
├── package-lock.json
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── vite.config.ts
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   ├── vite-env.d.ts
│   ├── components/
│   │   ├── layout/ (navigation, protected routes, workspace shell)
│   │   ├── learning/ (learning maps, quizzes, labs, lessons, tutor)
│   │   ├── modals/ (plan selection)
│   │   ├── ui/ (shared controls and display primitives)
│   │   └── workspace/ (usage panel)
│   ├── context/ (auth, workspace, theme, toast state)
│   ├── data/ (demo and landing-page content)
│   ├── hooks/ (scroll and parallax hooks)
│   ├── pages/
│   │   ├── LandingPage.tsx
│   │   ├── auth/ (login, signup, verify, reset, shell)
│   │   ├── onboarding/OnboardingPage.tsx
│   │   └── workspace/ (home, spaces, detail, explore, progress, profile, settings, help)
│   ├── services/ (API transport and auth, AI, plans, spaces clients)
│   ├── styles/ (global styles and tokens)
│   ├── types/index.ts
│   └── utils/cn.ts
└── backend/
    ├── .env.example
    ├── requirements.txt
    ├── alembic.ini
    ├── alembic/
    │   ├── env.py
    │   ├── script.py.mako
    │   └── versions/ (six migrations, initial schema through AI usage expansion)
    ├── app/
    │   ├── main.py (FastAPI app)
    │   ├── ai/ (Gemini client, orchestration, prompts, config, usage, provider schedule)
    │   ├── api/
    │   │   ├── deps.py (auth and request dependencies)
    │   │   └── routes/ (ai, auth, plans, profile, spaces)
    │   ├── core/ (settings and security)
    │   ├── db/ (SQLAlchemy base and session/engine)
    │   ├── learning/ (goal analysis, curriculum, lesson generation, blueprints, validation, schemas)
    │   ├── models/ (ORM models)
    │   ├── schemas/auth.py
    │   └── services/auth_service.py
    ├── evals/educational_eval.py
    └── tests/ (account isolation, AI reliability/usage, learning engine, provider reset)
```

Responsibilities are indicated beside directories. There is no source `public/` directory; the page shell and metadata are in root `index.html`, and Vite handles imported assets. No deployment scripts, Dockerfile, Procfile, `railway.toml`, or `vercel.json` were found.

## 3. Frontend architecture

- **Framework/toolchain:** React 18.3.1, TypeScript 5.9.3, Vite 6.4.6, React Router 6.30.6. npm is used and `package-lock.json` is present. Tailwind CSS 4 is wired through `@tailwindcss/vite`.
- **Entrypoints:** `index.html` loads `src/main.tsx`; that mounts `src/App.tsx`.
- **Routing:** `BrowserRouter` in `src/App.tsx`. Public landing/auth/onboarding screens coexist with protected routes under `/app` for home, learning spaces, a space detail (`:id`), explore, progress, profile, settings, and help.
- **State:** React Context providers in `src/context/`; no Redux/Zustand store was found.
- **API transport:** `src/services/api.ts` reads `VITE_API_BASE_URL`, removes a trailing slash, and sends requests with `credentials: 'include'`. Domain-specific API clients are in the other files under `src/services/`.
- **Auth handling:** `AuthContext` and `authApi` use backend session endpoints and credentialed requests; authentication is not based on a frontend-stored bearer token.
- **Commands (verified in `package.json`):** `npm run dev` (Vite), `npm run build` (`tsc -b && vite build`), `npm run lint` (`tsc --noEmit`), and `npm run preview` (Vite preview). Build output is `dist/`.
- **Development proxy:** `vite.config.ts` proxies `/api` to `http://127.0.0.1:8000`. This is a development-only proxy and does not configure production routing.
- **API base URL exact configuration:** `src/services/api.ts` is the runtime consumer; `.env.example` documents `VITE_API_BASE_URL=http://localhost:8000`. In production, the Vite variable is embedded at build time. If absent, the transport’s empty base makes requests relative to the frontend origin.

## 4. Backend architecture

- **Runtime declaration:** No Python version pin or requirement is present. `backend/requirements.txt` uses minimum-version constraints, including FastAPI, Uvicorn, SQLAlchemy, Alembic, psycopg, Pydantic Settings, Argon2, and `google-genai`. A local virtual environment had Python 3.14.8 and newer installed package versions at inspection, but these are not a declared or guaranteed Railway runtime.
- **Entry point:** `backend/app/main.py`, ASGI import path `app.main:app` when the working directory is `backend/`.
- **Existing production command:** none is defined in the repository. **Proposed Railway start command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, with Railway service root/working directory `/backend`. Verify the selected Python runtime and dependency compatibility before deploying.
- **Routes:** `backend/app/api/routes/` contains AI, auth, plans, profile, and spaces routers. Verified endpoint paths include:
  - Health: `/api/health`, `/api/health/db`.
  - Auth: `/api/auth/register`, `/login`, `/logout`, `/logout-all`, `/me`, `/forgot-password`, `/reset-password`, `/verify-email`, `/change-password`, `/resend-verification`.
  - AI: `/api/ai/usage`, `/status`, `/explain`, `/hint`, `/generate-question`, `/evaluate`, `/recommend`, `/conversation`.
  - Plans: `/api/plans`, `/dismiss`, `/select`.
  - Profile/preferences/account: `/api/profile`, `/api/preferences`, `/api/account/export`, `/api/account`.
  - Spaces: `/api/spaces`, `/api/spaces/analyze-goal`, `/api/spaces/{space_id}`, nested concepts/challenges/assessments, `/track`, `/curriculum/expand`, topic progress and lesson endpoints, `/tutor`, and `/api/activity`.
- **Auth/security:** passwords are Argon2-hashed. The backend creates opaque random session tokens, stores token hashes in the `sessions` table, and supports revocation. Cookies are HttpOnly, `SameSite` defaults to `lax`, and `Secure` is production-derived unless overridden. `backend/app/api/deps.py` includes current-user and same-origin request checks.
- **Middleware/CORS/errors:** `main.py` configures credentialed CORS from `FRONTEND_ORIGIN`, includes API routers, and registers database-related exception handlers. CORS allows configured origins, credentials, and the configured request methods/headers.
- **Background work:** no task queue or durable background worker was found. Email delivery is not implemented even though email configuration fields exist (see risks).
- **Database lifecycle:** `backend/app/db/session.py` configures SQLAlchemy engine/session; connections use pre-ping and recycling. Request dependency yields and closes DB sessions.
- **Health checks:** `/api/health` is a simple app health endpoint. `/api/health/db` tests database connectivity and returns database/server identity information; avoid exposing that diagnostic publicly.

## 5. Database architecture

- **Engine/ORM:** PostgreSQL via SQLAlchemy 2.x and psycopg 3. JSONB fields hold structured curriculum/progress data. The connection URL is `DATABASE_URL`; settings normalize PostgreSQL URL schemes for psycopg.
- **Models:** `backend/app/models/models.py` defines users, profiles, sessions, email verification and password reset tokens, preferences, learning spaces, topic lesson records, challenge attempts, assessment responses, activity entries, and AI usage records. Relationships and delete behavior are defined in the ORM and migrations; inspect these before making any future schema or deletion changes.
- **Migrations:** Alembic config is `backend/alembic.ini`; scripts are in `backend/alembic/versions/`. The checked-in chain has six revisions: `fa19c181ce75`, `b7c2e1f4a901`, `c4d8f2a1b602`, `d9e3f1a7c403`, `e5a2b9c8d704`, and `f73b1c8d9a10` (code head).
- **Migration state:** `f73b1c8d9a10` is the repository’s migration head. A database’s applied revision cannot be established from source alone and must be checked against the target DB during deployment; this inspection did not run migrations or query production state.
- **Migration command (documented, not executed):** from repository root: `cd backend && alembic upgrade head`. Run once as a controlled pre-deploy operation with the intended Railway database URL, not as an unreviewed application startup side effect.
- **Database required setting:** `DATABASE_URL`; keep it backend-only. Confirm host-provider connection limits and SSL requirements for the actual target database.

## 6. Gemini integration

- **SDK:** `google-genai` is declared as `google-genai>=1.0.0`; no lockfile pins its resolved backend version. Local observed installation was 3.12.0, which is not a deployment guarantee.
- **Model/key:** `GEMINI_MODEL` selects the model and has a source default of `gemini-2.5-flash`; `GEMINI_API_KEY` supplies the credential. Runtime deployment values may override the default. Never put the key in Vite variables or browser code.
- **Implementation:** `backend/app/ai/client.py` builds Gemini requests with the Google SDK, reads provider usage metadata, and handles provider errors/retries. Orchestration and schemas are under `backend/app/ai/`; AI endpoints are in `backend/app/api/routes/ai.py`.
- **Major call paths:** `/api/ai/*` learning assistance; learning-space goal analysis, curriculum expansion, generated topic lessons, and contextual tutor flows in `backend/app/learning/` and the spaces router. Space creation itself does not require an AI request.
- **Accounting and enforcement:** actual request token metadata/status is stored in `ai_usage`. User rolling 24-hour allowances, input/output limits, request-rate and concurrency controls, and provider safety usage checks are implemented server-side. In-memory per-user rate/concurrency state is process-local, so it is not shared across multiple Railway replicas; shared usage checks use the database.
- **Provider quota/errors:** provider throttling/exhaustion responses are recognized and recorded; transient provider errors have retry handling. Exact remaining Google Free Tier quota is not available to this app, so provider remaining quota is not calculated. Provider reset schedule code exists, but browser display does not itself establish provider availability.
- **Streaming:** no streaming API was found. Requests are ordinary responses. Client and server have long AI request paths (some lesson calls approach 50 seconds; frontend lesson request timeout is about 55 seconds), so confirm Railway/proxy/client deadlines.
- **Railway external dependency:** outbound HTTPS access to Google Gemini and a valid `GEMINI_API_KEY` are required, in addition to PostgreSQL connectivity.

## 7. Environment variable reference

Names and defaults below are taken from source and the checked-in example files. Example formats are illustrative. “Required” indicates whether the application can perform its corresponding function, not whether Settings validation globally requires it.

| Variable | Used by | Required | Purpose | Example format |
|---|---|---:|---|---|
| `VITE_API_BASE_URL` | Vercel build / frontend | Yes in split deployment | Backend API origin | `https://<railway-service-domain>` |
| `DATABASE_URL` | Railway backend | Yes | PostgreSQL connection string | `postgresql://<user>:<password>@<host>/<database>?sslmode=require` |
| `FRONTEND_ORIGIN` | Railway backend | Yes in production | Exact permitted frontend origin and same-origin validation target; source default is localhost | `https://<your-domain>` |
| `SESSION_SECRET` | Railway backend | Yes, must be replaced | Session/security secret; source has an insecure development fallback | `<long-random-secret>` |
| `ENVIRONMENT` | Backend | Yes for correct production behavior | Environment mode; default is development | `production` |
| `SESSION_COOKIE_NAME` | Backend | No | Session cookie name; default `mosaic_session` | `mosaic_session` |
| `SESSION_TTL_DAYS` | Backend | No | Session lifetime; default 7 | `7` |
| `COOKIE_SECURE` | Backend | No | Optional secure-cookie override; defaults from environment | `true` |
| `COOKIE_SAMESITE` | Backend | Conditional | Cookie SameSite policy; default `lax` | `lax` or `none` |
| `GEMINI_API_KEY` | Railway backend only | Yes for AI | Google Gemini credential; empty by default | `<Google AI API key>` |
| `GEMINI_MODEL` | Railway backend | No | Gemini model; source default `gemini-2.5-flash` | `<supported model id>` |
| `FREE_DAILY_TOKEN_LIMIT` | Backend | No | Free plan rolling user allowance; default 100000 | `100000` |
| `PLUS_DAILY_TOKEN_LIMIT` | Backend | No | Plus plan allowance; default 500000 | `500000` |
| `PRO_DAILY_TOKEN_LIMIT` | Backend | No | Pro plan allowance; default 2000000 | `2000000` |
| `TEAMS_DAILY_TOKEN_LIMIT` | Backend | No | Teams plan allowance; default 5000000 | `5000000` |
| `FREE_MAX_INPUT_TOKENS` | Backend | No | Free-plan request input cap; default 16000 | `16000` |
| `FREE_MAX_OUTPUT_TOKENS` | Backend | No | Free-plan output cap; default 4000 | `4000` |
| `PAID_MAX_INPUT_TOKENS` | Backend | No | Paid-plan request input cap; default 32000 | `32000` |
| `PAID_MAX_OUTPUT_TOKENS` | Backend | No | Paid-plan output cap; default 8000 | `8000` |
| `AI_REQUESTS_PER_MINUTE` | Backend | No | AI request rate limit; default 20 | `20` |
| `AI_MAX_CONCURRENT_REQUESTS` | Backend | No | Concurrent AI request limit; default 1 | `1` |
| `PROVIDER_SAFETY_TOKENS_24H` | Backend | No | Provider safety threshold; default 500000 | `500000` |
| `FREE_MAX_LEARNING_SPACES` | Backend | No | Free plan space limit; default 2 | `2` |
| `EMAIL_PROVIDER` | Backend settings | No | Email provider setting; no actual delivery implementation found | `<configured provider>` |
| `SMTP_HOST` | Backend settings | No | SMTP host; delivery is not implemented | `smtp.example.com` |
| `SMTP_PORT` | Backend settings | No | SMTP port | `587` |
| `SMTP_USER` | Backend settings | No | SMTP username | `<smtp-user>` |
| `SMTP_PASSWORD` | Backend settings | No | SMTP password | `<smtp-password>` |
| `EMAIL_FROM` | Backend settings | No | Sender address | `MOSAIC <no-reply@example.com>` |
| `APP_BASE_URL` | Backend settings | No | App URL used in auth-related links | `https://<your-domain>` |

Local setup uses root `.env.example` for `VITE_API_BASE_URL` and `backend/.env.example` for backend settings. For Vercel, configure `VITE_API_BASE_URL` in the project’s build environments and redeploy after changes. For Railway, configure backend settings as Railway service variables. Database, session, Gemini, and SMTP credentials must remain backend-only; never prefix them with `VITE_`. `EMAIL_PROVIDER` and SMTP values are present in Settings, but are not evidence that delivery works.

## 8. Proposed Vercel + Railway deployment

This is a proposed arrangement, not pre-existing configuration.

### Vercel frontend

- Connect the GitHub repository; set root directory to repository root (`.`), framework preset Vite, build command `npm run build`, output directory `dist`.
- Set `VITE_API_BASE_URL` to the public Railway backend HTTPS origin, without an `/api` suffix unless changing the current transport convention. It is compiled into browser assets.
- `BrowserRouter` requires a fallback that serves `index.html` for frontend paths. There is no existing `vercel.json`. Vercel documents the SPA rewrite pattern in its [Vite SPA guidance](https://vercel.com/i/react-typescript-vite) and [routing docs](https://vercel.com/docs/frameworks/frontend). Add and verify a rewrite in deployment configuration before relying on direct loads/refreshes of `/app/...` URLs.

### Railway backend

- Configure a service rooted at `/backend`, using a Python runtime that supports the declared dependencies. No supported Python version is pinned; determine and validate this before launch.
- Install from `requirements.txt`. Set the proposed start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT` in Railway service settings. The repository has no existing start command or Railway manifest. Railway documents custom start commands and root directory behavior in [start command troubleshooting](https://docs.railway.com/deployments/troubleshooting/no-start-command-could-be-found) and [build configuration](https://docs.railway.com/builds/build-configuration).
- Configure required backend variables, database connectivity, `FRONTEND_ORIGIN`, production `ENVIRONMENT`, a strong `SESSION_SECRET`, and Gemini credential/model as appropriate. Do not copy secrets into Vercel.
- Use `/api/health` for an app health check. Keep `/api/health/db` restricted because it reports database details.
- Apply Alembic migrations as a controlled deployment step using `cd backend && alembic upgrade head` before serving code that requires the new schema. Do not assume the database already matches the code head.

### Cross-service identity and cookies

Prefer a shared registrable custom domain (for example, frontend `app.example.com` and API `api.example.com`) so credentialed session requests can work with the existing `SameSite=lax` policy, subject to browser testing. Default Vercel and Railway domains are typically cross-site; a lax cookie generally will not accompany cross-site `fetch` requests. If using separate sites, cookie policy may need `SameSite=None; Secure`, and CORS and origin checks must allow the exact frontend origin. Test login, refresh, logout, and CSRF behavior in production-like browser conditions.

## 9. Risks and compatibility findings

| Severity | Affected file/config | Finding and impact | Recommended action |
|---|---|---|---|
| High | `backend/app/core/config.py` | `SESSION_SECRET` has a weak development fallback and no enforced production startup guard. | Set a unique high-entropy Railway secret; consider adding a production validation guard in a future code change. |
| High | `backend/app/core/config.py`, split Vercel/Railway domains | `SameSite=lax` session cookies generally do not accompany cross-site credentialed fetches between default provider domains. | Use frontend/API subdomains under one site, or configure secure `SameSite=None` and validate CORS/origin/CSRF behavior. |
| High | `backend/app/api/routes/auth.py`, `backend/app/core/config.py` | Email/password reset and verification flows create tokens, but no SMTP/email sender implementation was found. Configuring SMTP alone will not deliver messages. | Implement and verify delivery before promising those flows in production. |
| High | Missing root `vercel.json` | BrowserRouter deep-link refreshes may return Vercel 404 without an SPA rewrite. | Add the Vercel fallback and test direct route loads. |
| Medium | `backend/requirements.txt` | Dependencies are lower-bounded, not locked; no Python runtime is declared. Installed local versions do not guarantee Railway compatibility. | Select a supported Python version and lock/test a production dependency set. |
| Medium | `backend/app/core/config.py`, `.env.example` | Production CORS/origin defaults are local development values. | Set `FRONTEND_ORIGIN` exactly to production site origin and validate preflight and credentialed requests. |
| Medium | `src/services/api.ts`, root `.env.example` | API base fallback is empty; a missing Vercel variable sends `/api` to Vercel itself. Vite proxy only applies locally. | Set and verify `VITE_API_BASE_URL` in each Vercel deployment environment. |
| Medium | `backend/app/main.py` | `/api/health/db` is unauthenticated and exposes DB identity/version information. | Use `/api/health` for public health checks; restrict the diagnostic endpoint if retained. |
| Medium | `backend/app/ai/client.py`, `backend/app/learning/lesson_generator.py`, `src/services/spacesApi.ts` | AI operations can take tens of seconds; some backend lesson paths approach 50 seconds and frontend timeout is about 55 seconds. | Validate Railway/proxy/browser deadlines and monitor slow calls. |
| Medium | AI in-memory limiter | Per-process rate/concurrency state does not coordinate multiple backend replicas. | Keep one replica or adopt shared coordination before horizontal scaling. |
| Low | `index.html` | Google Fonts are fetched externally; typography can be delayed/unavailable if the third party is blocked. | Decide whether this external dependency is acceptable or self-host fonts later. |
| Low | `neon.ts` / `.neon` | Neon configuration tooling exists, while runtime DB access is through backend SQLAlchemy/psycopg and `DATABASE_URL`. | Ensure the Railway backend has network access to the selected PostgreSQL endpoint and its required SSL settings. |

No SQLite usage, local persistent file dependency, WebSocket route, streaming response, or production reverse-proxy configuration was found. The Vite localhost proxy is development-only. Database pool settings exist, but actual production database connection limits and pool sizing need verification against the chosen provider/replica count.

## 10. Deployment checklist

1. **GitHub preparation**
   - Commit source and lockfiles; exclude `.env.local`, `.env`, `.venv`, `node_modules`, and build outputs.
   - Inspect repository history and GitHub secrets to ensure no credentials were committed.
   - Select a supported Python runtime and validate dependencies.
2. **Railway backend setup**
   - Create a backend service from the repository with root `/backend`.
   - Set the Uvicorn command from the proposal above and bind to `$PORT` on `0.0.0.0`.
   - Configure `/api/health` as health check.
3. **Railway database setup**
   - Choose/provision PostgreSQL (or provide the existing managed PostgreSQL URL) and confirm SSL/network access.
   - Set `DATABASE_URL` only on the backend service and check connection capacity.
4. **Environment configuration**
   - Set production session secret, environment mode, exact frontend origin, cookie policy, Gemini key/model, and required service settings on Railway.
   - Set `VITE_API_BASE_URL` in Vercel Preview and Production environments.
   - Never expose backend credentials to Vercel/browser bundles.
   - Resolve email delivery implementation before enabling email-dependent flows.
5. **Database migration**
   - Check target DB Alembic revision and backup/recovery plan.
   - Run `cd backend && alembic upgrade head` once against the intended database.
   - Verify the applied revision and application health.
6. **Vercel frontend setup**
   - Import repo with root `.`, Vite preset, `npm run build`, and output `dist`.
   - Configure the SPA rewrite for `BrowserRouter` routes and redeploy.
7. **Frontend/backend connectivity**
   - Set exact CORS/`FRONTEND_ORIGIN`; test credentialed preflight and API calls.
   - Test session cookies across the chosen domains and browser privacy settings.
   - Verify the browser is calling Railway, not Vercel-relative `/api` or localhost.
8. **Production testing**
   - Test signup/login/logout, session persistence, protected routes, and account isolation.
   - Test direct route navigation/reload, space CRUD, profile/settings, health, and AI responses/errors/usage.
   - Verify rate limit behavior with the intended replica count and long-request timeouts.
9. **Domain and HTTPS**
   - Configure custom domains and HTTPS; ideally use frontend/API subdomains under the same registrable domain.
   - Set the final exact frontend origin and API URL, redeploy, and repeat cookie/CORS checks.

## 11. Items still requiring deployment-time verification

- Actual Railway Python version, dependency resolution, command configuration, domain, replica count, request deadline, and health-check settings.
- Actual production database provider/URL, pool/connection limits, SSL policy, and applied Alembic revision.
- Actual Vercel project root/build/output settings, configured environment variables, rewrite behavior, and custom domains.
- Browser cookie behavior under chosen domains and production CORS/CSRF configuration.
- Production Gemini model/key validity and provider availability; remaining Google quota cannot be inferred from this application.
- Email delivery is not implemented in inspected source.
- The repository’s migration head is known, but the live database revision was not checked as part of this documentation-only task.

