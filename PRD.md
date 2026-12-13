# PRD.md — UNCP Skripsi Proposal PWA

> **Milestone:** v1.0 (thesis proposal submission) · **Doc Status:** `Implemented` · **Last Synced:** `2026-12-13`
> **Connected Contracts:** [`AGENTS.md`](AGENTS.md) · [`ARCHITECTURE.md`](ARCHITECTURE.md) · [`DESIGN.md`](DESIGN.md) · [`TASKS.md`](TASKS.md)
> **Status legend:** `Draft` · `Approved` · `Implemented` (code shipped) · `Verified` (targeted test or production evidence exists).

## 1. Problem Statement & Product Vision

- **Core Problem:** Informatics students at Universitas Cokroaminoto Palopo submit thesis-title proposals on printed *Lampiran 1 & 2* forms, filled by hand and delivered to the Kaprodi. The result is unpredictable queues, printing/travel cost, no status visibility, and fragile paper archives. Staff cannot recap or audit decisions reliably.
- **Product Vision:** A mobile-first PWA that keeps the official form structure while moving the whole flow online: structured digital form (Temuan Masalah ≥ 300 words, Usulan Solusi ≥ 200 words, journal references), eligibility verification, asynchronous Kaprodi decisions, supervisor assignment, notifications, and printable Lampiran output.
- **Target Users / Personas:**
  - **Mahasiswa (semester 7+):** submits from a phone on unstable campus connectivity; needs draft safety, clear blocking reasons, and status tracking.
  - **Kaprodi:** reviews asynchronously; needs a queue, the full proposal context, and one-click approve/revise/reject **for titles only**.
  - **Admin Prodi:** runs schedules, eligibility, student data, supervisors, payments, forms, announcements, and writing guides.
- **Success Metrics (definition of done):**
  - A student can submit from a mid-range Android phone and an installed iOS PWA. Target Lighthouse mobile Performance ≥ 80. The November 2026 login audit measured 99, and the build generated the manifest and 67 Workbox precache entries. Physical-device acceptance remains open under OQ-01.
  - Every rule that can block or approve a proposal is enforced server-side (RLS/RPC), not just in the UI.
  - Zero lost drafts when connectivity drops mid-edit.
  - Every Kaprodi decision is auditable in `approval_logs`.

## 2. Scope & Explicit Non-Goals

### ✅ In Scope (current milestone)

- Three roles only: `student`, `kaprodi`, `admin`.
- Student identity: Google OAuth (primary) and NIM + password (option, synthetic `{nim}@student.uncp.ac.id`).
- Eligibility verification queue and admin-configurable eligibility rules.
- Academic periods (ganjil/genap) scoping submission schedules, proposals, stats, and assignment.
- Proposal lifecycle with the official Lampiran structure, dynamic fields, references, and word-count validation.
- Kaprodi title decisions with audit logging and push notifications.
- Admin supervisor assignment (Pembimbing I & II) with load visibility — no hard quota.
- Offline drafts (IndexedDB) with event-driven replay.
- Web Push plus an in-app notification center as fallback.
- Printable/exportable Lampiran 1 and Lampiran 2 (Form Judul).
- Admin payment CSV import, writing guides, announcements, and scheduled notification rules.

### ⛔ Out of Scope / Non-Goals (DO NOT IMPLEMENT)

- **NO** SIAKAD / campus ERP integration — profile flags remain admin-managed; CSV payment import is the supported bridge.
- **NO** lecturer/dosen login, supervisor dashboard, or bimbingan progress tracking.
- **NO** hard supervision quotas, automatic supervisor assignment, or quota enforcement.
- **NO** Kaprodi UI for `submission_stage` or supervisor selection — those belong to Admin.
- **NO** real-time chat, legal digital signatures, plagiarism/AI review, or multi-faculty support.
- **NO** native App Store / Play Store apps — installable PWA only.
- **NO** Background Sync registration — there is no service-worker `sync` handler.
- **NO** full skripsi lifecycle (chapters, bimbingan sessions, sidang).

## 3. Core User Flows

1. **Student submits a proposal:** `/beranda` → eligibility checklist → `ProposalForm` autosaves to Dexie → online draft sync → written citations or verified public PDF links → **Periksa & Kirim** → server validates the submission gates → Kaprodi receives the submission in the review queue.
2. **Kaprodi reviews:** `/kaprodi` queue (Antrian / Semua) → `ReviewDetail` loads title similarity against the proposal archive → **Setujui** / **Revisi** / **Tolak** → `decide_proposal` records the decision and `approval_logs` atomically → push to the student.
3. **Admin completes the pipeline:** verification queue and/or payment CSV import fixes registration → rule checklist passes → after approval, Admin assigns Pembimbing I & II → proposal becomes `completed` → student can print Lampiran 2 and sees writing guides.
4. **Password recovery:** login → "Lupa kata sandi" → OTP email (6 digits) → verify → set a new password; changing a password from the profile also requires OTP.

## 4. Functional Requirements

### 4.1 Identity & Access

#### `REQ-AUTH-01`: Google OAuth as the primary student sign-in `(P0)` `Implemented`
- **Description:** Campus students have no institutional email; Google is the recommended path and creates a student session that must complete NIM onboarding.
- **Acceptance Criteria:**
  - **GIVEN** a visitor on `/login`
  - **WHEN** they choose "Masuk dengan Google" and authorize
  - **THEN** a session is created, and a student without a NIM is redirected to `/lengkapi-profil`
  - **AND** a Google account with no local profile shows the "Akun belum terdaftar" popup with "Daftar dengan NIM" / "Batal".
