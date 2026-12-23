# MOSAIC Production Database Audit

Inspection date: 2026-12-23. This is a repository-only review. No Render settings, production logs, or live database were accessed. Credentials were not read or reproduced. Source findings are marked **Confirmed**; production-specific explanations are marked **Likely** or **Unknown**.

## 1. Executive Summary

**Confirmed:** `GET /api/health` is independent of PostgreSQL and always returns its static success response. `GET /api/health/db` calls `check_database_connection()`, which creates/reuses the SQLAlchemy engine, opens a connection, and runs `SELECT current_database(), current_user, version()` ([main.py](backend/app/main.py#L54), [session.py](backend/app/db/session.py#L32)). The SQL is valid on PostgreSQL.

**Likely:** The 500 means the failure is either not a SQLAlchemy `OperationalError` (which the app maps to 503), is a `SQLAlchemyError` handled as a generic 500, or occurs before either handler can classify it. The highest-priority checks are the exact Render `DATABASE_URL` source/value format (without disclosing it), connection failure details in Render logs, and whether Render is providing an internal URL to a service in another region or an external URL that requires SSL. A missing `DATABASE_URL` raises plain `ValueError` before engine creation; that is not caught by the SQLAlchemy handlers and can yield a framework 500.

**Confirmed:** The code rewrites `postgres://` and `postgresql://` to `postgresql+psycopg://`, preserving query parameters such as `sslmode=require`. It does not normalize other schemes or validate a malformed URL before calling SQLAlchemy. `backend/.env.example` shows a PostgreSQL URL with `sslmode=require`.

The code-level response hides operational detail from the HTTP client but logs only the SQLAlchemy exception class, not the driver message. Render logs are therefore essential. The current migration head is `f73b1c8d9a10`, on one linear chain; the health query does not access application tables and cannot itself fail because a migration is unapplied. An unapplied migration can still break authentication and application routes.

## 2. Database Configuration Analysis

- **Confirmed:** `Settings` loads process environment values and optionally `.env.local` at repository root, `.env` at repository root, and `backend/.env`; extra variables are ignored. `DATABASE_URL` maps to `database_url`, defaults to an empty string, and is only required when `sqlalchemy_database_url` is accessed ([config.py](backend/app/core/config.py#L9), [config.py](backend/app/core/config.py#L20)). Render service environment variables normally arrive as process environment; no Render-specific config is checked into this repository.
- **Confirmed:** Empty URL raises `ValueError` with a setup message ([config.py](backend/app/core/config.py#L88)). That exception is not an `OperationalError` or `SQLAlchemyError`, so the handlers in `main.py` do not catch it. A missing variable can therefore produce a 500 response with framework behavior rather than the intended database 503 response. Verify the log and response; exact behavior may depend on framework/runtime version.
- **Confirmed:** `postgres://...` and `postgresql://...` are rewritten to SQLAlchemy’s explicit `postgresql+psycopg://...` dialect. Already explicit `postgresql+psycopg://...` is passed through. No normalization exists for `postgresql+psycopg2://`, `postgresql+asyncpg://`, or unrelated schemes; those may fail because only psycopg 3 is installed.
- **Confirmed:** URL query parameters are retained during prefix replacement, including `sslmode=require`. The app does not add SSL parameters itself and does not enforce SSL. An absent, unsupported, or incorrectly encoded SSL parameter is left to psycopg/PostgreSQL to accept or reject.
- **Likely:** A Render URL copied with extra quoting/whitespace, a stale/rotated password, wrong database/user, incorrect URL scheme, or an internal hostname used outside its network/region can prevent connection. **Unknown:** Which URL type and value the deployed service uses; inspect privately in Render, never paste credentials into logs/issues.
- **Confirmed:** No startup connectivity check occurs in the visible application setup. The API can start and `/api/health` can succeed without proving database configuration is usable ([main.py](backend/app/main.py#L18), [main.py](backend/app/main.py#L54)).

## 3. Health Endpoint Analysis

- **Confirmed:** `GET /api/health/db` calls `check_database_connection()` and returns `{"status":"ok", "database":..., "user":..., "version":...}` on success ([main.py](backend/app/main.py#L59)).
- **Confirmed:** The operation obtains `get_engine().connect()` and executes `text("SELECT current_database(), current_user, version()")`, then requires exactly one row ([session.py](backend/app/db/session.py#L32)). This is valid PostgreSQL SQL and does not reference MOSAIC tables or migration state.
- **Confirmed:** The endpoint does not catch exceptions locally. The app has handlers for `OperationalError` (503) and broader `SQLAlchemyError` (500); each logs only the exception class name ([main.py](backend/app/main.py#L29)). Other exceptions, including the missing-URL `ValueError`, are not covered by those handlers.
- **Likely:** If the observed status is truly 500, a typical connection refusal/authentication/timeout reported as SQLAlchemy `OperationalError` should map to 503 here. A 500 is more consistent with a non-Operational SQLAlchemy error, malformed engine URL/driver setup, missing config, or another exception type. Driver and library behavior matters, so this is a diagnostic lead rather than proof.
- **Confirmed:** The success payload discloses database name, connected database user, and full server version. Since the route is unauthenticated, if retained publicly it exposes diagnostic details; use `/api/health` for public liveness and restrict or reduce this endpoint in a future reviewed change.

## 4. SQLAlchemy and PostgreSQL Compatibility

- **Confirmed:** The sync engine uses SQLAlchemy `create_engine`, psycopg 3 URL selection, `pool_pre_ping=True`, and `pool_recycle=300` ([session.py](backend/app/db/session.py#L10)). `pre_ping` checks stale pooled connections at checkout; recycle limits connection age. Neither repairs bad credentials, network reachability, server capacity, or invalid SSL settings.
- **Confirmed:** `get_engine()` is cached once per process. `get_db()` creates a session and closes it in `finally`; routes use synchronous SQLAlchemy sessions ([session.py](backend/app/db/session.py#L19)). No explicit pool sizing, connect timeout, or SSL connect argument is configured; defaults apply unless URL parameters override them.
- **Confirmed:** Requirements include `sqlalchemy>=2.0.36` and `psycopg[binary]>=3.2.3`, without upper bounds or a lock file ([requirements.txt](backend/requirements.txt)). There is no Python version declaration or Render manifest/runtime file in the inspected repository. The local `.venv` is Python 3.14, which does not establish the deployed runtime.
- **Likely:** Render can install compatible current versions, but unpinned dependency resolution and an implicit Python runtime make deployments less reproducible. This is not by itself evidence of the observed connection failure. Confirm build logs, Python version, installed SQLAlchemy/psycopg versions, and successful build.
- **Confirmed:** PostgreSQL-specific `UUID` and `JSONB` types are used throughout models and migrations ([models.py](backend/app/models/models.py#L5)). Render PostgreSQL supports PostgreSQL semantics; these types make SQLite unsuitable as a workaround. The health query itself only uses standard PostgreSQL information functions.

## 5. Alembic Migration Analysis

- **Confirmed:** `alembic.ini` sets `script_location=alembic`, `prepend_sys_path=.`, and leaves `sqlalchemy.url` empty ([alembic.ini](backend/alembic.ini#L1)). `env.py` imports the same Settings and overwrites the URL using `settings.sqlalchemy_database_url`; therefore migrations use the backend’s `DATABASE_URL` resolution and psycopg URL normalization ([env.py](backend/alembic/env.py#L6), [env.py](backend/alembic/env.py#L14)). Run from `backend/` as expected by this config/import path.
- **Confirmed:** Revision chain is linear: `fa19c181ce75` (initial schema) → `b7c2e1f4a901` → `c4d8f2a1b602` → `d9e3f1a7c403` → `e5a2b9c8d704` → `f73b1c8d9a10`. The last is the sole repository head (`down_revision` links are in each migration file). No branch merge or missing parent was found.
- **Confirmed:** Migrations use PostgreSQL UUID/JSONB constructs and create/alter application tables. Static source review found no evident ordering break in the revision links. This does not prove migrations completed successfully against the production DB.
- **Confirmed:** `/api/health/db` only executes a `SELECT` against PostgreSQL built-ins. An unapplied migration cannot explain failure of that exact health query if the server connection works.
- **Likely:** An unapplied migration can explain failures in application paths that select newly added columns/tables, particularly `users.plan_modal_dismissed_at`, `ai_usage` expanded fields, newer learning-space columns, or `topic_lessons`. **Unknown:** The deployed DB revision. Check `alembic_version` or `alembic current` against the intended production URL, without running an upgrade as part of diagnosis.

## 6. Render Deployment Compatibility

- **Confirmed:** No `render.yaml`, `runtime.txt`, `Procfile`, Dockerfile, or other checked-in Render deployment definition was found. The repository therefore does not establish Render root directory, build command, start command, Python version, region, or health-check path.
- **Confirmed:** With Render root directory `backend`, the normal ASGI import is `app.main:app`; a suitable command is typically `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. This command is a recommendation, not a repository-defined setting.
- **Confirmed:** `requirements.txt` is at the backend root and includes psycopg’s binary extra. If Render root directory is incorrectly set to repository root while using a backend-relative install command, dependency installation/import paths can differ. **Unknown:** Actual dashboard settings and deploy logs.
- **Likely:** Render PostgreSQL connectivity depends on selecting a reachable connection URL, correct service/database association, correct region/networking, and valid credentials. If using Render’s internal URL, the backend must be in an eligible same-region/private network context; otherwise use the provider-supported external connection URL and its SSL requirements. Confirm current Render dashboard-provided connection details rather than hand-editing a credential string.
- **Unknown:** Render service sleep/wake state, database status, connection limits, maintenance events, egress/DNS/TLS errors, and whether the URL targets the intended database.

## 7. Authentication and Database Dependencies

- **Confirmed:** User, profile, preferences, and session records are ORM models; session tokens are opaque, hashed before persistence, and database-backed ([models.py](backend/app/models/models.py#L12), [models.py](backend/app/models/models.py#L79), [auth_service.py](backend/app/services/auth_service.py#L38)). Password hashes are handled by security code, while login and user lookup use the DB.
- **Confirmed:** `get_current_user` obtains a DB session and calls `get_active_session_with_user`; session lookup selects `sessions` and eager-loads `users` and `profiles` ([deps.py](backend/app/api/deps.py#L43), [auth_service.py](backend/app/services/auth_service.py#L52)). Database failure can break authenticated requests even before route-specific work.
- **Confirmed:** Registration and login create/read users and write session records; logout revokes persisted sessions. These routes commit their transaction ([routes/auth.py](backend/app/api/routes/auth.py#L82), [routes/auth.py](backend/app/api/routes/auth.py#L140), [routes/auth.py](backend/app/api/routes/auth.py#L177)). A DB outage can therefore break registration, login, session persistence, and logout.
- **Confirmed:** Learning-space endpoints depend on DB sessions and generally constrain records by `current_user.id`; `_get_owned_space` filters by both space ID and owner, and list/activity queries filter by user ([routes/spaces.py](backend/app/api/routes/spaces.py#L371), [routes/spaces.py](backend/app/api/routes/spaces.py#L424), [routes/spaces.py](backend/app/api/routes/spaces.py#L574)). Database outage blocks creation/retrieval and authenticated access. No authentication behavior was changed in this audit.
- **Confirmed:** Account export/profile/preferences operations query or persist user-scoped records using the DB ([routes/profile.py](backend/app/api/routes/profile.py#L99), [routes/profile.py](backend/app/api/routes/profile.py#L167), [routes/profile.py](backend/app/api/routes/profile.py#L229)). Account isolation is enforced in the inspected route queries, but no exhaustive security audit is claimed here.
- **Likely:** If only a later migration is missing while connection works, `/api/health/db` can still pass while particular auth/profile/space operations fail with missing relation/column errors. Login can fail if initial tables are absent; health cannot detect that schema condition.

## 8. Possible Root Causes (ranked by likelihood)

Ranking is based on the reported symptom only; Render logs/config were unavailable.

1. **Likely — wrong, missing, stale, or malformed `DATABASE_URL`.** Empty value raises uncaught `ValueError`; wrong URL host/password/database, shell-quoted value, unsupported driver scheme, or stale credential causes engine/connection failure. Check Render environment variable name, source/reference, and URL scheme privately.
2. **Likely — Render-to-PostgreSQL network/SSL/availability issue.** DNS, connection refusal/timeout, region/private URL mismatch, database suspension/unavailability, TLS/SSL settings, or connection capacity can make `connect()` fail. A common connection `OperationalError` should be mapped to 503, so compare actual response status and logs carefully.
3. **Likely — non-Operational SQLAlchemy/driver initialization error.** Unsupported URL dialect, missing/incorrect driver package, URL parsing error, or driver incompatibility may surface as SQLAlchemy error (generic 500) or another uncaught exception. Verify deployed build/runtime packages and traceback type.
4. **Likely — HTTP status is not generated by this code path or request reaches a different deployment.** A proxy/platform 500, stale deployment, wrong service URL, or version mismatch can differ from the handlers here. Verify response headers/body and Render request logs/deployed commit.
5. **Unknown — migration state is stale.** This does not explain the health SQL directly, but can break application endpoints and may be conflated with “database failure.” Compare deployed DB revision with head `f73b1c8d9a10`; do not run migrations until reviewed.
6. **Confirmed code defect, lower diagnostic likelihood — overly generic/incomplete error reporting.** SQLAlchemy handlers discard the underlying driver message and log only exception class; missing configuration is not caught. This makes the production cause harder to identify but does not itself cause a valid configured connection to fail.

## 9. Evidence from Source Code (file paths and line numbers)

- URL setting, empty default and env-file lookup: `backend/app/core/config.py:9-20`.
- URL validation and PostgreSQL prefix normalization: `backend/app/core/config.py:87-99`.
- Engine, pooling and session close: `backend/app/db/session.py:10-29`.
- Exact diagnostic SQL: `backend/app/db/session.py:32-41`.
- Exception mapping and logging: `backend/app/main.py:29-45`.
- Static liveness and DB health endpoint: `backend/app/main.py:54-62`.
- Alembic URL override: `backend/alembic/env.py:6-16`; URL field empty in ini: `backend/alembic.ini:1-4`.
- DB URL example with SSL: `backend/.env.example:1-5` (example only, not a production value).
- Dependency minimums: `backend/requirements.txt:1-7`.
- PostgreSQL model types: `backend/app/models/models.py:5-9`.
- User/session model: `backend/app/models/models.py:12-59`, `79-105`.
- DB-backed current-user dependency: `backend/app/api/deps.py:43-60`.
- Session creation/lookup/revoke: `backend/app/services/auth_service.py:38-98`.
- Space owner filtering: `backend/app/api/routes/spaces.py:371-385`, `424-434`.
- Migration parent links: each `backend/alembic/versions/*.py`, declarations at lines 3-17 or 12-17; head declaration in `f73b1c8d9a10_expand_ai_usage_accounting.py:13-15`.

## 10. Recommended Fixes

Do not change production state until the cause is identified. Safest order:

1. **Collect evidence:** In Render, capture the request timestamp, deployed commit, full backend traceback/driver error (redact credentials and tokens), and confirm whether this 500 came from the app or platform.
2. **Check configuration privately:** Confirm `DATABASE_URL` exists on the running backend service, is attached to the intended DB, has a supported PostgreSQL scheme, and contains no accidental wrapping quotes/whitespace. Compare host/region and SSL parameters to Render’s current connection guidance. Never paste the full URL in tickets or chat.
3. **Check service and DB state:** Confirm Render DB is available, service region/network relationship is valid, connection is allowed, and credential has not rotated. Review DNS, TLS, timeout, authentication and connection-limit messages in logs.
4. **Check build/runtime:** Confirm backend root directory and start command, successful dependency install, Python version, and installed SQLAlchemy/psycopg versions. Pin a supported Python/dependency set in a separate reviewed change if reproducibility remains a concern.
5. **Check schema separately:** Read current Alembic revision using a controlled read-only method. If behind, review backup/recovery and migration contents before scheduling `alembic upgrade head`; do not infer migration need from `/api/health/db`.
6. **Improve code diagnostics in a later reviewed change:** Catch missing configuration as a controlled service error, log a sanitized actionable driver diagnostic (never the URL), and avoid exposing DB identity/version publicly. Consider a readiness check distinct from liveness. These are recommendations only; this audit made no such changes.

## 11. Deployment Verification Checklist

- [ ] Correct Render backend service and deployed commit identified.
- [ ] Root directory is `backend` (or build/import commands correctly account for repository root).
- [ ] Start command binds `0.0.0.0` and Render `$PORT`, importing `app.main:app`.
- [ ] Backend build logs show successful installation of psycopg 3 and SQLAlchemy.
- [ ] Runtime Python version is known and supported by resolved dependencies.
- [ ] `DATABASE_URL` is present on the active service and sourced from the intended PostgreSQL resource.
- [ ] URL scheme is compatible with psycopg 3; SSL and internal/external URL choice match Render networking guidance.
- [ ] Database is available; credentials, DNS, TLS, network, region, and connection capacity are checked.
- [ ] Render request log and application traceback for `/api/health/db` are correlated by timestamp; secrets are redacted.
- [ ] `/api/health/db` returns success from the expected deployed service after connection is restored.
- [ ] Current DB Alembic revision is compared with `f73b1c8d9a10`; migrations are only run as an explicitly reviewed operation.
- [ ] Registration/login/session/logout and user-owned learning-space/profile flows are checked after DB recovery.
- [ ] Public monitoring uses `/api/health`; DB diagnostic endpoint access/payload is reviewed.

## 12. Information That Must Be Checked in Render Dashboard

1. Backend service: exact service, deployed commit, latest deploy status, logs, region, root directory, build command, start command, runtime/Python version, and configured health-check path.
2. Environment: whether `DATABASE_URL` is set for the active environment, whether it references the correct Render database, and whether a recent deploy/restart loaded the latest change. Inspect the value only in the dashboard; do not export or share it.
3. Database resource: status, region, internal and external connection options, SSL requirements, current credentials/rotation status, maintenance/events, and connection limits.
4. Logs around the health request: exception class and full sanitized traceback, including psycopg SQLSTATE/message and whether the exception arose during URL parsing, DNS/connect, TLS, authentication, or query execution.
5. Response provenance: Render request log, response body/headers, timestamp, and service URL to ensure the request hit this backend deployment rather than a proxy or different service.
6. Schema: current `alembic_version` in the intended production database, checked read-only. Do not run migration commands as part of this investigation.
7. Network relationship: whether backend and DB are in compatible regions/private networking, and whether the URL type used is reachable from this service.
