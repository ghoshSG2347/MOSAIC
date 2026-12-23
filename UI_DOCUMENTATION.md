# MOSAIC UI/UX Documentation

> Source audit of the repository implementation. Claims below are based on source inspection; no browser session was run. “Working” means the source wires an interaction to an implemented local state change or API call, not that a live server/browser outcome was verified.

## Contents

1. [Product overview](#1-product-overview)
2. [Project structure](#2-project-structure)
3. [Application architecture](#3-application-architecture)
4. [Global layout and navigation](#4-global-layout-and-navigation)
5. [Complete page inventory](#5-complete-page-inventory)
6. [Page-by-page documentation](#6-page-by-page-documentation)
7. [Learning Space deep dive](#7-learning-space-deep-dive)
8. [Interactive element inventory](#8-interactive-element-inventory)
9. [User journeys and navigation flows](#9-user-journeys-and-navigation-flows)
10. [Design system](#10-design-system)
11. [Responsive behaviour](#11-responsive-behaviour)
12. [Data and state behaviour](#12-data-and-state-behaviour)
13. [Functional completeness audit](#13-functional-completeness-audit)
14. [UX problems and improvement opportunities](#14-ux-problems-and-improvement-opportunities)
15. [Current Implementation vs Product Vision](#15-current-implementation-vs-product-vision)
16. [Outstanding questions and runtime verification checklist](#16-outstanding-questions-and-runtime-verification-checklist)
17. [Appendix: source file reference index](#17-appendix-source-file-reference-index)

## 1. Product overview

MOSAIC’s stated product promise in the supplied brief is “Learn by interacting, not just consuming.” The repository contains a React learning workspace with Learning Spaces, curriculum and topic lessons, AI-backed tutor and generation endpoints, practice/assessment flows, activity history, profile/preferences and authentication. The interface implements several adaptive-learning primitives (topic status, suggested next topic, track selection, familiarity and explanation preference). It does not expose a complete, demonstrably adaptive teaching loop: the source does not show an adaptive model updating teaching approach from measured misconceptions, and several sections have much thinner functionality than Learn.

This document describes the current source, not the intended future product. API integrations are described as implemented client/server paths; successful live operation depends on runtime configuration and backend availability.

## 2. Project structure

| Area | Responsibility / important files |
|---|---|
| Frontend bootstrap | `src/main.tsx`, `src/App.tsx`, `index.html`, `vite.config.ts` |
| Pages | `src/pages/LandingPage.tsx`; auth pages under `src/pages/auth`; onboarding; workspace pages under `src/pages/workspace` |
| Shared layout | `src/components/layout/MarketingNav.tsx`, `MarketingFooter.tsx`, `WorkspaceLayout.tsx`, `ProtectedRoute.tsx` |
| Learning UI | `src/components/learning/LearningMap.tsx`, `TopicLessonView.tsx`, `InteractiveLabs.tsx`, `ConceptQuiz.tsx`, `ContextualTutorPanel.tsx`, `ApiExperimentLab.tsx` |
| Reusable UI | `src/components/ui/*` (buttons, cards, fields, modal, badges, empty/loading state, logo) |
| State | `src/context/AuthContext.tsx`, `WorkspaceContext.tsx`, `ThemeContext.tsx`, `ToastContext.tsx` |
| API client | `src/services/api.ts`, `authApi.ts`, `spacesApi.ts`, `aiApi.ts`, `plansApi.ts` |
| Theme | `src/styles/tokens.css`, `src/styles/global.css` |
| Fixture/content data | `src/data/demoData.ts`, `landingData.ts` |
| Backend | FastAPI app under `backend/app`; learning builders under `backend/app/learning`; AI orchestration under `backend/app/ai`; routes under `backend/app/api/routes` |

## 3. Application architecture

`src/main.tsx` mounts React in `StrictMode` and imports global CSS. `src/App.tsx` nests Theme, Toast, Auth and Workspace providers around `BrowserRouter`. It declares the 14 routes in the route table and sends unmatched paths to `/`.

`ProtectedRoute` gates workspace routes on authentication/loading state. The workspace shell (`WorkspaceLayout`) owns mobile drawer and plan-modal visibility and renders shared navigation. Detail-page tab state is represented in `?tab=` on the existing route, not as separate route paths.

`AuthContext` owns the current user, initial session check, backend mode and login/register/logout actions. `WorkspaceContext` owns spaces, activity, preferences, loading/error and mutations. Page-local UI state handles forms, selected tabs/topics, menus and modal visibility. Theme and density are managed in `ThemeContext` and persisted as browser preferences (theme preferences are synchronized with user preferences when signed in; see implementation for details).

`apiRequest` uses `fetch`, JSON, `credentials: 'include'`, abort timeouts and structured API errors. Frontend calls target `/api/...`; `VITE_API_BASE_URL` can provide a base URL. No secrets are included here. Backend source includes FastAPI routes for auth, profile, plans, spaces and AI; it also includes SQLAlchemy models/migrations and Neon/PostgreSQL configuration. Live connectivity, provider configuration and deployed database state cannot be established by static inspection.

## 4. Global layout and navigation

The marketing landing page has a marketing navigation/footer. Auth and onboarding pages use a centered narrow content layout with a MOSAIC logo and a “Back to overview” link. Authenticated views use a workspace sidebar at large widths and a top bar/menu button with a drawer on small widths. The sidebar provides workspace destinations (home, Learning Spaces, Explore, Progress), profile/settings/help destinations and sign-out; there is also a create-space affordance and plan selection entry point.

`WorkspaceLayout` contains the shared shell and a mobile drawer overlay. Current sidebar width and exact navigation labels are defined in that file’s Tailwind classes; there is no standalone sidebar token. All workspace pages inherit a constrained content container and page heading/action pattern.

## 5. Complete page inventory

| Route | Page / access | Source | Notes |
|---|---|---|---|
| `/` | Marketing landing / public | `src/pages/LandingPage.tsx` | Long-form editorial marketing page; exact section content is data-backed by landing data. |
| `/login` | Login / public | `src/pages/auth/LoginPage.tsx` | Email/password form. |
| `/signup` | Account creation / public | `src/pages/auth/SignupPage.tsx` | Name, email, password confirmation and terms checkbox. |
| `/reset-password` | Password reset / public | `src/pages/auth/ResetPasswordPage.tsx` | Token comes from query string. |
| `/verify-email` | Email verification / public | `src/pages/auth/VerifyEmailPage.tsx` | Token comes from query string. |
| `/onboarding` | Learning Space onboarding | `src/pages/onboarding/OnboardingPage.tsx` | Five-step client-side flow and creation call. |
| `/app` | Workspace home / protected | `src/pages/workspace/WorkspaceHomePage.tsx` | Dashboard and activity. |
| `/app/learning-spaces` | Learning Space collection / protected | `src/pages/workspace/LearningSpacesPage.tsx` | Search/filter, grid/list, create, rename, archive/restore, delete. `?new=1` opens creation modal. |
| `/app/learning-spaces/:id` | Learning Space / protected | `src/pages/workspace/LearningSpaceDetailPage.tsx` | Seven query-param tabs. |
| `/app/explore` | Explore / protected | `src/pages/workspace/ExplorePage.tsx` | Filter curated directions and start a space. |
| `/app/progress` | Progress / protected | `src/pages/workspace/ProgressPage.tsx` | Roll-up concepts and activity from workspace data. |
| `/app/profile` | Profile / protected | `src/pages/workspace/ProfilePage.tsx` | Edit profile fields. |
| `/app/settings` | Settings / protected | `src/pages/workspace/SettingsPage.tsx` | Account, preferences, plan and data controls. |
| `/app/help` | Help & Support / protected | `src/pages/workspace/HelpSupportPage.tsx` | Help content and settings navigation. |
| `*` | Fallback | `src/App.tsx` | Redirects to `/`; not a content page. |

Count: 14 explicit application routes, plus one wildcard fallback. Learning Space tabs are views within one route rather than additional routes.

## 6. Page-by-page documentation

### Landing page

**Route:** `/`.

**Purpose:** Introduces MOSAIC and directs visitors to sign up or log in. **Layout/sections:** Editorial hero and subsequent marketing sections assembled from `landingData.ts`, with marketing nav/footer, large serif headings, reveal/scroll effects and visual artifacts. **Components:** `MarketingNav`, `MarketingFooter`, `Logo`, `Reveal`; scroll/parallax hooks. **Interactions/navigation:** Header and CTA links navigate to signup/login or in-page sections; any non-link visual artifact is decorative. **Data:** Mostly local static landing content. **States:** No network-backed landing loading/error state. **Responsive:** Fluid/clamped typography, responsive layout utilities and reduced-motion handling; exact behaviour needs browser inspection. **Observations:** Marketing claims should not be read as proof that the corresponding product capabilities are shipped.

### Login

**Route:** `/login`.

**Purpose/layout:** `AuthShell` centers the title, subtitle, form card and account link. **Sections/components:** Email and password fields, inline validation/error, submit, signup link. **Interactions:** Validates email shape and six-character minimum, calls `useAuth().login`, disables while submitting, toast + redirects to previous protected destination or `/app`. **Navigation:** Back to overview `/`, create account `/signup`; no forgot-password entry is rendered despite a reset route existing. **Data/states:** Server session API; empty, validation, API error and submitting states. **Responsive:** Narrow max 440px shell with padded viewport. **Observation:** Reset-password route is not reachable from this form.

### Signup

**Route:** `/signup`.

**Purpose/layout:** AuthShell form card. **Sections:** Full name, email, password, confirmation, terms checkbox, error and submit. **Interactions:** Client validation (name length, email contains `@`, password length 8, match, terms acceptance); calls register then toast and `/onboarding`. **Navigation:** Login and overview links. **Data/states:** Backend register result; submitting/error. **Responsive:** Same narrow AuthShell. **Observation:** Checkbox text says terms acceptance but no terms link is present.

### Reset password

**Route:** `/reset-password?token=…`.

**Purpose/layout:** AuthShell password reset form; success confirmation replaces form. **Interactions:** Validates eight-character password, matching confirmation and token; calls `authApi.resetPassword`; shows error or success. **Navigation:** Login and success CTA to `/login`. **States:** Form, submitting, error, done; missing token is reported on submit. **Responsive:** AuthShell. **Observation:** No request-reset-email screen/link is present in route table/UI.

### Verify email

**Route:** `/verify-email?token=…`.

**Purpose/layout:** AuthShell with verification icon, explanation and confirmation action. **Interactions/data:** Confirmation calls `authApi.verifyEmail`; missing token and API errors appear inline; loading and verified states are represented. **Navigation:** Login and onboarding after success. **Responsive:** AuthShell. **Observation:** The UI allows the user to proceed to onboarding after verification, without source-level proof of a separate email-send/resend flow.

### Onboarding

**Route:** `/onboarding`.

**Purpose/layout:** Five-step guided setup for subject, familiarity, goal, explanation style and starting mode. Header shows logo and step indicator; content uses selectable options/inputs and previous/next controls. **Interactions:** Topic is required at first step; selections are local state; finish calls `createSpaceFromOnboarding`, persists style then creates a space, toasts and routes to overview or assessment. **Navigation:** Logo to `/`; finish to `/app/learning-spaces/:id` with optional `?tab=assessment`. **Data/states:** Current user, preferences and API-created space; submitting state and error toast. **Responsive:** Constrained shell and responsive padding/grid utility classes. **Observation:** Topic-to-experiment kind mapping is keyword-based in `WorkspaceContext`, not a runtime adaptive inference.

### Workspace home

**Route:** `/app`.

**Purpose/layout:** Personalized greeting, create CTA, continue-learning and progress snapshot columns, space cards, recent activity, suggested explore directions. **Components/data:** Workspace and auth context; curated `EXPLORE_COLLECTIONS`. **Interactions/navigation:** Create space, open spaces, jump to Experiment, view progress/all spaces/explore; activity rows navigate to space. Suggested direction cards are display-only. **States:** Empty workspace has create CTA; populated dashboard renders aggregate concepts and activity. Context loading/error are not rendered as explicit dashboard skeleton/error in this page. **Responsive:** Multi-column grids collapse through `lg`/`md` breakpoints. **Observation:** Top “continue” space is first active (or first available), not explicitly most recently studied.

### Learning Spaces collection

**Route:** `/app/learning-spaces` (optional `?new=1`).

**Purpose/layout:** Searchable/filterable collection with grid/list mode, status tabs and per-space menu. **Interactions:** Search text, status filter, grid/list switch, open card, create modal, Analyze goal, form submit, rename, archive/restore, delete confirm; modal close/cancel. API actions call create/analyze/update/delete. **Data/states:** Workspace context with active/archived entries, filtered by query/status; empty states and create controls. **Responsive:** Grid to fewer columns; list mode; menu controls adapt visibility. **Observation:** “Analyze goal” is separate from create and displays detected scope/prerequisites/clarification; creation remains API-dependent.

### Learning Space detail

**Route:** `/app/learning-spaces/:id?tab=overview|learn|explore|experiment|solve|assessment|progress`.

**Purpose/layout:** Space title/metadata and horizontally scrollable seven-tab bar; each tab renders distinct content within `WorkspaceLayout`. Full tab detail is in [Learning Space deep dive](#7-learning-space-deep-dive). **States:** Unknown/deleted id has a not-found EmptyState; selected topic/lesson, curriculum and API errors have local states/toasts. **Responsive:** Tab bar horizontal overflow; content grids use responsive Tailwind breakpoints. **Observation:** The section states share topic/space state in one component; query parameter changes tabs without creating separate browser route entries.

### Explore

**Route:** `/app/explore`.

**Purpose/layout:** Curated learning directions grouped by domain; domain filter buttons and direction cards. **Interactions:** Filter local state; “Start this direction” creates a space from selected collection item and navigates to detail. **Data/states:** `EXPLORE_COLLECTIONS` static data; create action uses workspace API; creating indicator per item. **Responsive:** Card grid adapts via utility breakpoints. **Observation:** This is curated browsing, not a personalized recommendation feed.

### Progress

**Route:** `/app/progress`.

**Purpose/layout:** Aggregate concept status/mastery and recent activity, with links into spaces. **Data:** Derived from `WorkspaceContext` spaces/activity, not a separate analytics endpoint. **Interactions/navigation:** Activity entries link to the relevant space. **States:** Empty activity/space content is represented; no independent loading chart state. **Responsive:** Grid and stacks through responsive utilities. **Observation:** Progress counts statuses/records and does not establish durable evidence of understanding beyond recorded interactions.

### Profile

**Route:** `/app/profile`.

**Purpose/layout:** Profile summary with edit mode. **Fields/interactions:** Full name, username, bio, comma-separated interests; edit toggles form, cancel exits, save invokes `authApi.updateProfile` through context and shows feedback. **Data/states:** User in auth context; loading/saving state. **Navigation:** Workspace shell destinations. **Responsive:** Shared workspace content width and responsive field layout. **Observation:** Interests are edited as a comma-delimited text value, not a multi-select taxonomy.

### Settings

**Route:** `/app/settings`.

**Purpose/layout:** Settings subsections/tabs for account/security, preferences, plan and data/account actions. **Interactions:** Local tab selection; account name save; password change; log out all confirmation; preference selects and save; theme/density controls; plan modal; data export; clear Learning Spaces and delete account confirmation; sign-out. API-backed actions go through auth/plans/workspace services. **States:** Independent busy flags, confirmation dialogs and toast errors/success. **Responsive:** Tabs/sections use wrapping/stacking utility styles. **Observation:** Destructive/export actions require runtime/backend verification; export response is typed as generic data and UI behaviour should be checked in browser.

### Help & Support

**Route:** `/app/help`.

**Purpose/layout:** FAQ cards and a backend integration information panel in the workspace shell, with a link to Settings. **Interactions/navigation:** Settings link; FAQ entries are display-only. **Data/states:** FAQ content comes from static `FAQ_ITEMS` in `landingData.ts`; no support submission/backend workflow is exposed in the page source. **Responsive:** FAQ and integration panel use an 8/4 column split at large widths and stack below it. **Observation:** Despite the route name, no contact form or ticket action is present.

## 7. Learning Space deep dive

The detail page uses `TABS` in `LearningSpaceDetailPage.tsx`; active tab is parsed from `?tab=` and defaults to Overview. Curriculum modules/topics come from the `LearningSpace` object returned by the spaces API. Active modules consist of core curriculum plus selected track modules. Topic status lives in `learningPath` keyed by topic id; default selection prioritizes in-progress, then ready, then first. The first module is initially expanded. Saved lesson lookup runs when selected topic changes.

| Section | Visible structure and data | Controls / behaviour | Completeness and connection |
|---|---|---|---|
| Overview | Goal, curriculum note, prerequisites, mastery count, skipped count, suggested next topic, optional application tracks and curriculum expansion affordance. | Continue to curriculum; open topic; open lab where topic has interactive kind; select/remove application track; enter expansion instruction and expand. | Track and expansion call spaces endpoints. Mastery is status-count based. Recommended next is first in-progress, ready, or first topic. |
| Learn | Curriculum module/topic navigation (`LearningMap`), topic metadata/objectives/prerequisites/status, selected topic lesson panel (`TopicLessonView`) and contextual tutor (`ContextualTutorPanel`). | Expand/collapse modules; select topic; generate/regenerate lesson; mark topic status/mastered, skip or revise where controls are rendered; tutor input/send; lesson content actions. | Curriculum is API/data-driven (generated by backend on space creation, with blueprint/AI expansion metadata), not a hardcoded universal topic list. Lesson retrieval/generation and topic progress are API-backed. Exact lesson renderer controls are inventoried by component below. |
| Explore | Concept map/cards and selected concept details (via `LearningMap`/concept data). | Select concept and update concept status where exposed. | Concepts and status are stored on space and mutation calls `updateConceptStatus`; this is concept exploration, not the separate Explore route’s curated catalog. |
| Experiment | Topic-specific lab selected from `interactive_kind` or space `experimentKind`; `InteractiveLabs` dispatches lab types and includes `ApiExperimentLab`. | Lab-specific controls vary (inputs, run/reset/choice actions); see component source. | Interactive demonstrations exist as UI and some stateful simulations. They are not evidence of adaptive experimentation or a general simulation engine. Topic context is shared with Learn. |
| Solve | Challenge prompt, hint sequence, answer draft, prior attempts/feedback. | Reveal hint, edit response, submit attempt; API records response/hint count and updates space. | Partial working subject to backend evaluator and response. The source has no guarantee of correctness or rubric quality. |
| Assessment | Assessment questions/options and recorded answers from space data. | Select an option; record answer through `recordAssessmentAnswer`. | API-backed answer persistence; no source proof of adaptive item selection or a comprehensive assessment session workflow. |
| Progress | Topic status counts, mastered/needs revision/skipped and challenge/assessment activity as defined by view. | Links/actions return to relevant topics/sections where provided. | Reads space state; records originate from progress/challenge/assessment mutations. It is not a separate learning analytics pipeline. |

### Learn topic-navigation system

- **Modules/topics/subtopics:** Curriculum modules contain topics; topic metadata can include subtopics, objectives, prerequisites, descriptions and `interactive_kind` according to `src/types/index.ts` and `LearningMap.tsx`.
- **Static vs dynamic:** Module/topic structure is delivered with a Learning Space by `/api/spaces` and constructed server-side by curriculum builders/blueprints. It is data-driven; some fallback/demo definitions exist in `demoData.ts` but current context comments indicate real spaces are persisted in Neon.
- **Status:** `not-started`, `ready`, `in-progress`, `mastered`, `needs-revision`, `skipped` are rendered with labels; “Locked / later” is a display label for not-started. Topic status mutation uses `/topics/{topicId}/progress`. Prerequisites and unlock enforcement should be runtime-verified; UI status label alone does not establish enforcement.
- **Recommended next:** Selected from current status order (in-progress, ready, first). Overview also provides open topic/open lab actions.
- **Mark mastered:** Status action persists through `updateTopicProgress`, then replaces/upserts the space and shows toast. This records a learner declaration/status, not necessarily an independent mastery validation.
- **Generate lesson:** Calls `generateTopicLesson`; stores returned lesson and metadata, records generated topic id in local context and displays success/error toast. Lesson content is rendered by `TopicLessonView`. “Detailed lesson” is not a distinct route; lesson structure/content is response-driven. Regeneration is exposed where lesson exists.
- **Topic selection:** Selecting a topic updates page-local selected id, fetches saved lesson and updates lab context. URL does not encode selected topic, so reload deep links to the default topic.

## 8. Interactive element inventory

Inventory is grouped by concrete source component and interaction family to avoid duplicating repeated instances (for example, one topic row repeated per curriculum item). Source evidence is the listed file and handler/API. “UNKNOWN” means the resulting behaviour depends on live browser/backend or cannot be established statically.

| Element name / location | Component/file | Type / trigger | Expected → actual action and destination/state | Functionality | Evidence |
|---|---|---|---|---|---|
| Marketing logo, nav links, CTA links | `MarketingNav`, `LandingPage` | Link / click | Navigate home, auth or landing anchors as configured. | WORKING (route wiring) | `src/components/layout/MarketingNav.tsx`, `src/pages/LandingPage.tsx` |
| Marketing reveal/artifact visuals | Landing sections | Scroll/animation | Reveal/floating presentation; no product state mutation. | DECORATIVE / NO ACTION | `src/styles/global.css`, reveal/parallax hooks |
| Auth email/name/password fields | Login, Signup, Reset | Text/password input | Update controlled form state. | WORKING | Corresponding auth page `onChange` handlers |
| Login submit | `LoginPage` | Form submit | Validate → login API → toast and navigate `/app` or stored target. | PARTIALLY WORKING (API-dependent) | `handleSubmit`, `AuthContext.login` |
| Signup terms checkbox and submit | `SignupPage` | Checkbox/form submit | Toggle acceptance; validate/register; navigate onboarding. Terms link absent. | PARTIALLY WORKING (API-dependent) | `acceptedTerms`, `handleSubmit` |
| Reset password fields/submit | `ResetPasswordPage` | Input/form submit | Validate token/password, POST reset, show done state. | PARTIALLY WORKING (API-dependent) | `handleSubmit`, `authApi.resetPassword` |
| Verify email confirm | `VerifyEmailPage` | Button click | POST token; switch to verified state. | PARTIALLY WORKING (API-dependent) | `handleVerify`, `authApi.verifyEmail` |
| Auth cross-links | AuthShell and auth pages | Link / click | Navigate login/signup/landing. | WORKING | `AuthShell.tsx`, page links |
| Onboarding topic, options, goal, style, mode | `OnboardingPage` | Inputs/selectable controls | Update local step data; finish creates space and routes. | PARTIALLY WORKING (API-dependent) | `OnboardingPage.tsx`, `handleFinish` |
| Onboarding back/next/finish | `OnboardingPage` | Buttons / click | Change step or submit final creation; step state local. | WORKING / API-dependent at finish | `step`, `handleFinish` |
| Workspace sidebar links | `WorkspaceLayout` | Link / click | Navigate `/app`, learning spaces, explore, progress, profile, settings, help. | WORKING | `renderNavLinks` |
| Mobile menu, backdrop, close | `WorkspaceLayout` | Icon button/backdrop click | Open/close navigation drawer; links then navigate. | WORKING (source state) | `drawerOpen`, handlers |
| Sign out | `WorkspaceLayout` | Button / click | Calls logout, clears auth and navigates login. | PARTIALLY WORKING (API-dependent) | `handleSignOut` |
| Create-space shell CTA / plan entry | `WorkspaceLayout` | Link/button | New query opens collection modal; plan opens selection modal. | PARTIALLY WORKING (plan API) | `WorkspaceLayout`, `PlanSelectionModal` |
| Home create/open/jump/progress/view-all links | `WorkspaceHomePage` | Link / click | Navigate to create modal, space detail tabs, progress, collection or explore. | WORKING | `WorkspaceHomePage.tsx` |
| Home suggested direction cards | `WorkspaceHomePage` | Static card | Displays curated text, not clickable; separate browse link works. | DECORATIVE / NO ACTION | `WorkspaceHomePage.tsx` |
| Collection search | `LearningSpacesPage` | Text input | Filters visible spaces by query. | WORKING | `query` filtering |
| Collection status filters and grid/list toggles | `LearningSpacesPage` | Tabs/buttons | Change local filter/view mode. | WORKING | `statusFilter`, `viewMode` |
| Space card/title | `LearningSpacesPage` | Link / click | Open detail route. | WORKING | card `Link` |
| Space menu open/close | `LearningSpacesPage` | Icon button/backdrop | Toggle menu. | WORKING | `menuSpaceId` |
| Rename, archive/restore, delete | Collection menu/dialog | Menu/button | API mutation; rename modal, status update, destructive confirmation. | PARTIALLY WORKING (API-dependent) | `LearningSpacesPage.tsx`, workspace context |
| Create modal fields/selects | `LearningSpacesPage` | Text/select | Update goal/title/subject/familiarity/teaching style. | WORKING | controlled inputs |
| Analyze goal | `LearningSpacesPage` | Button / click | Calls goal analysis endpoint, shows domain/scope/prerequisites and possible clarification. | PARTIALLY WORKING (API-dependent) | `handleAnalyzeGoal`, `spacesApi.analyzeGoal` |
| Build curriculum & create | Collection modal | Form submit | Calls create endpoint and navigates to created detail. | PARTIALLY WORKING (API-dependent) | `handleCreate`, `spacesApi.create` |
| Detail tab buttons | `LearningSpaceDetailPage` | ARIA tab / click | Set `?tab=` and render section. | WORKING | `setActiveTab` |
| Topic module expand/collapse and topic selection | `LearningMap` | Button / click | Expand module or select topic; update selected local id and lesson fetch. | WORKING | `LearningMap.tsx`, detail page state |
| Lesson generate/regenerate | `TopicLessonView` + detail page | Button / click | Generate lesson API, render returned content/metadata. | PARTIALLY WORKING (API/provider-dependent) | `handleGenerateLesson`, `spacesApi.generateTopicLesson` |
| Lesson status/mastery/skip/revision actions | Learn view | Buttons / click | Persist topic status and show toast. | PARTIALLY WORKING (API-dependent) | `handleTopicStatusChange` |
| Tutor message field/send | `ContextualTutorPanel` | Input/button/submit | Send topic-contextual question to space tutor API and show reply. | PARTIALLY WORKING (AI/backend-dependent) | `ContextualTutorPanel.tsx`, `spacesApi.askTutor` |
| Track select/remove | Detail Overview | Buttons / click | Persist selected track and alter active module list. | PARTIALLY WORKING (API-dependent) | `handleSelectTrack`, `spacesApi.selectTrack` |
| Expand curriculum input/action | Detail Overview | Input/button | Submit instruction and append curriculum via endpoint. | PARTIALLY WORKING (AI/backend-dependent) | `handleExpandCurriculum` |
| Concept map/status controls | `LearningMap` / detail | Click | Select concept or persist concept status. | PARTIALLY WORKING (API-dependent) | `updateConceptStatus`, `spacesApi.updateConceptStatus` |
| Experiment lab controls | `InteractiveLabs`, `ApiExperimentLab` | Inputs/buttons/selects | Change/run/reset demo-specific experiments. | PARTIALLY WORKING; individual outcomes need runtime check | Component handlers; no general external lab engine evidenced |
| Solve hint/answer/submit | Detail Solve, `ConceptQuiz` | Buttons/input/form | Reveal hints, draft answer, submit attempt and display evaluator feedback. | PARTIALLY WORKING (AI/backend-dependent) | `handleSubmitAttempt`, `spacesApi.submitAttempt` |
| Assessment answer controls | Detail Assessment | Choice/button | Record option answer against question via API. | PARTIALLY WORKING (API-dependent) | `recordAssessmentAnswer`, `spacesApi.recordAssessment` |
| Progress activity links | `ProgressPage` | Link / click | Navigate to related space. | WORKING | `ProgressPage.tsx` |
| Profile edit/cancel/save and fields | `ProfilePage` | Buttons/form/inputs | Toggle editing, update profile via API or cancel. | PARTIALLY WORKING (API-dependent) | `handleSave`, `authApi.updateProfile` |
| Settings tabs, inputs/selects/theme/density | `SettingsPage` | Buttons/selects | Change selected section and draft preferences; save to API/context. | PARTIALLY WORKING | `SettingsPage.tsx`, preference handlers |
| Settings password/account save | Settings | Button/input | API update, show toast/error. | PARTIALLY WORKING (API-dependent) | `authApi` calls |
| Logout all, export, clear spaces, delete account | Settings | Button/modal confirm | Call corresponding API and/or clear workspace, sign out. | PARTIALLY WORKING; destructive results need runtime verification | `SettingsPage.tsx`, `authApi`, `WorkspaceContext` |
| Plan modal controls | `PlanSelectionModal` | Buttons | List/select/dismiss plan via plans API; payments marked coming soon in plan model. | PARTIALLY WORKING | `PlanSelectionModal.tsx`, `plansApi.ts` |
| Help settings link | `HelpSupportPage` | Link | Navigate to settings. | WORKING | `HelpSupportPage.tsx` |
| Generic modal close/backdrop | `Modal` | Button/backdrop/keyboard | Close when open; behaviour depends on parent `onClose`. | WORKING where wired | `src/components/ui/Modal.tsx` |
| Toast dismissal | `ToastContext` UI | Close/timer | Remove toast from visible state. | WORKING | `src/context/ToastContext.tsx` |

No custom select menu, tooltip, checkbox/radio group, or context menu framework was identified beyond native/select controls and the explicitly described menus. Keyboard/focus interaction must be verified at runtime.

## 9. User journeys and navigation flows

### A. Entering MOSAIC

```mermaid
flowchart LR
  A[Landing /] --> B[Sign up]
  B --> C[Onboarding]
  C --> D[Create Learning Space API]
  D --> E[Space Overview or Assessment]
  A --> F[Log in]
  F --> G[Workspace /app]
  G --> H[Learning Spaces]
  H --> I[Open Learning Space]
```

A protected-route redirect can return a successful login to its original requested path; otherwise login goes to `/app`.

### B. Creating a Learning Space

```mermaid
flowchart LR
  A[Workspace or Learning Spaces] --> B[Create CTA / ?new=1]
  B --> C[Enter goal and space details]
  C --> D[Optional Analyze goal]
  D --> E[Review analysis / clarification]
  E --> F[Build curriculum & create]
  F --> G[Detail Overview]
```

The `Analyze goal` step is optional. The onboarding creation route is a separate five-step path and does not use the same modal sequence.

### C. Learning a topic

```mermaid
flowchart LR
  A[Space Overview] --> B[Learn tab]
  B --> C[Expand module / select topic]
  C --> D[Fetch saved lesson]
  D --> E{Lesson exists?}
  E -->|Yes| F[Render lesson]
  E -->|No| G[Generate lesson]
  G --> F
  F --> H[Status update / tutor / related lab]
```

### D. Tracking progress

`/app` → progress snapshot → `/app/progress`; or a space → Progress tab. Values are derived from space topic/concept statuses and activity/attempt/assessment records. There is no separate “understanding” analytics service shown in the UI client.

### E. Other Learning Space features

Overview recommendations can open a topic in Learn or its lab in Experiment. The tab bar reaches Explore, Experiment, Solve, Assessment and Progress. Solve submits challenge attempts; Assessment records selected answers. The separate `/app/explore` route filters curated domains and creates a Learning Space from a direction. Availability of meaningful content in each tab depends on space curriculum/data.

## 10. Design system

### Colour tokens

Values come from `src/styles/tokens.css`; semantic dark overrides are shown where defined. Success/error/warning do not have a complete semantic palette; several errors use the peach/sienna pair.

| Role/token | Light value | Dark/notes |
|---|---|---|
| Ink / primary text | `#17191c` | primary text `#f4f4f5` |
| Canvas / paper | `#ffffff` | `#121316` |
| Alternate section | `#fafafb` | `#17191c` |
| Neutral card | `#f2f2f3` | `#1d2024` |
| Elevated card | `#ffffff` | `#1c1e22` |
| Input | `#ffffff` | `#17191c` |
| Hairline | `#ececee` | `rgba(255,255,255,.09)` |
| Strong border | `#dcdcde` | `rgba(255,255,255,.18)` |
| Secondary text | `#777b86` | `#a3a6af` |
| Tertiary / ash | `#979799` | `#878b94` |
| Muted | `#a3a6af` | `#6e727a` |
| Accent background/foreground | `#fbe1d1` / `#5d2a1a` | no semantic override |
| Hover / active | `rgba(23,25,28,.04)` / `.07` | white `.06` / `.10` |
| Inverse surface/text | `#17191c` / `#ffffff` | `#ffffff` / `#17191c` |

### Typography

`Source Serif 4` (fallback Georgia/Times) is used for editorial/display headings, regular 400; `Inter` (system sans fallbacks) is used for body/UI. Token scale: 15px caption/1.5; 17px body/1.45; 20px large body/1.4; 22px subheading/1.5; 26px small heading/1.18; 44px heading/1.24; 64px large heading/1.16; 90px display/1.08. Display helpers use `clamp()` with responsive minimums. Global focus-visible outline is 2px primary with 2px offset.

### Layout, spacing, shape, motion

Page max width is 1200px; `.mosaic-container` side padding is `clamp(20px, 4vw, 32px)`. Spacing tokens use a 4px base (4, 8, 12, 16, 20, 24, 28, 32, 40, 64, 80, 96, 128px); section gap 80px. Radii: image 12px, input/small card 16px, artifact 20px, card 24px, pill 9999px. Shadows are reserved for popovers/modals/artifacts. Motion tokens: 180ms/280ms/600ms and editorial cubic-bezier; landing float/reveal and page-fade animations exist. `prefers-reduced-motion` disables/reduces motion.

### Component patterns

Buttons are `PillButton`, `PillLink`, and `TextArrowLink` (`Button.tsx`); cards are `NeutralCard`/`SurfaceCard`; fields are `Input`, `PasswordInput`, `Textarea`, `Select`; overlays use `Modal`; labels use `Badge`; `EmptyState` and `LoadingState` are reusable. Workspace surfaces generally use fine borders and modest/absent elevation; auth panels and cards use large rounded corners. Native select/checkbox styling is used in places. Badges/status labels mostly use text/color rather than distinct semantic fills. No consistent dedicated loading/error component is used on every page.

### Visual identity and consistency

The interface uses monochrome white/charcoal/gray surfaces, a restrained peach accent, serif editorial headlines and sans-serif controls. Large whitespace and thin rules carry hierarchy; rounded cards organize workspace data. Marketing pages use more expressive motion/artifacts than operational workspace pages. Exact consistency across all pages is limited by a mix of token-driven and inline Tailwind values; tokens do not define all colors, sizes or breakpoints used in components.

## 11. Responsive behaviour

The code uses Tailwind responsive breakpoints (`sm`, `md`, `lg`) and clamp typography. Workspace navigation switches to a menu/drawer below the large-screen layout; the sidebar is hidden on small screens. Auth pages remain a single centered column. Space tabs use horizontal scrolling with hidden scrollbar. Cards/grids collapse from multi-column to fewer columns/stacked layouts. Landing content uses responsive sections and scroll interaction hooks. Modal sizing is constrained by max-width classes and viewport padding, but full-height/mobile keyboard behaviour is not established. No source evidence of a dedicated tablet-specific navigation mode. Browser verification is needed for overflow, touch target sizing, drawer focus trapping, narrow modal usability and content wrapping.

## 12. Data and state behaviour

| Data | Source / persistence | UI use |
|---|---|---|
| User/session | Auth endpoints and HTTP-only cookies; no session token in localStorage per API source comments | Protected routing, name/profile, settings |
| Learning Spaces, curriculum, concepts, topics, challenges | `/api/spaces` endpoints; context caches current session in React state; backend models/migrations indicate persistent database records | Home, collection, detail and progress |
| Topic lessons | GET/POST lesson endpoint; returned lesson rendered and can be regenerated | Learn section |
| Tutor/AI | Space tutor and `/api/ai/*` client endpoints; backend AI orchestrator/provider config exists | Tutor, lesson/curriculum/challenge/assessment flows as wired |
| Activity | `/api/activity`; refreshed after mutations | Home and Progress |
| Preferences | `/api/preferences` with context state; theme context also manages appearance | Settings and onboarding |
| Marketing/explore catalog | Local `landingData.ts` / `demoData.ts` | Public landing and curated Explore suggestions |
| UI-only state | Component `useState` | Tabs, forms, expanded modules, dialogs, menus, filters, drafts |

The frontend is not a local-only mock: API calls are implemented. However live backend/AI availability is unknown without running the app against configured services. The client has timeout and error handling; several noncritical context refreshes intentionally swallow errors. Backend source identifies FastAPI and Neon/PostgreSQL-oriented persistence. No credentials are reproduced.

## 13. Functional completeness audit

| Area | Source-level status | Caveat |
|---|---|---|
| Public marketing navigation | Implemented | Static claims/content do not prove feature delivery. |
| Registration/login/session protection | Implemented client + backend routes | Browser cookie/CORS/deployment behaviour unverified. |
| Password reset/email verify | API-integrated UI | Token delivery and live mail/provider path unverified; reset request UI absent. |
| Learning Space CRUD | Implemented API calls and UI | Live DB and failure paths need browser/runtime check. |
| Curriculum and topic progress | Implemented data model and mutations | Prerequisite enforcement and true adaptivity are not proven by labels/status. |
| AI lesson/tutor/goal analysis | Implemented endpoint clients and backend orchestration | Provider configured/quality/latency unavailable to source audit. |
| Experiment | Several topic-specific components | Depth and persistence vary; not a generalized experiment framework. |
| Solve and assessment | Attempt/answer mutations and UI | Evaluator quality, scoring and adaptive sequencing unverified. |
| Progress analytics | Derived counts and history | Activity/status proxies are not validated understanding. |
| Profile/settings | Broad API-connected controls | Export/delete/logout-all and plan behaviours need live verification. |
| Help/support | Static help view/settings link | No support contact/submission flow identified. |

## 14. UX problems and improvement opportunities

| Problem | Location | Why it matters | Suggested direction |
|---|---|---|---|
| Login has no visible password-reset path. | `/login` | Users who forget credentials cannot discover the implemented reset screen from the normal flow. | Add a clear route to the reset request/recovery flow and document token delivery. |
| Signup terms checkbox has no terms destination. | `/signup` | Users cannot inspect the terms they are asked to accept. | Link the actual terms document or revise the control once policy content exists. |
| Help route has no support contact/action. | `/app/help` | A user with a problem has no clear escalation path. | Add a real contact/support workflow with response expectations. |
| Progress is largely status/count based. | Home, Progress, detail Progress | Marked status/activity can look like evidence of understanding without demonstrating retention or transfer. | Show evidence source and distinguish self-report, practice performance and validated mastery. |
| Recommended next selection is a simple ordering rule. | Home and Learning Space Overview/Learn | Recommendation label suggests stronger personalization than the visible selection logic establishes. | Explain recommendation reason and connect it to assessed prerequisites/observed work. |
| Learn and concept Explore overlap in naming/mental model. | Detail tabs vs `/app/explore` | “Explore” refers both to curated subject directions and in-space concept browsing. | Clarify scope in labels and entry descriptions. |
| Topic deep links are not encoded in URL. | Learn tab | Refresh/back/share may lose the selected topic and return to default. | Persist selected topic in query/hash if durable deep linking is desired. |
| Several asynchronous actions depend on API but surface mostly toast-level feedback. | Create, lessons, tutor, status, settings | Errors may be transient and difficult to recover from; page-level loading/empty coverage is uneven. | Use consistent inline retryable states for important operations. |
| Sections are uneven in depth. | Explore, Experiment, Solve, Assessment, Progress | Seven tabs imply a unified comparable workflow, while functionality varies by section/data availability. | Label section readiness and show contextual next action/empty state per section. |
| Onboarding experiment kind mapping uses keyword heuristics. | `WorkspaceContext.createSpaceFromOnboarding` | A mistaken match may create an irrelevant lab. | Confirm the inferred lab with the learner or derive it from structured curriculum data. |
| Collection actions live in an easily missed per-card menu. | Learning Spaces list | Rename/archive/delete discoverability can vary, especially when menu visibility changes by breakpoint. | Keep actions discoverable and provide keyboard-accessible menu semantics. |
| Mobile drawer/modal behaviour cannot be established from source alone. | Workspace shell and dialogs | Focus, scrolling and touch interaction may break on smaller devices. | Verify keyboard/touch flows and add explicit focus/scroll handling if needed. |

## 15. Current Implementation vs Product Vision

| Product capability | Vision | Current implementation | Gap | Priority |
|---|---|---|---|---|
| Learner understanding | Track conceptual understanding and misconceptions | Topic/concept statuses, attempts, assessment answers and counts | **Partially implemented**; status/activity do not by themselves validate understanding or misconception model | High |
| Adaptive learning paths | Adjust sequence from learner evidence | Data-driven curriculum, prerequisites/statuses, suggested topic and track selection | **Partially implemented**; recommendation appears rule/order-based; adaptive path algorithm not established | High |
| Different teaching approaches | Personalize teaching approach | Familiarity and explanation-style preferences sent to backend | **Partially implemented**; UI preference exists, adaptation of generated responses must be runtime/content verified | Medium |
| Interactive visualisations | Learn through interactive representation | Topic-specific lab components and maps | **Partially implemented**; coverage varies by topic | Medium |
| Experiments and simulations | Experiment and observe outcomes | Interactive lab UI, including API experiment lab | **Partially implemented**; no universal experiment engine, depth varies | Medium |
| Intelligent practice | Generate problems and guide attempts | Challenge, hint, attempt API and AI endpoints | **Partially implemented**; quality/evaluation and adaptive difficulty unverified | High |
| Misconception detection | Identify misconceptions and respond | Evaluator/tutor endpoints and revision status exist | **Cannot determine** whether misconceptions are reliably classified and used to change teaching | High |
| Adaptive assessment | Assess dynamically and adjust | Assessment answer recording and assessment tab | **Partially implemented**; item adaptation/diagnostic branching not demonstrated | High |
| Progressive independence | Develop independent problem-solving | Hints, challenges, answer feedback are present | **Partially implemented**; hint fading/scaffolding progression not established | Medium |
| Unified learning workspace | One place for learning, exploration, experiments, solving, assessment, progress | Seven tabs on one Learning Space, shared topic/space context | **Partially implemented**; sections are uneven and some destinations have shallow functionality | Medium |

## 16. Outstanding questions and runtime verification checklist

- Does the deployed frontend reach the intended backend, and are cookie, CORS and API base URL settings correct?
- Are email verification and reset tokens actually issued/delivered, and is there a reset-request flow outside the current UI?
- Which AI providers/models are configured in the running backend? Do generated lesson, tutor, evaluation and recommendation responses match the UI assumptions?
- Are curriculum prerequisites enforced when selecting/updating a topic, or only displayed?
- Do all seven detail tabs render appropriate empty states for spaces with partial/no data?
- Do topic lessons persist/regenerate and display correctly for every response shape?
- Are concept/challenge/assessment feedback and progress counts consistent after reload?
- Can profile/settings export, password change, delete, logout-all and plan selection complete successfully in production-like runtime?
- Browser-check mobile navigation, dialogs, keyboard focus, escape-to-close, tab semantics, touch targets, overflow and reduced-motion.
- Confirm all icon-only controls have accessible names and all menus/dialogs have correct keyboard/focus management.

## 17. Appendix: source file reference index

- Routing/bootstrap: `src/App.tsx`, `src/main.tsx`
- Pages: `src/pages/LandingPage.tsx`; `src/pages/auth/{AuthShell,LoginPage,SignupPage,ResetPasswordPage,VerifyEmailPage}.tsx`; `src/pages/onboarding/OnboardingPage.tsx`; `src/pages/workspace/{WorkspaceHomePage,LearningSpacesPage,LearningSpaceDetailPage,ExplorePage,ProgressPage,ProfilePage,SettingsPage,HelpSupportPage}.tsx`
- Layout: `src/components/layout/{MarketingNav,MarketingFooter,WorkspaceLayout,ProtectedRoute}.tsx`
- Learning: `src/components/learning/{LearningMap,TopicLessonView,InteractiveLabs,ApiExperimentLab,ConceptQuiz,ContextualTutorPanel}.tsx`
- Shared components: `src/components/ui/{Button,Card,Input,Modal,Badge,Avatar,Logo,EmptyState,LoadingState,DemoBanner,Reveal}.tsx`; `src/components/modals/PlanSelectionModal.tsx`; `src/components/workspace/UsagePanel.tsx`
- Context/state: `src/context/{AuthContext,WorkspaceContext,ThemeContext,ToastContext}.tsx`
- Data/types/services: `src/data/{demoData,landingData}.ts`, `src/types/index.ts`, `src/services/{api,authApi,spacesApi,aiApi,plansApi}.ts`
- Styles: `src/styles/{tokens,global}.css`
- Backend: `backend/app/main.py`, `backend/app/api/routes/*.py`, `backend/app/learning/*.py`, `backend/app/ai/*.py`, `backend/app/models/models.py`, `backend/alembic/versions/*.py`