- **Validation & Constraints:** Google profile completion requires full name, a unique NIM, phone, concentration, and cohort. `google_email` may differ from the synthetic email.
- **Academic data:** Students must fill concentration and cohort once during `/lengkapi-profil` regardless of registration method (Google OAuth or NIM + password). The cohort picker shows estimates from the configured semester minimum through semester 14. It uses the stored minimum even when the proposal eligibility rule is inactive. In Ganjil, the starting cohort year is semester one, and in Genap it is semester two. Each earlier intake year adds two semesters. Admin verification supplies the official semester used for eligibility. Recorded concentration and cohort are prefilled in Admin verification and shown on Admin and Kaprodi review surfaces.

#### `REQ-AUTH-02`: NIM + password sign-in and registration `(P0)` `Implemented`
- **Description:** Students may authenticate with NIM and a password, using a synthetic email internally, and complete their academic profile (concentration & cohort) on `/lengkapi-profil` before entering the student dashboard.
- **Acceptance Criteria:**
  - **GIVEN** a student registers with NIM, name, phone, password
  - **WHEN** the form is submitted
  - **THEN** the profile is created with role `student` and synthetic email `{nim}@student.uncp.ac.id`
  - **AND** the student is routed to `/lengkapi-profil` (immediately if a session starts on signup, or on first sign-in) to select concentration and cohort
  - **AND** duplicate NIM / already-registered email returns a friendly Indonesian error.
- **Validation & Constraints:** NIM must be free; password minimum length enforced by Supabase Auth. NIM stays locked on `/lengkapi-profil` while initial concentration and cohort are saved once via `complete_student_academic_profile`.

#### `REQ-AUTH-03`: Separate staff portal `(P0)` `Implemented`
- **Description:** Kaprodi and Admin log in through a dedicated staff page with email + password.
- **Acceptance Criteria:**
  - **GIVEN** a staff member visits `/portal-staf` (configurable via `VITE_STAFF_LOGIN_PATH`)
  - **WHEN** credentials are valid and the profile role is `kaprodi` or `admin`
  - **THEN** they land on their role dashboard
  - **AND** the page is `noindex` and is not reachable from the student login page.
- **Validation & Constraints:** Students cannot use the staff portal; staff accounts are created only by the service-role CLI.

#### `REQ-AUTH-04`: One NIM ↔ one account, at most one Gmail `(P0)` `Verified`
- **Description:** Identity integrity is a domain invariant: one NIM maps to one account, and one account holds at most one Gmail identity.
- **Acceptance Criteria:**
  - **GIVEN** a Google identity is linked to a profile
  - **WHEN** a second, different Gmail is used or a NIM is claimed twice
  - **THEN** the operation is rejected and the anomaly is logged in `identity_mismatch_log`
  - **AND** the public NIM check returns a server-masked email (`jo***oe@gmail.com`), never the raw address.
- **Validation & Constraints:** Trigger-based self-heal for the first identity; ghost OAuth accounts are deleted by `delete-ghost-user` only when they have no NIM and no proposal.

#### `REQ-AUTH-05`: Verified password changes and recovery `(P1)` `Verified`
- **Description:** Real-email accounts (Google-linked students and staff) use a 6-digit email OTP for forgotten-password recovery and profile password changes. Synthetic NIM accounts (`@student.uncp.ac.id`), which cannot receive external email, re-authenticate with their current password inside the profile password modal (`changePasswordWithCurrent`).
- **Acceptance Criteria:**
  - **GIVEN** an authenticated user wants a new password
  - **WHEN** a real-email account requests and verifies an email OTP, OR a synthetic NIM account re-authenticates with its current password
  - **THEN** the password updates only after verification succeeds
  - **AND** forgotten-password recovery signs out the temporary recovery session after resetting the password so the user logs in fresh.
- **Validation & Constraints:** Uses `requestPasswordResetOtp` / `verifyPasswordResetOtp` / `changePassword` for real emails and `changePasswordWithCurrent` for synthetic `@student.uncp.ac.id` emails.

#### `REQ-AUTH-06`: Role escalation is service-role only `(P0)` `Implemented`
- **Description:** Public signup can only create `student`; staff roles require the Superadmin CLI.
- **Acceptance Criteria:**
  - **GIVEN** a public signup request with a crafted role field
  - **WHEN** the trigger runs
  - **THEN** the stored role is `student`
  - **AND** role changes outside the service role are rejected.

### 4.2 Eligibility, Registration & Academic Periods

#### `REQ-ELIG-01`: Admin-configurable eligibility rules `(P0)` `Verified`
- **Description:** Rules are data, not code: `min_sks`, `min_semester`, `require_pdk`, `require_registration`, `use_payment_import`.
- **Acceptance Criteria:**
  - **GIVEN** an admin toggles a rule inactive in Admin → Kriteria
  - **WHEN** a student opens the dashboard or presses "Ajukan"
  - **THEN** the disabled rule is omitted from the checklist and skipped by `check_student_eligibility`
  - **AND** numeric rules use the configured value as the actual threshold.
- **Validation & Constraints:** Boolean rules are enforced by `is_active` alone; `rule_value` is normalized and no longer read for them (migration `0026`).

#### `REQ-ELIG-02`: Verification queue with automatic payment approval `(P0)` `Implemented`
- **Description:** Students may request verification; admin cross-checks data; a matching payment record can auto-approve the request.
- **Acceptance Criteria:**
  - **GIVEN** a pending `eligibility_verification_requests` row
  - **WHEN** an admin imports a payment CSV that matches the NIM and `check_student_eligibility` returns `ok`
  - **THEN** the request becomes approved and registration is true
  - **AND** unmatched NIMs remain in the manual queue.
- **Manual review:** Admin can search all pending requests by name or NIM, starting with the oldest requests. A paginated list opens one student at a time with the current profile values. After a successful approval, admin can continue to the next matching request.
- **Validation & Constraints:** CSV requires `nim`; `paid_at` is optional; the import is audited per batch in `payment_imports`. When `use_payment_import` is active, `check_student_eligibility` **prefers** `payment_records` for the current period and falls back to `profiles.is_registered_current_semester`.

