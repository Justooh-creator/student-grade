<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- School data syncs via school_students/schools tables (one JSON row per learner); learner edits go through a persistent per-teacher field-operation outbox (src/lib/syncMerge.ts + syncQueue.ts) and the caller-rights sync_student_changes RPC, which applies an op only while its base value still matches and records same-field clashes in student_sync_conflicts — never upsert whole learner rows, because that lets one teacher's offline save erase another's marks. merge_student_ops (SQL) and mergeStudentOps (TS) must stay identical.
- School Details edits use the same pattern: a persistent per-teacher field outbox (src/lib/schoolSync.ts) sent to the caller-rights sync_school_changes RPC, with clashes in school_sync_conflicts and device-only images never sent — never update the whole schools.details record from the app, because a stale device would erase other teachers' changes. merge_school_ops (SQL) and mergeSchoolOps (TS) must stay identical.
- Private app screens live under the client-only _authenticated layout; the SSR public index renders the shared account form and sends authenticated users to the shared accountHome destination (School Details), preserving legacy / links and search parameters; keep payment checks separate from account access.
- A single root AccountProvider owns session transitions and cache invalidation; useUser consumes it so page mounts cannot create competing auth listeners.
- Spreadsheet reader libraries are dynamically loaded from the learner-upload action; imports are append-only and recheck class permissions, duplicates and capacity against current store data before one update.
- Broadsheets derive results and exact-stream ranking from the existing results module, use named landscape print pages, and reuse the existing PrintButton license gate so report-card grading and print rules remain unchanged.
- Privacy is a public route; school records and broadsheets stay under the authenticated layout.
- Keep both public manifest files identical for packaging tools.
- Generate Q&A packs in browser-safe seeded modules with shared quiz/exam rules; keep one pack in page state for quiz, exam and scheme so answers and printing never regenerate independently. Original revision banks must not be presented as official WAEC papers or verified curriculum.
- Lesson-note drafts use teacher-scoped local storage; their separate A4 print page and dynamically loaded DOCX exporter must never change report-card print licensing or scoring.
- Only verified curriculum references are official; teacher-provided examples stay editable and attributed.
- Attendance has its own early-years roster and class identifiers; reuse existing KG–Basic 9 school learners without expanding report-card class or scoring rules.
- Save attendance through an authenticated database RPC that validates membership, assignments and first-use trial atomically; never derive attendance licensing or permissions from browser storage.
- Daily fee totals are derived in the browser from saved attendance, payments and current rates (src/lib/fees.ts); learner profile rate_overrides inherit the general fee rate when absent and retain explicit zero; owner-only access and the trial gate are enforced by fee_admin_ok RLS.
- Fingerprint unlock is a device-local WebAuthn lock over the existing session (src/lib/biometric.ts + root FingerprintLock); it never replaces password sign-in or touches licensing.
- Sign-out uses signOutWithFingerprint before clearing session/caches; fallback is the OS PIN/password, never an app-stored PIN.
- Offline support uses vite-plugin-pwa generateSW with one guarded registrar (src/lib/registerSW.ts); never hand-write sw.js or register in preview/dev.
- Keep the optional school contact in the shared School record and render it through ReportSheet so local/cloud saves and all report exports use the same value.
- Individual print licenses lock to the first class printed via record_print_class; school/developer licenses and class-less prints (Q&A) are unrestricted — closes the multi-class loophole.
- Certificate editor preferences are transient display state; CertificatePreview fits the millimetre sheet on screen and resets for print, keeping school data and print licensing separate.
- Certificate emblems use shared vector artwork and a symmetric three-column signature footer with a separate stamp slot; typography sizing is display-only so templates and record data stay unchanged.
- Certificate signer edits and uploaded signatures remain transient studio state; role-aware defaults read saved school details without changing report-card assets. Shared SVG rosettes use unique IDs per rendered sheet to keep batch printing independent.
- Q&A selection maps displayed learning areas to exact available banks and leaves missing banks unavailable; English written packs keep composition choices, passage and literature together with their marking schemes.
- Lower-primary Q&A uses an independent browser-safe seeded generator and grade-filtered original banks; never fall back to upper-primary or JHS content because younger learners need shorter, concrete tasks.
- Certificate design elements are a static CDN catalogue (src/lib/certElements.ts) placed as transient % -positioned layers on CertificateSheet; they never touch licensing or school data.
- Report-card spacing comes from src/lib/reportLayout.ts (roomy without fees, compact with fees) with signatures pinned to the sheet bottom, so every card fills exactly one A4 page without changing scoring or print licensing.
- The public sign-in page carries the feature slideshow and headteacher FAQ as static components (FeatureShowcase, LandingFaq) so SSR stays data-free.
- Licenses print until their expiry date; print_window_closed always returns false and 1-term licenses stay locked to their first printed term via record_print — a test print must never lock a school out before the term ends.
- Developer school-license actions go only through the is_developer()-gated dev_list_schools / dev_set_school_license RPCs (term = 100 days, year = 365 days, added to remaining days), never direct client updates of schools.
- Class teachers see only "School license active"; the expiry date shows to headteachers, individual licenses and the developer (licenseLabel showDate), so the date never circulates to staff.
- Timetable editing follows canEditTimetable; retimeTimetable keeps breaks and named isActivity periods fixed-length, so custom activities use existing school sync without becoming subjects.
- GES term dates are optional one-tap chips (src/lib/gesCalendar.ts); never overwrite or default school dates.
- The register photo scanner calls Google Gemini directly with the project GEMINI_API (or GEMINI_API_KEY) secret, falling back across flash models on 404/5xx, so scanning does not consume workspace AI credits; errors name the real cause (quota, key, busy) instead of blaming photo clarity.
- dev_list_schools lists only schools with at least one member so abandoned draft schools stay out of the developer license dropdown.
- Developer announcements use developer-only RLS writes and list_my_announcements for server-validated audiences; account-scoped revision dismissals avoid leaking targeted notices. Refreshes use private per-account realtime doorbells, never table-row broadcasts.
- Bin clearing handles pending/restored archives via empty_student_bin: heads hide their school view; developers delete archives, never active learners.
- Broadsheet subject summaries print on their own named landscape page and reuse subjectSummary, preserving score-sheet pagination and Excel parity.
- Push ownership uses register_device_push with matching device keys and caller-derived membership; sign-out detaches this browser so shared devices cannot retain the previous recipient.
- Guard stored learner names with a trigger; new sync rows merge against an empty base to avoid clashes.
- School-wide School Details keys are head-only: sync_school_changes refuses them for non-heads, mirrored by HEAD_ONLY_SCHOOL_KEYS (src/lib/schoolAccess.ts); wipe a device only after loadSchool confirms no membership, since a dropped session reads the same.
- Device-only images (passport photos, SPIP receipts) also live in the IndexedDB vault (src/lib/photoVault.ts), keyed by record id; the store re-attaches photos after every roster load and only an explicit Remove deletes them, because roster swaps and device clean-ups must never lose pictures.
- SPIP uses its own head-only tables (spip_plans, spip_budgets, spip_entries) per year and term, written one field or row at a time; sums live in src/lib/spip.ts and it never touches report-card licensing.
- Register scanning tries up to five Google keys through scanCascade (src/lib/geminiKeys.ts): quota or a rejected key moves to the next key, a busy or retired model to the next model.
