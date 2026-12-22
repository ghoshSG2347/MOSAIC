# MOSAIC — Project Specification (`MOSAIC_PROJECT_SPEC.md`)

> **Status:** Active single source of truth  
> **Visual design authority:** `DESIGN.md` (Steep-inspired editorial system — tokens are not duplicated here)  
> **Implementation record:** Actual repository source code under `src/` and `backend/`  
> **Backend status:** FastAPI + Neon PostgreSQL connected with Alembic migrations and real session-based authentication (`/api/auth/*`)

---

## Status Legend

| Tag | Meaning |
|---|---|
| **Implemented** | Present and interactive in the current React frontend (`src/`) |
| **Designed** | Specified by product requirements / UX; represented visually or partially in demo form |
| **Planned** | Required for target production system; not yet built |
| **Not connected** | Frontend client/UI exists, but requires the FastAPI + Neon PostgreSQL backend (or email/AI provider) |
| **TBD** | Missing information; do not invent |

---

## 1. Project Overview

### What MOSAIC Is
MOSAIC is an AI-powered, subject-independent interactive learning and problem-solving platform. Its central product unit is the **Learning Space** — a personalised environment organised around a learner’s goal, starting familiarity, concept map, interactive experiments, guided challenges, diagnostics, and demonstrated progress.

MOSAIC is **not** a chatbot, notes generator, summary tool, quiz app, or coding-only interview trainer.

### Core Product Philosophy
- Learn by interacting, not just consuming.
- Guide learners through contextual feedback and gradual hint reduction instead of replacing thinking with immediate answers.
- Separate **activity completion** (opening a node or reading text) from **demonstrated understanding** (applying reasoning in challenges and checks).
- Remain **subject-independent**: Web APIs serve as one sample environment alongside Mathematics, Science, Operating Systems, Languages, and Professional Skills.

### Learning Journey
`Understand → Imagine → Explore → Experiment → Solve → Reflect → Improve`

*(Note: In the current landing-page interactive rail, stages are condensed into five UI steps: `Understand`, `Explore`, `Experiment`, `Solve`, `Reflect & improve`.)*

### Main User Types
| User Type | Description | Status |
|---|---|---|
| Visitor (unauthenticated) | Browses `/`, explores interactive landing previews, accesses auth routes | Implemented |
| Individual learner (authenticated) | Uses workspace, creates Learning Spaces, completes activities, manages profile/settings | Implemented (demo session) / Planned (persisted) |
| Teams / Education cohort member | Referenced in Pricing tier (`Teams / Education`); roles/permissions `TBD` | Planned |