#### `REQ-ELIG-03`: Submission windows per current period `(P0)` `Implemented`
- **Description:** Submissions are only allowed on configured days of the week for the current academic period.
- **Acceptance Criteria:**
  - **GIVEN** today is not in `submission_schedules` for the current period
  - **WHEN** the student attempts to submit
  - **THEN** submission is blocked with the schedule reason, both in UI and server-side
  - **AND** `is_submission_day_open()` returns `false`.

#### `REQ-ELIG-04`: Semester periods (ganjil/genap) `(P0)` `Verified`
- **Description:** `academic_periods` has exactly one `is_current` row that scopes schedules, proposals, stats, and assignment filters.
- **Acceptance Criteria:**
  - **GIVEN** an admin activates a new period
  - **WHEN** the change is saved
  - **THEN** exactly one period is `is_current` and `academic_years.is_current` stays consistent
  - **AND** schedules, stats, and proposal lists scope to that period.
- Google onboarding also uses the active period. If the period changes before the student saves, the form reloads the options and asks the student to choose the cohort again.

### 4.3 Proposal Lifecycle

#### `REQ-PROP-01`: Structured Lampiran 1 form with dynamic fields `(P0)` `Verified`
- **Description:** Core columns cover identity/title/theme; additional questions come from `form_fields` and are stored in `extra_answers`.
- **Acceptance Criteria:**
  - **GIVEN** an admin adds a new active `form_fields` row
  - **WHEN** a student opens `ProposalForm`
  - **THEN** the field renders with its label, type, required flag, and word/count minimum
  - **AND** its answer persists in `extra_answers` and prints when configured.
- **Validation & Constraints:** Field order is admin-controlled; system fields cannot be deleted, only deactivated.

#### `REQ-PROP-02`: Word-count validation enforced twice `(P0)` `Verified`
- **Description:** Temuan Masalah (seeded ≥ 300 words) and Usulan Solusi (≥ 200) are validated in the UI and enforced by the database.
- **Acceptance Criteria:**
  - **GIVEN** a long-text answer below the configured minimum
  - **WHEN** the student submits
  - **THEN** the client blocks with an inline count
  - **AND** a crafted direct write is rejected by the database (`enforce_proposal_rules` / `word_count`).
- **Validation & Constraints:** Minimums come from `form_fields.min_words`, not hard-coded literals. Optional (`required: false`) `long_text` fields with `min_words` allow empty input and enforce `min_words` only when non-empty (both in `formValidation.ts` and `enforce_proposal_rules()`).

#### `REQ-PROP-03` Written citations and verified PDF links `(P0)` `Implemented`

- Each new reference is a written citation or a public HTTPS PDF link. A standalone URL uses the PDF checker. The `form_fields` configuration sets the minimum when references are required.
- A PDF link is saved after the server receives a successful anonymous response with PDF content and the initial PDF signature. A draft with references enabled requires a verification timestamp within 15 minutes for each attached PDF link at submission.
- The draft remains editable when a check fails. The student can retry the check or replace the reference. Students and staff can open saved links. Lampiran 1 prints the citation or URL.
- The owner and staff can open previously uploaded PDFs with signed URLs that expire after ten minutes. New client uploads to the reference bucket are disabled.

#### `REQ-PROP-04`: Offline-first drafts with idempotent replay `(P0)` `Verified`
- **Description:** Drafts are saved to Dexie after a short typing pause and before leaving the form. Pending drafts replay when connectivity returns.
- **Acceptance Criteria:**
  - **GIVEN** a student edits offline
  - **WHEN** the connection returns or the tab becomes visible
  - **THEN** the queued draft replays once, keyed by `client_id`
  - **AND** replay uses the same `client_id` and only updates a row that still matches the server version last edited by the student.
  - **AND** when a competing change is found, the server version is shown and the local copy remains available for recovery.
- **Validation & Constraints:** No Background Sync registration; sync batches are bounded (concurrency 4).

#### `REQ-PROP-05`: Submission gates `(P0)` `Implemented`
- **Description:** Submit requires eligibility, an open submission day, references, and no other active pipeline in the same period.
- **Acceptance Criteria:**
  - **GIVEN** any gate fails
  - **WHEN** submit is pressed
  - **THEN** the exact blocking reason is shown and the status stays `draft`
  - **AND** the server rejects a crafted submit that violates the same gate
  - **AND** a new proposal is rejected when the period already contains an `approved`/`completed` title ("Anda sudah memiliki judul yang disetujui pada semester ini").

#### `REQ-PROP-06`: Constrained status transitions `(P0)` `Verified`
- **Description:** A student submits from `draft` or `revision_required`. Once submitted, a proposal cannot regress back to `draft` (`revision_required→draft` closed in migration `0041`) and drafts can only be deleted before first submission (`submitted_at is null`). Kaprodi decides from `submitted` or `under_review` using `decide_proposal`. Admin moves `approved→completed` by setting both supervisors (Pembimbing I required, distinct from Pembimbing II) and returns `completed→approved` by clearing Pembimbing II.
- **Acceptance Criteria:**
  - **GIVEN** a proposal in `approved`
  - **WHEN** an actor attempts an illegal transition
  - **THEN** the database rejects it
  - **AND** `rejected` archives the proposal so the student may start a new one when still eligible.

#### `REQ-PROP-07`: Edit lock after submission `(P1)` `Implemented`
- **Description:** Students cannot rewrite a proposal after submitting, except through a `revision_required` cycle.
- **Acceptance Criteria:**
  - **GIVEN** a proposal in `submitted`/`under_review`
  - **WHEN** the student opens the form
  - **THEN** fields are read-only
  - **AND** the database guard blocks direct updates.

### 4.4 Kaprodi Review

#### `REQ-REV-01`: Review queue and detail `(P0)` `Implemented`
- **Description:** Kaprodi sees a queue filtered by current period, then a detail page with the proposal, references, and decision actions.
- **Acceptance Criteria:**
  - **GIVEN** submitted proposals in the current period
  - **WHEN** Kaprodi opens `/kaprodi`
  - **THEN** Antrian/Semua filters work with load-more
  - **AND** a card opens `/kaprodi/proposal/:id`.

#### `REQ-REV-02`: Atomic decision with audit log `(P0)` `Implemented`
- **Description:** Approve/revise/reject is one transaction via `decide_proposal`, including the audit row.
- **Acceptance Criteria:**
  - **GIVEN** a valid pending proposal
  - **WHEN** Kaprodi decides
  - **THEN** status and `approval_logs` commit together
  - **AND** the student receives a push/in-app notification
  - **AND** the decision note is stored in `revision_notes` for revision or rejection, with the action and note recorded in `approval_logs`.

#### `REQ-REV-03`: Kaprodi cannot change non-decision fields `(P0)` `Implemented`
- **Description:** The staff update guard restricts Kaprodi updates: content fields and supervisor ids are immutable for Kaprodi; only the decision set may change.
- **Acceptance Criteria:**
  - **GIVEN** a Kaprodi JWT
  - **WHEN** an update targets content fields (`problem_statement`, `proposed_solution`, `proposed_title`, `concentration`, `research_theme`, `research_location`, `extra_answers`, ids/timestamps) or either supervisor
  - **THEN** the database raises `Staf hanya dapat mengubah kolom keputusan pada proposal` or `Kaprodi tidak dapat menetapkan pembimbing`
  - **AND** the sanctioned decision path remains `decide_proposal` (atomic update + `approval_logs`).
- **Validation & Constraints:** Migration `0036` blocks direct staff updates to `submission_stage` and the decision or assignment columns. Kaprodi uses `decide_proposal` and Admin uses `assign_proposal_supervisors`.

#### `REQ-REV-04` Archive title similarity `(P1)` `Implemented`

- The Kaprodi detail loads results automatically after submission. Admin can open the same results from **Penugasan Pembimbing** for approved and completed proposals.
- The archive consists of approved and completed proposals in the PWA across academic periods. Each check excludes the target and returns up to five matches at or above 55%. The results show the title, period, score, matched terms or spelling evidence, and research location where available.
- A normalized exact title scores 100%. Other scores use 65% trigram similarity and 35% Dice overlap of significant terms. A declared location mentioned in the title is removed for approximate scoring. The title decision belongs to Kaprodi.

### 4.5 Admin Operations

#### `REQ-ADM-01`: Dashboard metrics `(P1)` `Verified`
- **Description:** Admin landing shows totals, verification queue, 6-month trend, concentration distribution, and recent activity.
- **Acceptance Criteria:**
  - **GIVEN** a period is selected
  - **WHEN** the dashboard loads
  - **THEN** `admin_dashboard_stats(p_period_id)` is called first
  - **AND** client aggregation is used only as fallback.

#### `REQ-ADM-02`: Student directory `(P1)` `Verified`
- **Description:** Admin can search and sort students by name/NIM/phone/email/cohort and edit eligibility flags.
- **Acceptance Criteria:**
  - **GIVEN** a search term
  - **WHEN** typed
  - **THEN** results filter server-side (`search_students`) with pagination
  - **AND** gelombang tabs scope by period.

#### `REQ-ADM-03`: Supervisor management and assignment `(P0)` `Verified`
- **Description:** Admin CRUDs supervisors (name, NIDN and/or NUPTK, bidang) and assigns Pembimbing I & II after approval.
- **Acceptance Criteria:**
  - **GIVEN** an approved proposal without supervisors
  - **WHEN** both supervisors are assigned
  - **THEN** the RPC sets both ids, logs the action, and flips status to `completed`
  - **AND** assigning only one supervisor (or clearing one) sets the status back to `approved`; the RPC accepts proposals in `approved` or `completed`
  - **AND** load counts (`supervisor_load_stats`) inform distribution without blocking.
- **Assignment view:** Admin starts with incomplete assignments for the current semester. A paginated list shows assigned supervisors, with search, sorting, and filters for status and period. The assignment dialog shows the full title, archive similarity, and supervisor options with name and current-semester load. The selected supervisors’ expertise, NIDN, and NUPTK appear in expandable details when available.
- **Validation & Constraints:** Clearing a supervisor on a `completed` proposal regresses it to `approved`; read load stats after the change.

#### `REQ-ADM-04`: Form fields and research themes `(P1)` `Verified`
- **Description:** Admin manages dynamic fields and per-period research themes with drag-and-drop ordering.
- **Acceptance Criteria:**
  - **GIVEN** an admin reorders fields
  - **WHEN** saved
  - **THEN** order persists via `reorder_form_fields` and the student form reflects it.

#### `REQ-ADM-05`: Announcements and automated notification rules `(P2)` `Verified`
- **Description:** Admin sends announcements and configures scheduled rules (submission open/close, unverified reminders).
- **Acceptance Criteria:**
  - **GIVEN** an active rule and the current period
  - **WHEN** its schedule fires
  - **THEN** `notification-dispatch` sends only to eligible recipients and records deliveries
  - **AND** announcements appear in-app and optionally by push.

#### `REQ-ADM-06`: Writing guides `(P1)` `Verified`
- **Description:** Admin CRUDs PDF guides (PDF-only, max 10 MB enforced both client-side and on the `guides` Storage bucket) and controls whether each guide is always visible or shown only after proposal approval.
- **Acceptance Criteria:**
  - **GIVEN** an active guide with `visible_after_approval = false`
  - **WHEN** any student opens the dashboard
  - **THEN** "Panduan Penulisan" lists the guide immediately
  - **AND** guides with `visible_after_approval = true` appear only once the student has an `approved`/`completed` proposal.