### Main Application Modules
1. Public editorial marketing site (`/`)
2. Authentication & email/password recovery (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`)
3. First-time onboarding (`/onboarding`)
4. Workspace shell & Home (`/app`)
5. Learning Spaces listing & CRUD (`/app/learning-spaces`)
6. Core Learning Space environment (`/app/learning-spaces/:id`)
7. Explore (`/app/explore`), Progress (`/app/progress`), Profile (`/app/profile`), Settings (`/app/settings`), Help & Support (`/app/help`)

### Technology Stack & Target Architecture
| Layer | Technology | Status |
|---|---|---|
| Frontend | React 18, TypeScript, Vite 6, Tailwind CSS v4, React Router v6, Lucide Icons | Implemented |
| Backend | Python + FastAPI | Planned / Not connected |
| Database | Neon PostgreSQL | Planned / Not connected |
| ORM / Migrations | SQLAlchemy + Alembic | Planned / Not connected |
| Authentication | Server-side sessions via secure `HttpOnly` cookies (`credentials: "include"`) + Argon2 password hashing | Frontend client prepared / Backend Not connected |
| AI Adaptive Layer | Google Gemini via `google-genai` SDK (`backend/app/ai/*`, `/api/ai/*`, default `gemini-2.5-flash`) | Service & endpoints implemented; requires `pip install google-genai` and `GEMINI_API_KEY` |

---

## 2. Application Architecture

### Responsibilities
- **Frontend (`src/`)**: Renders editorial site, auth/onboarding forms, protected workspace shell, interactive Learning Maps, local experiment sandboxes, challenge/assessment UI, and demo-mode state. Never stores passwords or auth tokens in `localStorage`.
- **Backend (FastAPI — Planned)**: Owns password hashing (Argon2), session creation/expiry/revocation, CSRF/origin checks, rate limiting, profile/preferences persistence, email token generation, and server-side ownership checks on all user-owned records.
- **Database (Neon PostgreSQL — Planned)**: Stores `users`, `profiles`, `sessions`, `email_verification_tokens`, `password_reset_tokens`, `user_preferences`, `learning_spaces`, and future learning activity entities (`TBD`).
- **Frontend-to-Backend Communication**: Centralised wrapper in `src/services/api.ts` prepends `VITE_API_BASE_URL` (or uses relative `/api/*` paths proxied by `vite.config.ts` to `http://127.0.0.1:8000` in development), sends `Content-Type: application/json`, sets `credentials: "include"`, validates JSON content types, and applies a `4500ms` timeout (`2200ms` for `/api/auth/me`).
- **External Services & Integrations**: Email delivery provider (`TBD`), AI model provider (`TBD`), billing/subscription provider (`TBD`).

### Environment Variables
| Variable | Side | Purpose | Status |
|---|---|---|---|
| `VITE_API_BASE_URL` | Frontend | Base URL of the FastAPI server (e.g., `http://localhost:8000`) | Implemented (`.env.example`) |
| Database URL / secret keys / SMTP / AI keys | Backend | Neon connection, session/CSRF signing, email, AI provider | `TBD` (must never live in frontend) |

### Actual Frontend Folder Structure
```text
src/
├── App.tsx                       # Route definitions and provider tree
├── main.tsx                      # Entry point
├── vite-env.d.ts                 # Vite types
├── styles/
│   ├── tokens.css                # Design tokens, dark & compact density modes
│   └── global.css                # Tailwind v4 import, editorial type classes, motion
├── types/index.ts                # Shared domain TypeScript interfaces
├── utils/cn.ts                   # Class-name join helper
├── services/
│   ├── api.ts                    # fetch wrapper (credentials: "include", ApiError)
│   └── authApi.ts                # FastAPI auth/profile/preferences client
├── data/
│   ├── demoData.ts               # Sample user, preferences, spaces, activity, explore
│   └── landingData.ts            # Journey stages, subject modes, pricing, FAQ
├── hooks/
│   ├── useScrollReveal.ts        # IntersectionObserver reveal
│   ├── useParallax.ts            # Desktop-only subtle pointer parallax
│   └── useScrollProgress.ts      # Top reading progress hairline
├── context/
│   ├── AuthContext.tsx           # /api/auth/me check + transparent demo fallback
│   ├── ThemeContext.tsx          # light / dark / system + comfortable / compact
│   ├── WorkspaceContext.tsx      # In-memory Learning Spaces CRUD & activity
│   └── ToastContext.tsx          # Accessible transient toast notifications
├── components/
│   ├── ui/                       # Logo, Button, Card, Input, Badge, Modal, EmptyState, Reveal, Avatar, LoadingState, DemoBanner
│   ├── layout/                   # MarketingNav, MarketingFooter, WorkspaceLayout, ProtectedRoute
│   └── learning/                 # LearningMap, ApiExperimentLab (+ Distribution/Tradeoff/Dialogue labs), ConceptQuiz
└── pages/
    ├── LandingPage.tsx
    ├── auth/                     # AuthShell, LoginPage, SignupPage, ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage
    ├── onboarding/               # OnboardingPage
    └── workspace/                # WorkspaceHomePage, LearningSpacesPage, LearningSpaceDetailPage, ExplorePage, ProgressPage, ProfilePage, SettingsPage, HelpSupportPage
```

---

## 3. Complete Screen and Route Inventory

| Screen ID | Page | Route | Access | Purpose | Connected Screens |
|---|---|---|---|---|---|
| `SCR-PUB-001` | Landing Page | `/` | Public | Editorial marketing site with interactive hero collage, Learning Journey, Learning Map, live API lab, dark contrast section, challenge widget, subject switcher, pricing, FAQ | `/signup`, `/login`, `/onboarding`, `/app`, `/app/help`, `/app/explore` |
| `SCR-AUTH-001` | Log in | `/login` | Public | Email/password sign-in and explicit demo workspace entry | `/app` (or `state.from`), `/signup`, `/forgot-password`, `/` |
| `SCR-AUTH-002` | Sign up | `/signup` | Public | Account registration with terms acceptance | `/onboarding`, `/login`, `/` |
| `SCR-AUTH-003` | Forgot Password | `/forgot-password` | Public | Request password reset email | `/reset-password` (preview link), `/login`, `/` |
| `SCR-AUTH-004` | Reset Password | `/reset-password` | Public | Submit new password using `?token=` query parameter | `/login`, `/` |
| `SCR-AUTH-005` | Verify Email | `/verify-email` | Public | Confirm email address using `?token=` query parameter | `/onboarding`, `/login`, `/` |
| `SCR-ONB-001` | Onboarding | `/onboarding` | Public* | 5-step guided setup creating the first Learning Space | `/app`, `/app/learning-spaces/:id`, `/app/learning-spaces/:id?tab=assessment` |
| `SCR-APP-001` | Workspace Home | `/app` | Protected | Personalised greeting, continue learning, snapshot, spaces preview, recent activity, suggested explorations | `/app/learning-spaces`, `/app/learning-spaces/:id`, `/app/explore`, `/app/progress` |
| `SCR-APP-002` | My Learning Spaces | `/app/learning-spaces` | Protected | Search, status filter, grid/list toggle, create, rename, archive/restore, delete spaces | `/app/learning-spaces/:id`, modal dialogs |
| `SCR-APP-003` | Learning Space Detail | `/app/learning-spaces/:id` | Protected | Core product environment with 7 tabs (`overview`, `learn`, `explore`, `experiment`, `solve`, `assessment`, `progress`) | `/app/learning-spaces`, tab query `?tab=` |
| `SCR-APP-004` | Explore | `/app/explore` | Protected | Domain-filtered editorial directions to seed new Learning Spaces | `/app/learning-spaces/:id` |
| `SCR-APP-005` | Progress | `/app/progress` | Protected | Cross-space counts, progress bars, demonstrated skills, assessment history | `/app/learning-spaces/:id` |
| `SCR-APP-006` | Profile | `/app/profile` | Protected | Learner identity, plan, member date, interests, inline profile editing | Self-edit mode |
| `SCR-APP-007` | Settings | `/app/settings` | Protected | 7 sections: Account, Security, Notifications, Appearance, Learning preferences, Subscription, Privacy & data | Confirm dialogs, `/login`, `/` |
| `SCR-APP-008` | Help & Support | `/app/help` | Protected | FAQ reference and backend integration instructions | `/app/settings` |
| `SCR-SYS-001` | Fallback Redirect | `*` | Public | Redirects unmatched paths to `/` | `/` |

### Route Guard & Redirect Rules
- **`ProtectedRoute`**: Reads `user` and `isLoading` from `AuthContext`. While `/api/auth/me` is pending, renders `LoadingState`. When unauthenticated, redirects to `/login` preserving `state.from` so login returns the learner to their intended route.
- **Note on `/onboarding`**: Currently accessible publicly; if completed while unauthenticated, it enters a demo session before creating the first Learning Space. In production, onboarding should require an authenticated session.

---

## 4. Navigation and Connection Map

### Navigation Surfaces
- **Marketing top nav (`MarketingNav`)**: Fixed translucent header with reading progress hairline. Left: Logo (`/`). Centre: `Product`, `How it works`, `Learning Spaces`, `Pricing` (`/#...` anchors). Right: `Log in` (`/login`) + `Get started` (`/signup`), or `Open workspace` (`/app`) when signed in. Mobile: expandable menu panel.
- **Marketing footer (`MarketingFooter`)**: 4 columns (`Product`, `Resources`, `Account`, `Legal`). Legal links currently point to `/#faq` (`TBD` legal pages).
- **Workspace sidebar (`WorkspaceLayout`)**: Sticky left rail (`256px` desktop) / slide-in drawer (mobile). Main links: `Home`, `My Learning Spaces`, `Explore`, `Progress`. Secondary links: `Profile`, `Settings`, `Help & Support`. Bottom: user avatar, name, current plan, and sign-out icon button.
- **Workspace top bar**: Mobile menu toggle, current page title (desktop), and `+ New space` pill link (`/app/learning-spaces?new=1`).
- **User avatar dropdown**: *Not implemented* (avatar sits statically in sidebar footer with an adjacent sign-out button).
- **Breadcrumbs / back buttons**: `← All Learning Spaces` on `/app/learning-spaces/:id`; `Back to overview` on auth shell; `Back` button inside onboarding.
- **Tabs**: Learning Space uses `?tab=` URL-synced tabs (`overview`..`progress`); Settings uses local state tabs (`account`..`privacy`).
- **Modals**: Create space, Rename space, Delete space confirm, Sign out all confirm, Delete account confirm (`Escape` closes, backdrop click closes).

### Major User Journey Flowchart

```mermaid
flowchart LR
    Landing["Landing (/)"] --> Signup["Sign up (/signup)"]
    Landing --> Login["Log in (/login)"]
    Login --> Forgot["Forgot pwd (/forgot-password)"]
    Forgot --> Reset["Reset pwd (/reset-password)"]
    Reset --> Login
    Signup --> Onboarding["Onboarding (/onboarding)"]
    Onboarding --> Space["Learning Space (:id)"]
    Login --> Workspace["Workspace Home (/app)"]
    Workspace --> Spaces["My Learning Spaces"]
    Spaces --> Space
    Space --> Activities["Learn / Explore / Experiment / Solve / Assessment"]
    Activities --> Progress["Progress (/app/progress)"]
    Workspace --> Profile["Profile & Settings"]
```

---

## 5. Complete Button and Interactive-Element Registry

### A. Marketing Landing Page (`SCR-PUB-001`)

| ID | Screen | Element / Label | Trigger | Expected Action | Destination / Result | Backend Interaction | Status |
|---|---|---|---|---|---|---|---|
| `BTN-PUB-001` | `SCR-PUB-001` | Logo (`MOSAIC`) | Click | Navigate to top/home | `/` | None | Implemented |
| `BTN-PUB-002` | `SCR-PUB-001` | Top nav links (`Product`, `How it works`, `Learning Spaces`, `Pricing`) | Click | Smooth scroll to section anchor | `/#product`, `/#how-it-works`, `/#learning-spaces`, `/#pricing` | None | Implemented |
| `BTN-PUB-003` | `SCR-PUB-001` | `Log in` link | Click | Navigate to sign-in | `/login` | None | Implemented |
| `BTN-PUB-004` | `SCR-PUB-001` | `Get started` pill | Click | Navigate to sign-up | `/signup` | None | Implemented |
| `BTN-PUB-005` | `SCR-PUB-001` | Mobile menu icon (`Menu`/`X`) | Click | Toggle mobile nav drawer | Opens/closes mobile panel | None | Implemented |
| `BTN-PUB-006` | `SCR-PUB-001` | Hero `Get started` pill | Click | Navigate to sign-up | `/signup` | None | Implemented |
| `BTN-PUB-007` | `SCR-PUB-001` | Hero `Explore how it works` pill | Click | Scroll to journey section | `/#how-it-works` | None | Implemented |
| `BTN-PUB-008` | `SCR-PUB-001` | Hero floating artifacts (4 desktop / 3 mobile carousel) | Hover / Swipe | Parallax + elevation (decorative/informational preview) | Visual preview only | None | Implemented |
| `BTN-PUB-009` | `SCR-PUB-001` | Journey stage tabs (`01`–`05`) | Click | Switch active journey stage & preview card | Updates stage view | None | Implemented |
| `BTN-PUB-010` | `SCR-PUB-001` | `Next stage →` link | Click | Advance to next stage (wraps to `01`) | Updates stage view | None | Implemented |
| `BTN-PUB-011` | `SCR-PUB-001` | Learning Map concept nodes | Click | Select node and update side detail card | Highlights edges & node | None | Implemented |
| `BTN-PUB-012` | `SCR-PUB-001` | `Explore inside workspace →` link | Click | Navigate to login | `/login` | None | Implemented |
| `BTN-PUB-013` | `SCR-PUB-001` | Embedded `ApiExperimentLab` controls | Click/Toggle/Input | Simulate HTTP request locally | Updates response panel & teaching note | None (local sim) | Implemented |
| `BTN-PUB-014` | `SCR-PUB-001` | Dark section `Start a Learning Space →` | Click | Navigate to sign-up | `/signup` | None | Implemented |
| `BTN-PUB-015` | `SCR-PUB-001` | Challenge textarea + `Reveal/Hide hint` + `Check reasoning` | Click/Input | Toggle hint; evaluate attempt keywords | Displays contextual feedback | None (local) | Implemented |
| `BTN-PUB-016` | `SCR-PUB-001` | Subject switcher pills (6 domains) | Click | Switch active discipline & preview artifact | Updates cards | None | Implemented |
| `BTN-PUB-017` | `SCR-PUB-001` | Peach card `Create your first Learning Space` | Click | Navigate to sign-up | `/signup` | None | Implemented |
| `BTN-PUB-018` | `SCR-PUB-001` | Pricing tier CTAs (`Free`, `Plus`, `Pro`, `Teams`) | Click | Navigate to sign-up with optional `?plan=` | `/signup` (waitlist param unused by backend) | None | Implemented |
| `BTN-PUB-019` | `SCR-PUB-001` | FAQ accordion items | Click | Expand/collapse answer | Toggles `openFaqIdx` | None | Implemented |

### B. Authentication & Onboarding (`SCR-AUTH-*`, `SCR-ONB-001`)

| ID | Screen | Element / Label | Trigger | Expected Action | Destination / Result | Backend Interaction | Status |
|---|---|---|---|---|---|---|---|
| `BTN-AUTH-001` | `SCR-AUTH-001` | Password eye toggle icon | Click | Show/hide password text | Toggles input `type` | None | Implemented |
| `BTN-AUTH-002` | `SCR-AUTH-001` | `Forgot password?` link | Click | Open recovery screen | `/forgot-password` | None | Implemented |
| `BTN-AUTH-003` | `SCR-AUTH-001` | `Log in` submit | Submit | Validate email/pwd; call login API; fallback to demo if offline | `/app` or `state.from`; inline error on fail | `POST /api/auth/login` | Not connected (demo fallback) |
| `BTN-AUTH-004` | `SCR-AUTH-001` | `Explore demo workspace` pill | Click | Enter in-memory demo session | `/app` or `state.from` + toast | None | Implemented |
| `BTN-AUTH-005` | `SCR-AUTH-002` | `Create account` submit | Submit | Validate name/email/pwd/confirm/terms; register | `/onboarding` | `POST /api/auth/register` | Not connected (demo fallback) |
| `BTN-AUTH-006` | `SCR-AUTH-003` | `Send reset link` submit | Submit | Validate email; call forgot-password API | Confirmation panel | `POST /api/auth/forgot-password` | Not connected |
| `BTN-AUTH-007` | `SCR-AUTH-003` | `Preview reset-password screen` | Click | Open reset screen | `/reset-password` | None | Implemented |
| `BTN-AUTH-008` | `SCR-AUTH-004` | `Update password` submit | Submit | Validate matching pwd (≥8 chars); submit token | Confirmation panel | `POST /api/auth/reset-password` | Not connected |
| `BTN-AUTH-009` | `SCR-AUTH-005` | `Confirm email address` | Click | Call verify endpoint if `?token=` present | Confirmed state + link to `/onboarding` | `POST /api/auth/verify-email` | Not connected |
| `BTN-ONB-001` | `SCR-ONB-001` | Topic suggestion chips | Click | Populate topic input | Sets `topic` state | None | Implemented |
| `BTN-ONB-002` | `SCR-ONB-001` | Familiarity / Style / Start-mode option cards | Click | Select option | Highlights border & surface | None | Implemented |
| `BTN-ONB-003` | `SCR-ONB-001` | `Back` / `Skip to workspace` | Click | Step backward or exit onboarding | Previous step or `/app` | None | Implemented |
| `BTN-ONB-004` | `SCR-ONB-001` | `Continue` / `Open Learning Space` | Click | Advance step or create first space | `/app/learning-spaces/:id` (`?tab=assessment` if diagnostic) | Planned (currently in-memory) | Implemented |

### C. Workspace Shell & Pages (`SCR-APP-001` to `SCR-APP-008`)

| ID | Screen | Element / Label | Trigger | Expected Action | Destination / Result | Backend Interaction | Status |
|---|---|---|---|---|---|---|---|
| `BTN-NAV-001` | Workspace shell | Sidebar nav links (7 links) | Click | Navigate to workspace route | Respective `/app/*` route | None | Implemented |
| `BTN-NAV-002` | Workspace shell | Mobile drawer `Menu` / `X` | Click | Open/close sidebar drawer | Drawer overlay | None | Implemented |
| `BTN-NAV-003` | Workspace shell | Sign-out icon button (`LogOut`) | Click | Revoke session and clear user state | `/login` | `POST /api/auth/logout` | Not connected (clears demo state) |
| `BTN-NAV-004` | Workspace shell | Top bar `+ New space` pill | Click | Open spaces list with create modal | `/app/learning-spaces?new=1` | None | Implemented |
| `BTN-HOME-001` | `SCR-APP-001` | `Create Learning Space` pill | Click | Open create modal | `/app/learning-spaces?new=1` | None | Implemented |
| `BTN-HOME-002` | `SCR-APP-001` | `Open Learning Space` / `Jump to experiment →` | Click | Open featured active space | `/app/learning-spaces/:id` (`?tab=experiment`) | None | Implemented |
| `BTN-HOME-003` | `SCR-APP-001` | Space cards / Recent activity rows | Click | Open referenced Learning Space | `/app/learning-spaces/:id` | None | Implemented |
| `BTN-HOME-004` | `SCR-APP-001` | `Restore sample spaces` (empty state) | Click | Reset in-memory sample spaces | Populates workspace | None | Implemented |
| `BTN-LIST-001` | `SCR-APP-002` | Search input (`Search spaces…`) | Input | Filter by title/subject/goal | Updates visible list | None | Implemented |
| `BTN-LIST-002` | `SCR-APP-002` | Status filter pills (`active`, `completed`, `archived`, `all`) | Click | Filter spaces by status | Updates visible list | None | Implemented |
| `BTN-LIST-003` | `SCR-APP-002` | View toggle icons (`LayoutGrid` / `List`) | Click | Toggle grid/list layout | Updates container layout | None | Implemented |
| `BTN-LIST-004` | `SCR-APP-002` | `Create Learning Space` + Modal submit | Click/Submit | Create space in memory & open it | `/app/learning-spaces/:id` + toast | Planned | Implemented |
| `BTN-LIST-005` | `SCR-APP-002` | Rename icon (`Pencil`) + Modal submit | Click/Submit | Rename space in memory | Updates title + toast | Planned | Implemented |
| `BTN-LIST-006` | `SCR-APP-002` | Archive/Restore icon (`Archive`) | Click | Toggle `archived` ↔ `active` | Updates status + toast | Planned | Implemented |
| `BTN-LIST-007` | `SCR-APP-002` | Delete icon (`Trash2`) + Confirm dialog | Click | Confirm & delete space | Removes space + activity + toast | Planned | Implemented |
| `BTN-SPACE-001` | `SCR-APP-003` | `← All Learning Spaces` | Click | Return to list | `/app/learning-spaces` | None | Implemented |
| `BTN-SPACE-002` | `SCR-APP-003` | 7 module tabs (`Overview`..`Progress`) | Click | Switch active module tab | Updates `?tab=` query | None | Implemented |
| `BTN-SPACE-003` | `SCR-APP-003` | `LearningMap` concept nodes | Click | Select concept across Overview/Explore/Learn | Updates active concept | None | Implemented |
| `BTN-SPACE-004` | `SCR-APP-003` | Concept status dropdown (`Learn` tab) | Change | Update node status | Logs activity in memory | Planned | Implemented |
| `BTN-SPACE-005` | `SCR-APP-003` | `Mark understood` pill (`Learn` tab) | Click | Set node status to `understood` | Toast + progress update | Planned | Implemented |
| `BTN-SPACE-006` | `SCR-APP-003` | Experiment lab controls (`Experiment` tab) | Click/Toggle/Range | Local interactive simulation (`api-lab`, `distribution-lab`, `tradeoff-lab`, `dialogue-lab`) | Live output update | None | Implemented |
| `BTN-SPACE-007` | `SCR-APP-003` | Challenge selector / `Need a hint?` / `Submit attempt` (`Solve` tab) | Click | Reveal staged hints; evaluate attempt; append attempt history | Updates skills & toast | Planned (AI backend) | Implemented |
| `BTN-SPACE-008` | `SCR-APP-003` | Assessment option buttons (`Assessment` tab) | Click | Record choice & show rationale | Updates `completedAssessmentIds` | Planned | Implemented |
| `BTN-EXP-001` | `SCR-APP-004` | Domain filter pills + `Start Learning Space` | Click | Filter catalog; clone direction into new space | `/app/learning-spaces/:id` | Planned | Implemented |
| `BTN-PROF-001` | `SCR-APP-006` | `Edit profile` / `Save changes` / `Cancel` | Click/Submit | Toggle inline edit form; save patch | Updates user + toast | `PATCH /api/profile` | Not connected (demo fallback) |
| `BTN-SET-001` | `SCR-APP-007` | Settings section nav (7 sections) | Click | Switch active settings panel | Renders selected section | None | Implemented |
| `BTN-SET-002` | `SCR-APP-007` | Theme (`light`/`dark`/`system`) & Density (`comfortable`/`compact`) pills | Click | Apply `data-theme` / `data-density` on `<html>` | Immediate UI update | `PATCH /api/preferences` | Not connected (in-memory) |
| `BTN-SET-003` | `SCR-APP-007` | Notification toggles & Learning selects | Toggle/Change | Update local `preferences` state | Immediate state update | `PATCH /api/preferences` | Not connected (in-memory) |
| `BTN-SET-004` | `SCR-APP-007` | `Sign out of all devices` + confirm dialog | Click | Revoke all sessions | `/login` | `POST /api/auth/logout-all` | Not connected (demo clears user) |
| `BTN-SET-005` | `SCR-APP-007` | `Clear samples` / `Restore` (`Privacy & data`) | Click | Toggle empty workspace demo state | Empties/restores spaces | None | Implemented |
| `BTN-SET-006` | `SCR-APP-007` | `Delete account` + confirm dialog | Click | Confirm & end demo session | `/` | `DELETE /api/account` | Not connected (demo clears user) |
| `BTN-HELP-001` | `SCR-APP-008` | `Open Settings` pill | Click | Navigate to Settings | `/app/settings` | None | Implemented |

---

## 6. Form and Input Specifications

| Form | Field | Required | Validation | Data Type | Error Behaviour |
|---|---|---|---|---|---|
| Registration (`/signup`) | Full name | Yes | Length ≥ 2 | `string` | Inline banner alert |
| Registration (`/signup`) | Email address | Yes | Non-empty, includes `@` | `string` | Inline banner alert |
| Registration (`/signup`) | Password | Yes | Length ≥ 8 | `string` | Inline banner alert |
| Registration (`/signup`) | Confirm password | Yes | Matches password | `string` | Inline banner alert |
| Registration (`/signup`) | Terms checkbox | Yes | Must be checked | `boolean` | Inline banner alert |
| Login (`/login`) | Email address | Yes | Non-empty, includes `@` | `string` | Inline banner alert |
| Login (`/login`) | Password | Yes | Length ≥ 6 | `string` | Inline banner alert |
| Forgot Password | Email address | Yes | Non-empty, includes `@` | `string` | Inline alert |
| Reset Password | New password / Confirm | Yes | ≥ 8 chars, must match | `string` | Inline alert |
| Onboarding (`/onboarding`) | Topic | Yes (step 1) | Length ≥ 2 | `string` | Disables `Continue` |
| Onboarding (`/onboarding`) | Familiarity, Goal, Style, Start mode | Optional/Default | Default preselected | `string` / enum | — |
| Create/Rename Space | Title | Yes | Non-empty trimmed | `string` | HTML `required` |
| Create Space | Subject, Goal, Style, Sandbox | Optional | Defaults provided | `string` / enum | — |
| Profile Edit | Full name, Username, Bio, Interests | Optional | Comma-separated interests | `string` / `string[]` | Toast on error |
| Challenge (`Solve`) | Attempt text | Yes | Non-empty trimmed | `string` | Disables `Submit attempt` |

**Standard input behaviours:** Password fields include accessible eye show/hide buttons. Submit buttons show `loading` spinner and disable during async requests. Destructive actions (`Delete Learning Space`, `Delete account`, `Sign out of all devices`) require confirmation via `ConfirmDialog`.

---

## 7. Complete User Workflows

1. **New visitor registering:** `/` → `Get started` → `/signup` → validate fields → `POST /api/auth/register` (or demo fallback) → `/onboarding`.
2. **Existing user logging in:** `/` → `Log in` → `/login` → `POST /api/auth/login` (or `Explore demo workspace`) → `/app` (or `state.from`).
3. **Password recovery:** `/login` → `Forgot password?` → `/forgot-password` → `POST /api/auth/forgot-password` → email link (backend `TBD`) → `/reset-password?token=...` → `POST /api/auth/reset-password` → `/login`.
4. **First-time onboarding:** `/onboarding` steps 1–5 → creates first Learning Space → opens `/app/learning-spaces/:id` (or `?tab=assessment` if diagnostic selected).
5. **Creating a Learning Space:** `/app/learning-spaces` → `Create Learning Space` modal → submits title/subject/goal/style/sandbox → navigates to `/app/learning-spaces/:id`.
6. **Opening & navigating a Learning Space:** Click any space card → `?tab=` switches between Overview, Learn, Explore, Experiment, Solve, Assessment, Progress.
7. **Following a learning path:** Click suggested `Next` node on `LearningMap` → read explanation in `Learn` → mark `understood` → move to next connected node.
8. **Exploring concepts:** Open `Explore` tab → click connected nodes → inspect branch summary and related questions.
9. **Performing an experiment:** Open `Experiment` tab → manipulate HTTP method/endpoint/cookie/idempotency (or outlier/quantum/register controls) → inspect response & teaching note.
10. **Solving a challenge:** Open `Solve` tab → type attempt → optionally reveal staged hints → `Submit attempt` → contextual feedback + attempt appended to history; `demonstrated` outcome adds skill to Progress.
11. **Completing an assessment:** Open `Assessment` tab → choose option → immediate rationale shown → recorded in `completedAssessmentIds`.
12. **Checking progress:** Open `/app/progress` → review cross-space concept counts, space progress bars, demonstrated skills, and assessment history.
13. **Editing a profile:** `/app/profile` → `Edit profile` → update name/username/bio/interests → `Save changes` (`PATCH /api/profile`).
14. **Changing settings:** `/app/settings` → switch tabs → update theme, density, notifications, or learning preferences (live in UI; persistence `Not connected`).
15. **Managing sessions:** `/app/settings` → `Security` → `Sign out of all devices` → confirm (`POST /api/auth/logout-all`). Individual session revocation endpoint planned (`DELETE /api/sessions/{id}`).
16. **Logging out:** Sidebar footer sign-out icon → `POST /api/auth/logout` → clears session → `/login`.
17. **Deleting an account:** `/app/settings` → `Privacy & data` → `Delete account` → confirm (`DELETE /api/account` planned; demo clears session → `/`).

---

## 8. Learning Space Functional Specification

| Module | Purpose | Current Behaviour |
|---|---|---|
| **Overview** | Orient learner around goal, current state, and suggested next step | Goal card, understood count, interactive `LearningMap`, next recommended concept card |
| **Learn** | Structured concept explanations & examples | Concept rail, status selector dropdown, multi-paragraph explanation, key example block, `Mark understood` action |
| **Explore** | Inspect relationships & neighbouring questions | Interactive `LearningMap` + selected branch card + related inquiry questions |
| **Experiment** | Hands-on manipulation of variables/inputs | `api-lab` (HTTP simulator), `distribution-lab` (outlier mean vs median slider), `tradeoff-lab` (CPU time-slice slider), `dialogue-lab` (tu/vous register switcher) |
| **Solve** | Practical challenges without giving away answers | Challenge list, answer textarea, progressive hint reveals, keyword-based demo feedback, attempt history |
| **Assessment** | Diagnostics, topic checks, and synthesis questions | Multiple-choice checks with per-option rationale; persisted in session state |
| **Progress** | Honest separation of mastery vs exposure | Demonstrated skills list alongside uncertain/needs-practice areas |

- **Concept-node states (6):** `not-started`, `ready`, `in-progress`, `understood`, `needs-practice`, `completed`.
- **Progress calculation principle:** Counted from concepts explicitly marked `understood` or `completed` — never fabricated from clicks or time spent.
- **Adaptive difficulty & AI feedback:** `Planned` (backend-controlled AI layer). Current frontend uses deterministic local evaluation for `Solve` and `Experiment`.

---

## 9. Authentication and Security Specification

- **Password hashing (Planned backend):** Argon2id; never store plaintext passwords.
- **Session cookies (Planned backend):** Cryptographically random opaque session tokens; only hashed tokens stored in `sessions`; sent as `Secure; HttpOnly; SameSite=Lax` (or `Strict`) cookies.
- **Frontend storage rule (Implemented):** Zero auth tokens or passwords stored in `localStorage` or `sessionStorage`.
- **Session lifecycle (Planned):** Expiry, rotation on password reset, single-session logout (`POST /api/auth/logout`), and global revocation (`POST /api/auth/logout-all`).
- **Authorisation:** Frontend `ProtectedRoute` is for UX only; every backend API endpoint must enforce authenticated `user_id` ownership checks.
- **Email verification & password reset:** Token-based flows (`email_verification_tokens`, `password_reset_tokens`) storing only hashed tokens; requires configuring an email provider (`TBD`).
- **CSRF / Origin checks / Rate limiting / Duplicate email handling:** Required on FastAPI backend (`Planned`).

---

## 10. Backend API Contract

All requests use `credentials: "include"`. Current status: **Not connected** (client methods defined in `src/services/authApi.ts`).

| Method | Endpoint | Purpose | Auth | Request | Response | Errors |
|---|---|---|---|---|---|---|
| `POST` | `/api/auth/register` | Create user account & session | Public | `{ full_name, email, password }` | `User` | `400`, `409` (duplicate email), `429` |
| `POST` | `/api/auth/login` | Authenticate & set session cookie | Public | `{ email, password }` | `User` | `401`, `429` |
| `POST` | `/api/auth/logout` | Revoke current session | Cookie | — | `204` | `401` |
| `POST` | `/api/auth/logout-all` | Revoke all user sessions | Cookie | — | `204` | `401` |
| `GET` | `/api/auth/me` | Return authenticated user | Cookie | — | `User` | `401` |
| `POST` | `/api/auth/forgot-password` | Request reset email | Public | `{ email }` | `{ message }` | `400`, `429` |
| `POST` | `/api/auth/reset-password` | Reset password with token | Public | `{ token, new_password }` | `{ message }` | `400`, `410` |
| `POST` | `/api/auth/verify-email` | Verify email with token | Public | `{ token }` | `{ message }` | `400`, `410` |
| `POST` | `/api/auth/resend-verification` | Resend verification email (Planned) | Cookie | — | `{ message }` | `401`, `429` |
| `GET` | `/api/profile` | Fetch learner profile | Cookie | — | `User` | `401` |
| `PATCH` | `/api/profile` | Update name/username/bio/interests | Cookie | `{ full_name?, username?, bio?, interests? }` | `User` | `400`, `401`, `409` |
| `GET` | `/api/preferences` | Fetch user preferences | Cookie | — | `UserPreferences` | `401` |
| `PATCH` | `/api/preferences` | Update user preferences | Cookie | `Partial<UserPreferences>` | `UserPreferences` | `400`, `401` |
| `GET` | `/api/sessions` | List active sessions (Planned) | Cookie | — | `Session[]` | `401` |
| `DELETE` | `/api/sessions/{id}` | Revoke specific session (Planned) | Cookie | — | `204` | `401`, `404` |
| `DELETE` | `/api/account` | Delete account & cascade data (Planned) | Cookie | `TBD` | `204` | `401` |

*Future Learning Space CRUD endpoints (`/api/learning-spaces/*`): `TBD` / Planned.*

### AI & Subscription Endpoints (Implemented)
| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| `GET` | `/api/ai/status` | Report whether Gemini is configured and active model ID | Cookie |
| `POST` | `/api/ai/explain` | Concept Explainer (`concept_explainer` profile) | Cookie |
| `POST` | `/api/ai/hint` | Socratic Tutor (`socratic_tutor` profile) | Cookie |
| `POST` | `/api/ai/generate-question` | Problem Generator (`problem_generator` profile) | Cookie |
| `POST` | `/api/ai/evaluate` | Answer Evaluator (`answer_evaluator` profile) | Cookie |
| `POST` | `/api/ai/recommend` | Learning Guide (`learning_guide` profile) | Cookie |
| `POST` | `/api/ai/conversation` | Mode-guided learning conversation | Cookie |
| `GET` | `/api/plans` | List Free, Plus, and Team plan definitions | Public |
| `POST` | `/api/plans/select` | Activate Free plan (`plus`/`team` return 400: payments coming soon) | Cookie |

---

## 11. Database Specification (Planned — Neon PostgreSQL)

All user-owned records **must** be queried and mutated scoped by the authenticated `user_id`.

| Entity | Purpose | Key Fields (final types `TBD` where noted) | Constraints / Notes |
|---|---|---|---|
| `users` | Auth identity | `id (PK)`, `email (unique)`, `password_hash`, `email_verified`, `plan`, `created_at` | Argon2 hash only |
| `profiles` | Public/learner metadata | `user_id (PK, FK → users.id)`, `full_name`, `username (unique, nullable)`, `bio`, `interests` | 1:1 with `users` |
| `sessions` | Server-side sessions | `id (PK)`, `user_id (FK → users.id)`, `token_hash (unique)`, `expires_at`, `revoked_at`, `created_at` | Index on `user_id`, `token_hash` |
| `email_verification_tokens` | Email verification | `id (PK)`, `user_id (FK)`, `token_hash (unique)`, `expires_at`, `used_at` | Hashed token only |
| `password_reset_tokens` | Password resets | `id (PK)`, `user_id (FK)`, `token_hash (unique)`, `expires_at`, `used_at` | Hashed token only |
| `user_preferences` | Settings & style | `user_id (PK, FK → users.id)`, `language`, `explanation_style`, `preferred_difficulty`, `theme`, `density`, `notifications (JSONB)` | 1:1 with `users` |
| `learning_spaces` | Core workspace entity | `id (PK)`, `user_id (FK → users.id)`, `title`, `subject`, `goal`, `familiarity`, `status`, `updated_at` | Index on `user_id` |

*Additional learning entities (concept nodes, edges, challenge attempts, assessment responses, activity logs): `TBD`.*

```mermaid
erDiagram
    users ||--|| profiles : has
    users ||--|| user_preferences : has
    users ||--o{ sessions : owns
    users ||--o{ email_verification_tokens : owns
    users ||--o{ password_reset_tokens : owns
    users ||--o{ learning_spaces : owns
```

---

## 12. Settings, Profile, and Subscription Behaviour

- **Profile (`SCR-APP-006`)**: Editing works in demo memory (`PATCH /api/profile` prepared).
- **Appearance (`SCR-APP-007`)**: Light / Dark / System theme and Comfortable / Compact density apply **live** to `document.documentElement`. Persistence is `Not connected`.
- **Notifications & Learning preferences**: Toggle/select controls update local `WorkspaceContext` state. Persistence is `Not connected`.
- **Account & Security**: Password update and session revocation call prepared API shapes when connected; otherwise show demo notices.
- **Privacy & data**: Clear/restore demo spaces works immediately; data export is a placeholder toast (`Planned`).
- **Subscription**: Displays current plan (`Free` by default). No prices, usage limits, or billing controls are configured (`TBD`).

---

## 13. UI States and Error Handling

| State | Expected Behaviour | Primary Locations |
|---|---|---|
| Loading | Centered subtle spinner (`LoadingState`) or button spinner | `ProtectedRoute`, form submit buttons |
| Empty | Calm editorial `EmptyState` with primary recovery CTA | `/app`, `/app/learning-spaces`, empty tabs |
| Success | Quiet bottom-right toast (`ToastContext`) | Create/rename/archive/save/check actions |
| Error | Inline alert text (`role="alert"`) or toast | Auth forms, API failures |
| Disabled | 45% opacity, `cursor-not-allowed`, ignored clicks | Incomplete onboarding/challenge forms |
| Offline / Network | Transparent demo fallback on login/register + `DemoBanner` | `AuthContext`, `WorkspaceLayout` |
| Not found | Dedicated empty state with back link | Unknown `/app/learning-spaces/:id` |
| Confirmation required | `ConfirmDialog` modal before destructive/global actions | Delete space, Delete account, Logout all |
| Permission denied / Session expired | Handled via `403` / `401` `ApiError` responses | Backend integration (`Planned`) |

---

## 14. Responsive and Interaction Behaviour

- **Desktop (1280px–1440px+):** Full floating hero collage with subtle pointer parallax; sticky `256px` workspace sidebar; multi-column grids.
- **Tablet (~768px):** Simplified spacing; floating artifacts collapse to horizontal swipeable carousel; sidebar converts to slide-in drawer below `lg` (`1024px`).
- **Mobile (360px–390px):** Single-column stacking, full-width form controls, expandable top nav, horizontally scrollable `LearningMap` (`min-w-[600px]`) and tab rails without page-level horizontal overflow.
- **Motion:** Gentle `180–640ms` transitions, staggered `Reveal` via `IntersectionObserver`, weightless hero float keyframes. Global `@media (prefers-reduced-motion: reduce)` disables all animations and parallax.

---

## 15. Functional Acceptance Checklist

- [ ] All public nav links, footer links, and auth links navigate cleanly without dead controls.
- [ ] Unauthenticated access to `/app/*` redirects to `/login` and preserves `state.from`.
- [ ] Registering 5 distinct accounts creates isolated user records (requires backend).
- [ ] Login sets `HttpOnly` cookie and survives full page reload via `GET /api/auth/me` (requires backend).
- [ ] Logout and logout-all revoke server-side sessions and clear access (requires backend).
- [ ] One user cannot read, rename, archive, or delete another user’s Learning Space (requires backend).
- [ ] Profile edits and preferences persist across reloads (requires backend).
- [ ] Theme (`light`/`dark`/`system`) and density (`comfortable`/`compact`) apply immediately.
- [ ] Learning Space tabs (`Overview`–`Progress`) update `?tab=` and render interactive content.
- [ ] `LearningMap`, `ApiExperimentLab`, `DistributionLab`, `TradeoffLab`, and `DialogueLab` respond interactively.
- [ ] Empty workspace states render cleanly after clearing demo spaces and restore cleanly.
- [ ] Mobile layouts (`360px`–`390px`) show zero unintended horizontal page overflow.

---

## 16. Implementation Priorities

1. **Phase 1 — Core application & real authentication:** FastAPI + Neon PostgreSQL setup, Alembic migrations, Argon2 hashing, `HttpOnly` cookie sessions, `/api/auth/*` endpoints, CSRF/origin checks, rate limiting. *(Dependency for all phases.)*
2. **Phase 2 — Workspace, profile & settings persistence:** Connect `/api/profile`, `/api/preferences`, `/api/sessions`, `/api/account`, and `learning_spaces` CRUD.
3. **Phase 3 — Learning Space persistence:** Define DB schema for concept nodes, edges, challenge attempts, assessment answers, and activity logs (`TBD`).
4. **Phase 4 — AI-powered adaptive learning:** Backend-controlled AI service for adaptive explanations, staged hints, feedback, and concept-graph generation.
5. **Phase 5 — Subscriptions & advanced features:** Billing provider integration, plan limits, Teams/Education roles, email delivery & data export.

---

## 17. Instructions for AI Coding Agents

- Treat **`MOSAIC_PROJECT_SPEC.md`** as the primary functional specification.
- Treat the actual **source code (`src/`)** as the record of what is currently implemented.
- Treat **`DESIGN.md`** as the visual design authority (do not introduce new brand colors, bold serif headings, or generic SaaS templates).
- **Never** invent missing API endpoints, database columns, subscription prices, or fabricated metrics.
- Preserve established routes, component IDs, and the FastAPI + Neon PostgreSQL cookie-session architecture.
- Implement one logical phase at a time without breaking existing working flows.
- Update this specification whenever routes, contracts, or architecture change.

---

## 18. Subject-Aware Adaptive Learning Engine (Redesigned)

> **Status:** Implemented (Backend + Neon Migration `e5a2b9c8d704` + Frontend)
> **Core Principle:** **Be strict about WHAT needs to be learned, adaptive about HOW it is learned.**

### Architecture Overview (`backend/app/learning/`)
- **`schemas.py`**: Pydantic v2 contracts for `GoalAnalysis`, `CurriculumDocument` (`Module → Topic → Subtopic → Learning Objectives`), `ApplicationTrack`, `CurriculumValidationReport`, `TopicProgressState`, and subject-adapted `TopicLesson`.
- **`goal_analyzer.py`**: Parses natural-language learner goals (with Gemini JSON + heuristic fallback) into subject domain, objective, scope, required depth, implementation language, exam/syllabus constraints, prerequisites, and an optional clarifying question *only* when genuinely ambiguous.
- **`blueprints.py`**: Curated essential domain structures for:
  - **Programming Languages (Python)**: 8 core modules, 23 topics, 62 subtopics + 4 optional application tracks (`Web Development & APIs`, `Machine Learning & Deep Learning`, `Data Science & Analytics`, `Automation & Scripting`).
  - **Data Structures & Algorithms (language-aware, e.g. C)**: 11 modules, 34 topics, 27 subtopics — with every sorting algorithm (`Bubble`, `Selection`, `Insertion`, `Merge`, `Quick`, `Heap`, `Counting`, `Radix`) as an independently accessible topic and C memory/pointer/struct context.
  - **Mathematics (Calculus)**: 7 modules, 20 topics, 13 subtopics covering prerequisites, limits & continuity, differentiation (meaning, geometry, limit definition, rules, derivations, applications), integration (Riemann sums, FTC, techniques, applications), and optional extensions.
  - **Operating Systems**: 4 core modules covering kernel/syscalls, processes/threads, CPU scheduling, synchronization, deadlocks, virtual memory, page replacement, and file systems.
  - Domains without a curated blueprint expand via Gemini and are honestly marked `partial-unverified`.
- **`validator.py`**: Deterministic checks for duplicate titles, broken prerequisite references, prerequisite cycles (Kahn's algorithm), ordering issues, missing essential blueprint topics, superficial lessons, and completeness honesty.
- **`curriculum_builder.py`**: Merges blueprint + AI expansion, computes the adaptive `learning_path` separately from the full curriculum (never marking `skipped` topics as `mastered`), projects module nodes to `concepts` for `LearningMap` compatibility, and supports non-destructive curriculum expansion.
- **`lesson_generator.py`**: Generates subject-adapted, persisted `TopicLesson` records via Gemini `generate_json` (same retry/timeout guarantees in `backend/app/ai/client.py`).

### Database Migration (`e5a2b9c8d704`) — Additive Only
- Added on `learning_spaces`: `goal_analysis` (JSONB), `curriculum` (JSONB), `learning_path` (JSONB), `selected_track_id` (VARCHAR), `curriculum_version` (INT).
- Added table `topic_lessons`: user-owned, space-scoped persisted lessons (`user_id`, `space_id`, `topic_id`, `lesson_data`, `source_type`, `quality_checks`, unique on `(user_id, space_id, topic_id)`).

### Learning Engine API Endpoints
- `POST /api/spaces/analyze-goal`
- `POST /api/spaces` *(now builds subject-aware curriculum + adaptive path)*
- `PATCH /api/spaces/{space_id}/track`
- `POST /api/spaces/{space_id}/curriculum/expand`
- `PATCH /api/spaces/{space_id}/topics/{topic_id}/progress`
- `GET /api/spaces/{space_id}/topics/{topic_id}/lesson`
- `POST /api/spaces/{space_id}/topics/{topic_id}/lesson`
- `POST /api/spaces/{space_id}/tutor`

### Controlled Topic-Connected Interactive Labs (`src/components/learning/InteractiveLabs.tsx`)
- `sorting-lab` (Bubble, Selection, Insertion, Merge, Quick Sort step animation)
- `binary-search-lab` (low/mid/high boundary explorer)
- `stack-lab` (push/pop, overflow & underflow)
- `linked-list-lab` (nodes, head/tail insertion, deletion, pointers)
- `recursion-lab` (call stack push/unwind trace)
- `calculus-graph-lab` (secant → tangent derivative explorer)
- Plus existing `api-lab`, `distribution-lab`, `tradeoff-lab`, `dialogue-lab`.

### Known Limitations / Remaining Work
- Curated blueprints currently cover Python, DSA, Calculus, and Operating Systems; other languages/subjects (e.g. Chemistry, Economics, foreign languages) rely on AI expansion marked `partial-unverified`.
- Diagnostic assessments that auto-propose skipping known topics and adaptive difficulty recalibration over time remain planned enhancements.
- Live browser visual QA across all three generated spaces and every interactive lab has not yet been performed.

---

## Verification & Unverified Items

- **Verified against source code & live services:**
  - Alembic migration `e5a2b9c8d704` applied to Neon PostgreSQL cleanly with zero data loss.
  - Frontend `tsc --noEmit -p tsconfig.app.json && npm run build` passed (`dist/` built cleanly).
  - Unit tests: `tests/test_learning_engine.py` (5/5 OK) and `tests/test_ai_client_reliability.py` (8/8 OK).
  - Live Gemini lesson generation verified on Merge Sort (C): produced structured sections, C code, complexity analysis, worked example, and knowledge check (4,246 tokens).
- **Unverified / pending:** Visual browser walkthrough of dark/light/mobile layouts for the redesigned Learning Space UI; curated blueprints for additional disciplines beyond Python, DSA, Calculus, and OS.