- **Validation & Constraints:** Deleting requires typing `HAPUS PANDUAN <title>`; uploads upload Storage objects before inserting the row and use the `<div role="button">` drop-zone pattern.

#### `REQ-ADM-07`: Eligibility rules management `(P0)` `Verified`
- **Description:** Every rule has an active toggle; numeric rules also have a value input.
- **Acceptance Criteria:**
  - **GIVEN** an admin deactivates `min_sks`
  - **WHEN** a student checks eligibility
  - **THEN** SKS no longer blocks, and the checklist omits it.

#### `REQ-ADM-08`: Payment CSV import `(P0)` `Verified`
- **Description:** Bulk registration update from a finance export.
- **Acceptance Criteria:**
  - **GIVEN** a CSV with a `nim` column
  - **WHEN** the admin imports it
  - **THEN** `import_payments` upserts records, flips registration, auto-approves eligible pending requests, and writes a batch audit row
  - **AND** malformed rows are reported without aborting valid ones.
- **Validation & Constraints:** Client-side parsing (`parsePaymentCsv`), no new CSV dependency; NIM is the only match key.

### 4.6 Notifications

#### `REQ-NOTIF-01`: In-app notification center `(P1)` `Implemented`
- **Description:** Role-specific notification sources with deep links and an unread badge.
- **Acceptance Criteria:**
  - **GIVEN** an authenticated user
  - **WHEN** they open `/notifikasi`
  - **THEN** visible items are marked read and the badge clears
  - **AND** deep links route student → dashboard, Kaprodi → review, Admin → admin tabs (never the Kaprodi queue).
- **Validation & Constraints:** Read IDs are capped at 500 in localStorage.

#### `REQ-NOTIF-02`: Web Push with graceful fallback `(P2)` `Implemented`
- **Description:** Students and staff can subscribe to device push; the app works without it.
- **Acceptance Criteria:**
  - **GIVEN** VAPID is configured and the user grants permission
  - **WHEN** a status/announcement event occurs
  - **THEN** `push-notify` dispatches to `user_id` or role in chunks
  - **AND** without VAPID or permission, the toggle is hidden and in-app notifications remain.

#### `REQ-NOTIF-03`: Scheduled/automated dispatch `(P2)` `Implemented`
- **Description:** Announcements and time-based rules are dispatched server-side.
- **Validation & Constraints:** A scheduled announcement requires a valid calendar date and a 24-hour time in the device timezone. Automatic rules accept a 24-hour WITA time. Validation and deletion confirmation use the Admin interface.
- **Acceptance Criteria:**
  - **GIVEN** an active `notification_rules` entry
  - **WHEN** the cron/manual trigger runs
  - **THEN** delivery is scoped to the current period and deduplicated per recipient/day.

### 4.7 Lampiran & Printing

#### `REQ-LAMP-01`: Printable Lampiran 1 `(P1)` `Verified`
- **Description:** After submission, the student/Kaprodi can print or save the proposal as Lampiran 1.
- **Acceptance Criteria:**
  - **GIVEN** a submitted proposal owned by the student (or a Kaprodi reviewing it)
  - **WHEN** `/lampiran-1/:id` opens
  - **THEN** the sheet renders from the proposal data and prints without chrome
  - **AND** unauthorized users cannot open it (`canViewProposal`).

#### `REQ-LAMP-02`: Lampiran 2 (Form Judul) after approval `(P1)` `Verified`
- **Description:** Lampiran 2 is available only once the title is approved/completed.
- **Acceptance Criteria:**
  - **GIVEN** a proposal in `approved` or `completed`
  - **WHEN** `/lampiran/:id` opens
  - **THEN** the Form Judul renders and prints
  - **AND** the same route is blocked for other statuses.

#### `REQ-LAMP-03`: Official print styling `(P1)` `Implemented`
- **Description:** Print sheets follow campus conventions.
- **Acceptance Criteria:**
  - **GIVEN** a Lampiran print view
  - **WHEN** printed or saved as PDF
  - **THEN** Times New Roman, black text, justified paragraphs, and a 3-column letterhead grid are used
  - **AND** signature blocks avoid page breaks (`break-inside-avoid`) and the sheet stays white in dark mode.

### 4.8 PWA, Offline & UI Shell

#### `REQ-PWA-01`: Installable offline-capable PWA `(P1)` `Implemented`
- **Description:** Manifest, generated service worker, and precached shell provide an installable app.
- **Acceptance Criteria:**
  - **GIVEN** a production build served over HTTPS
  - **WHEN** the app is installed and later opened offline
  - **THEN** the shell and saved drafts remain available
  - **AND** the build stays within the bundle budget.

#### `REQ-PWA-02`: Install and update prompts `(P1)` `Verified`
- **Description:** Install prompting is deferred, snoozable, and platform-aware; update prompts take priority.
- **Acceptance Criteria:**
  - **GIVEN** the app opens
  - **WHEN** 4 seconds pass (or 2 seconds after login)
  - **THEN** an install banner may appear, skipping auth routes
  - **AND** "Nanti" snoozes 3 days, dismissal 7 days, and iOS shows Share-sheet instructions.

#### `REQ-PWA-03`: Theme system `(P1)` `Verified`
- **Description:** Light is the default; dark and system are opt-in and applied without FOUC.
- **Acceptance Criteria:**
  - **GIVEN** a first-time visitor
  - **WHEN** the app paints
  - **THEN** light tokens apply before first paint (anti-FOUC script)
  - **AND** choosing "Sistem" follows OS changes live, persisting `localStorage['uncp-theme']`.

#### `REQ-PWA-04`: Offline status and sync feedback `(P1)` `Implemented`
- **Description:** The shell communicates offline state and update readiness.
- **Acceptance Criteria:**
  - **GIVEN** the browser goes offline
  - **WHEN** the student edits a draft
  - **THEN** an offline bar explains that the draft is stored locally
  - **AND** the sync queue drains on reconnect with visible status.

#### `REQ-PWA-05`: Responsive role shell `(P1)` `Implemented`
- **Description:** Student/staff shells adapt between bottom navigation and desktop sidebars, with keep-alive tabs.
- **Acceptance Criteria:**
  - **GIVEN** a viewport below `lg`
  - **WHEN** the user navigates tabs
  - **THEN** a persistent bottom nav with sliding highlight is shown
  - **AND** at `lg+` the sidebar expands and pushes content without overlaying it.

## 5. Data Models & Interface Contracts

### 5.1 Core Entities (PostgreSQL)

```sql
profiles            (id uuid PK → auth.users, role student|kaprodi|admin, nim text UNIQUE,
                     full_name, phone, email, google_email, student_status reguler|konversi,
                     concentration rpl|jaringan|sig|multimedia|desain_web,
                     total_sks int, current_semester int, pdk_completed bool,
                     is_registered_current_semester bool)

academic_periods    (id uuid, label text, is_current bool)  -- exactly one current
academic_years      (legacy mirror kept consistent by set_current_academic_period)
eligibility_rules   (rule_key text PK, rule_value jsonb, is_active bool)
submission_schedules(academic_period_id, day_of_week int 0..6, is_active bool)  -- 0 = Sunday
supervisors         (id, full_name, nidn, nuptk, bidang, is_active)  -- lookup only, no auth

proposals           (id uuid, client_id uuid UNIQUE, student_id, academic_period_id,
                     concentration, research_theme, research_location, proposed_title,
                     problem_statement, proposed_solution, extra_answers jsonb,
                     status draft|submitted|under_review|revision_required|approved|rejected|completed,
                     submission_stage, revision_notes, approved_at, approved_by,
                     supervisor_1_id, supervisor_2_id, created_at, updated_at, submitted_at)
form_fields         (field_key, label, field_type short_text|long_text|select|references,
                     storage_kind proposal_column|extra, proposal_column, min_words, min_count,
                     required, sort_order, is_active, is_system, print_on_cover, print_on_attachment)
proposal_references (proposal_id, citation_text, sort_order, legacy file_path, document_url, document_verified_at)
approval_logs       (proposal_id, actor_id, action, notes, created_at)

eligibility_verification_requests (student_id, academic_period_id, status, notes, requested_at)
payment_records     (student_id, academic_period_id, paid_at)     -- registration fact
payment_imports     (file_name, row_count, imported_by, created_at)
writing_guides      (id, title, description, category proposal|skripsi|lainnya, file_path,
                     visible_after_approval, sort_order, is_active)

announcements       (id, title, body, audience, published_at, created_by)
announcement_reads  (announcement_id, user_id)
notification_rules  (id, rule_key, is_active, schedule config, payload)
notification_rule_runs / notification_rule_deliveries  -- execution + dedupe audit
push_subscriptions  (user_id, endpoint, p256dh, auth_key)
identity_mismatch_log (user_id, attempted_email, reason, created_at)
```

### 5.2 RPCs / Contracts

| Operation | Input | Output / Effect | Errors | Refs |
| :--- | :--- | :--- | :--- | :--- |
| `get_student_onboarding_cohorts()` | — | Cohort choices with estimated semester, active period, and semester bounds | Empty when cohort choices are unavailable | `REQ-AUTH-01`, `REQ-ELIG-04` |
| `complete_google_student_academic_profile(...)` | NIM, phone, name, concentration, cohort, and active period id | Saves the initial academic profile and completes the existing Google identity checks in one transaction | Invalid cohort, stale period, or identity conflict | `REQ-AUTH-01` |
| `complete_student_academic_profile(...)` | concentration, cohort, active period id, optional name/phone | Saves initial concentration and cohort once for NIM + password students on `/lengkapi-profil` | Invalid cohort, stale period, or already completed | `REQ-AUTH-02` |
| `review_eligibility_verification(...)` | request id, status, admin note, profile patch fields | Atomically locks the pending request (`FOR UPDATE`), updates profile + `eligibility_verified_at` (when approved), and marks the request reviewed | Not admin, request already processed | `REQ-ELIG-02` |
| `upsert_my_push_subscription(...)` | endpoint, p256dh, auth, user_agent | Safely re-binds a shared-device push endpoint to `auth.uid()` without cross-user hijack | Unauthenticated | `REQ-NOTIF-02` |
| `check_student_eligibility(p_student uuid)` | student id | `table(ok boolean, reason text)` → single row | RLS denied | `REQ-ELIG-01` |
| `request_eligibility_verification(p_note text)` | optional note | `uuid` request id | not a student | `REQ-ELIG-02` |
| `decide_proposal(p_proposal_id uuid, p_status text, p_notes text)` | proposal, target status, notes | `jsonb` proposal + audit row | invalid transition, not Kaprodi | `REQ-REV-02` |
| `get_proposal_title_similarity(p_proposal_id uuid)` | proposal id | archive count, check time, and ranked candidates with score and reasons | staff role and target status enforced | `REQ-REV-04` |
| `assign_proposal_supervisors(p_proposal_id uuid, p_supervisor_1_id uuid, p_supervisor_2_id uuid)` | proposal + supervisor ids (second nullable) | `jsonb` proposal; `completed` only when both set, otherwise `approved` (a clear can downgrade `completed`) | not admin, invalid status | `REQ-ADM-03` |
| `import_payments(p_records jsonb, p_period_id uuid, p_file_name text)` | parsed rows, period, file name | `jsonb` import summary; flags flipped + requests auto-approved | malformed payload | `REQ-ADM-08` |
| `admin_dashboard_stats(p_period_id uuid)` | period id | `jsonb` aggregate metrics | — | `REQ-ADM-01` |
| `supervisor_load_stats()` | — | `jsonb` per-supervisor load for current period | — | `REQ-ADM-03` |
| `search_students(p_q text, p_period_id uuid, p_limit int, p_offset int)` | search, period, paging | `jsonb` matching student rows | — | `REQ-ADM-02` |
| `set_current_academic_period(p_period_id uuid)` | period id | `void`; flips `is_current` atomically | not admin | `REQ-ELIG-04` |
| `is_submission_day_open()` | — | boolean for current period | — | `REQ-ELIG-03` |
| `get_nim_registration_info(p_nim text)` | NIM | `table(registered boolean, masked_email text)` (anon) | — | `REQ-AUTH-04` |
| `list_google_identity_issues()` / `resolve_google_identity(...)` | — / target | anomaly list / resolution result | not admin/service role | `REQ-AUTH-04` |
| `reorder_form_fields(...)` / `reorder_research_themes(...)` | ordered ids | persisted order | not admin | `REQ-ADM-04` |

### 5.3 Edge Functions

| Function | Trigger | Side effect | Auth |
| :--- | :--- | :--- | :--- |
| `push-notify` | status change or in-app trigger | Web Push per `user_id` or role, chunked | Admin can target roles and users. Kaprodi can target individual students. Student requests can notify Kaprodi for a server-verified submission belonging to the caller. |
| `notification-dispatch` | cron or admin action | announcements + scheduled rules, deduped | admin / cron secret |
| `push-diag` | admin diagnostics | reports subscription health | admin |
| `delete-ghost-user` | "Batal" on the unregistered-account popup | deletes an OAuth ghost with no NIM/proposal | user JWT (own account) |
| `verify-reference-pdf` | add a PDF link or check saved links before submission | verifies public PDF access and writes the authoritative timestamp | student JWT and editable draft ownership |

### 5.4 Schema Migration History (`supabase/migrations/`)

| Migration | Scope |
| :--- | :--- |
| `0001_init` | Core schema: profiles, proposals, references, logs, rules, schedules. |
| `0002_rls` | Row Level Security policies. |
| `0003_seed` | Seed eligibility rules, sample schedules, system form fields. |
| `0004_nim_verification` | NIM availability/verification helpers. |
| `0005_google_auth` | Google OAuth support (1 NIM ↔ 1 Gmail groundwork). |
| `0006_google_profile_guard` | Google profile completeness guard. |
| `0007_form_fields` | Dynamic form fields + `extra_answers`. |
| `0008_research_themes` | Research themes per period/concentration. |
| `0009_announcements` | Announcements + notification rules. |
| `0010_perf_indexes_and_stats` | Perf indexes, `admin_dashboard_stats`, batch reorder. |
| `0011_supervisor_load_stats` | FK indexes + `supervisor_load_stats()`. |
| `0012_supervisor_nuptk_bidang` | `nuptk` + `bidang` columns. |
| `0013_academic_periods` | `academic_periods`; period-scoped proposals/schedules/stats. |
| `0014_fix_set_current_period` | Fix `set_current_academic_period()` WHERE clause. |
| `0015_admin_stats_overload` | Drop the no-argument stats overload. |
| `0016_service_role_role_change` | Allow `service_role` through `guard_role_change`. |
| `0017_fix_service_role_guard` | Follow-up guard fix for CLI staff creation. |
| `0018_staff_portal_settings` | Staff portal path/enabled settings + public read policy. |
| `0019_supervisor_delete_cascade` | Supervisor FKs `ON DELETE SET NULL`. |
| `0020_fix_handle_new_user_nim` | Restore NIM/phone metadata in `handle_new_user`. |
| `0021_perf_and_security` | pg_trgm indexes, `search_students`, role-escalation fix, search_path, revokes. |
| `0022_staff_guards_and_atomic_decision` | Staff column guard + atomic `decide_proposal`. |
| `0023_atomic_supervisor_assignment` | Atomic `assign_proposal_supervisors`. |
| `0024_payment_imports` | `payment_imports`/`payment_records`, `import_payments`, `use_payment_import`. |
| `0025_writing_guides` | `writing_guides` + public `guides` bucket + storage RLS. |
| `0026_boolean_rules_by_is_active` | Boolean rules enforced solely by `is_active`. |
| `0027_google_identity_integrity` | Unique NIM index, identity self-heal, masked anon lookup, admin repair RPCs. |
| `0028`–`0030_identity_rpc_guards` | Service-role guard iterations; final check via `auth.role()`. |
| `0031_revoke_mask_email_public` | `mask_email_address` internal-only. |
| `0032`–`0033_google_only_registration` | Google-only attempt, reverted; NIM option restored. |
| `0034_nfr_hardening` | Revoke anon EXECUTE on internal functions; merge overlapping RLS policies. |
| `0035_finish_rls_merges` | Remaining policy merges (rules, announcements, guides, form fields, themes). |
| [`0036_security_hardening`](supabase/migrations/0036_security_hardening.sql) | Public signup role, proposal transitions, RPC authorization, reference edit lock, private PDF Storage, and payment import correction. |
| [`0037_proposal_title_similarity`](supabase/migrations/0037_proposal_title_similarity.sql) | Indexed archive comparison and read-only staff RPC. |
| [`0038_reference_pdf_links`](supabase/migrations/0038_reference_pdf_links.sql) | Verified PDF URL fields, submission guard, and read-only legacy Storage access. |
| [`0039_student_academic_onboarding`](supabase/migrations/0039_student_academic_onboarding.sql) | Calendar-based cohort choices and a restricted first-time write of concentration and cohort. |
| [`0040_student_academic_onboarding_all_methods`](supabase/migrations/0040_student_academic_onboarding_all_methods.sql) | Unified `/lengkapi-profil` RPC (`complete_student_academic_profile`) for NIM signups, stored `min_semester` cohort range, transaction-local RPC marker, and hardened profile field guard. |
| [`0041_db_audit_hardening`](supabase/migrations/0041_db_audit_hardening.sql) | Full DB/RLS audit remediation: proposal column/status guards, non-rejected period uniqueness, row-locked `decide_proposal`/`assign_proposal_supervisors`, atomic `review_eligibility_verification` & `upsert_my_push_subscription`, current-period-gated `import_payments` & rollover sync, revoked anon function leaks, narrowed `TO authenticated` RLS policies, `guides` bucket limits, FK `ON DELETE SET NULL`, and hot-query index cleanup. |

## 6. Edge Cases & Failure Modes

| Scenario | Trigger | Required System Behavior | Required UI Feedback | Refs |
| :--- | :--- | :--- | :--- | :--- |
| Duplicate submit / double click | rapid retry or replay | `client_id` uniqueness prevents a second row; disable while pending | button loading state, no duplicate card | `REQ-PROP-04` |
| Second approved title in a period | insert while an `approved`/`completed` proposal already exists for that period | database exception rejects the insert; no partial row | blocking message with the exact copy | `REQ-PROP-05` |
| Supervisor cleared on `completed` | admin removes supervisor I or II | status regresses to `approved` and an audit row is written | cards and stats show `approved`, not completed | `REQ-ADM-03` |
| Offline conflict | server version differs from the one in the local draft, or the proposal is no longer editable | keep the server version and retain the local copy for recovery | show both versions with an explicit choice to use the server version | `REQ-PROP-04` |
| Stale session / expired JWT | token expiry mid-action | refresh or redirect to login with `redirect` preserved | "Sesi berakhir" message | `REQ-AUTH-01` |
| RLS denial | crafted client request | `42501`/policy error mapped to a safe message | generic permission error, no SQL detail | `REQ-REV-03` |
| No current academic period | admin has not set `is_current` | eligibility and submission blocked; admin dashboard warns | explicit "Semester berjalan belum diatur" | `REQ-ELIG-04` |
| Payment CSV without `nim` | wrong file | abort import with row-level explanation, no partial writes | file rejected with reason | `REQ-ADM-08` |
| Duplicate NIM registration | race or retry | unique constraint error mapped to friendly copy | "NIM sudah terdaftar" | `REQ-AUTH-02` |
| VAPID/permission missing | no key or denied push | push toggle hidden; in-app notifications still work | no dead toggle | `REQ-NOTIF-02` |
| iOS install path | Safari, non-standalone | no native prompt; show Share-sheet steps | "Cara Pasang" sheet | `REQ-PWA-02` |
| Empty dataset | new period, no proposals | return empty lists, never 404 | empty state + CTA | `REQ-ADM-01` |
| Print page break | long Lampiran | signature blocks stay intact, sheets stay white | no orphaned signature | `REQ-LAMP-03` |
| RPC returns null | server/RLS anomaly | service throws instead of normalizing an empty row | generic failure, retry available | `REQ-REV-02` |

## 7. Non-Functional Requirements

- **Performance:** Lighthouse mobile Performance ≥ 80, FCP < 1.8s on 4G, and initial JS (gzip) < 200 KB. The 26 November 2026 login audit measured Performance 99 and Accessibility 100 in Chromium. The current production build generates 73 Workbox precache entries (`dist/sw.js`). [Audit evidence](docs/REVIEW.md#17-audit-menyeluruh-full-stack-dan-pengujian-e2e-2026-12-13)
- **Offline durability:** zero data loss on connection drop during edit; drafts always readable locally.
- **Security:** RLS on every table (`TO authenticated` with `(select auth.uid())`); no anon writes to proposals; no `service_role` in the client; no `supabase-api` response caching in the Service Worker; OWASP headers + CSP in `vercel.json`; secrets only in `.env.local` / Supabase secrets.
- **Verification baseline:** 37 Vitest files / 182 unit tests + 4 `e2e-inc/e2e` browser files / 16 cross-role E2E tests.
- **Accessibility:** WCAG 2.1 AA for forms, modals, focus rings, and contrast; keyboard-operable selects; `prefers-reduced-motion` respected.
- **Compatibility:** Chrome Android and Safari iOS 16.4+ (installed for push); desktop Chromium/Firefox/Safari.
- **Scalability:** staff dashboard uses RPC aggregation; lists paginate; notification fan-out chunks recipients (~40).
- **Maintainability:** business rules live in migrations; docs follow the five-file contract; tests accompany domain changes.

## 8. Open Questions & Cross-Artifact Analyze Gate

| ID | Question / Assumption | Status | Decision & Impact |
| :--- | :--- | :--- | :--- |
| `OQ-01` | On-device UAT sign-off (Android + installed iOS PWA) | `Open` | Remaining release gate; no `REQ-*` change expected. |
| `OQ-02` | Exact Lampiran 2 layout expected by Kaprodi | `Open` | Current layout mirrors campus template; a change would touch `lampiran.ts` and `DESIGN.md` print rules. |
| `OQ-03` | SKS/semester still admin-managed (no SIAKAD) | `Resolved` | Accepted for v1; payment import covers registration only. |
| `OQ-04` | Hard supervision quota | `Resolved` | Explicit non-goal; load is visibility-only. |

### Pre-Task `Analyze` Consistency Checklist

- [x] Every `REQ-*` maps to a module owner in `ARCHITECTURE.md` §3.
- [x] Every UI error/empty/loading state in §6 has a visual rule in `DESIGN.md`.
- [x] All `P0` requirements are `Implemented` or `Verified`; the only open items are release/UAT gates.
- [x] Non-goals are consistent with the role split (Kaprodi titles only; Admin assignment).
