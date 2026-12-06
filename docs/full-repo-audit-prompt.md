# MasjidHub LK — Full Repo + App Audit Prompt

Paste this to an agent that has: repo access (read/grep), a terminal, the Supabase **management API** (or MCP), and **Claude-in-Chrome** browser automation. It audits the codebase, every route/screen/button, the routes↔actions↔DB wiring, and DB health (including a paused database), then returns a scored report.

> Scope note: this is the deep audit. For a quick pre-release pass use `docs/qa-audit-prompt.md`.

---

## Environment
- **Repo:** `F:\Masjid` (monorepo; app at `apps/admin-web`).
- **Admin app:** https://masjid-admin-web-tan.vercel.app
- **Public demo (passwordless):** https://masjid-admin-web-tan.vercel.app/demo → "Enter the Demo" (logs into Masjid Al-Noor).
- **Demo login (if needed):** `admin@noor.lk` / `123456`. **Super-admin:** `jaamyy@gmail.com`.
- **Supabase project ref:** `htvaporsitmqrpufhvzs` (region ap-northeast-2). Management API: `POST https://api.supabase.com/v1/projects/<ref>/database/query` with `{query}` and a management token.
- **Demo reset:** `SELECT seed_noor_demo();` re-cleans Al-Noor. Tag any test data `QA-TEST` and delete it; never touch pre-existing data of other masjids.

---

## Part 0 — Database health (do this FIRST)
Supabase free-tier projects **pause after ~7 days idle** — every page then 500s.
1. Run `SELECT now();` via the management API.
   - Success → DB is awake. Note round-trip latency.
   - Error / timeout / "project is paused" → **DB IS PAUSED (P0)**. Report it and tell the user to resume it from the Supabase dashboard (Project → Resume) or via the API; the whole app is down until then. Do not continue functional tests until it is awake.
2. Check connection health: `list_tables` (or `SELECT count(*) FROM pg_stat_activity;`). Confirm the expected tables exist.
3. Read the Supabase **advisors** (security + performance) if available (`get_advisors`), and list any errors/warnings (missing RLS, unindexed FKs, etc.).

---

## Part 1 — Static repo audit (grep the codebase for known bug classes)
These are cheap and catch the highest-value defects. Report every hit with file:line.

1. **Ambiguous PostgREST embeds (PGRST201 → empty lists / 500s).** Tables with two FK paths (e.g. `payments`↔`receipts`) make `select('…, other(col)')` ambiguous. Find embeds that don't disambiguate with `!fk_name`:
   - `grep -rn "\.select(" apps/admin-web/src` → for any embed like `receipts(`, `payments(`, `members(` where two relationships can exist, verify a `!<fk>` hint is present. Flag bare `receipts(` / `payments(` embeds.
2. **References to non-existent DB columns** (→ runtime `undefined`, often a 500 via `formatDate`, `.toISOString()`, etc.). For each `supabase.from('X').select(...)` and each `row.field` access on the result, confirm `field` exists in the table. Pay special attention to date fields (`issued_at` vs `created_at`, `voided_reason` vs `void_reason`, `current_period_end` vs `expires_at`). Cross-check against `information_schema.columns`.
3. **HTML number inputs that reject valid amounts.** `grep -rnE "type=\"number\"[^>]*step=\{?(10|50|100|500|1000)\}?" apps/admin-web/src` — any `step` > 1 on a **money** field rejects off-grid values (e.g. 1500 with step 50). Money fields must be `step="any"`. (Whole-count fields like quantity may keep `step={1}`.)
4. **Active-masjid scoping mismatches (records "disappear").** Any list page filters by `getActiveMasjidId()`, but its add/record form must submit the **same** masjid. Flag forms that hardcode `masjids?.[0]?.id` or fetch members/funds **without** `.eq('masjid_id', <active>)`. Grep: `grep -rn "masjids?.\[0\]" apps/admin-web/src` and `grep -rn "getMyMasjids" apps/admin-web/src`, then confirm each corresponding data query is scoped to the active masjid.
5. **NOT NULL columns with no default that a form can omit** (→ insert 500s). For each insert action, cross-check inserted columns vs `is_nullable='NO' AND column_default IS NULL`. Known ones: `expenses.fund_id`, `payments.fund_id`, `funds.type`, `member_monthly_fees.due_date`.
6. **Enum/check-constraint values.** For every literal written to a constrained column (status/method/category/audience/role/type/fee_category), confirm it is in the table's CHECK list (e.g. announcements audience must be `all_members`, not `all`).
7. **Service-role usage.** `createAdminClient()` throws if `SUPABASE_SERVICE_ROLE_KEY` is missing/anon. Confirm the prod env var decodes as `service_role` (sha/role check) — a wrong value silently breaks super-admin + any RLS-bypassing read.
8. **Dead/oversized artifacts:** unused imports/vars that could fail `next build`, `console.log` of secrets, hardcoded tokens/keys committed in `src` (should be env only).

Also: run `npm run build` in `apps/admin-web` — it must compile with **no** type errors.

---

## Part 2 — Routes & navigation
1. Build the route inventory from the filesystem: list every `page.tsx` under `apps/admin-web/src/app`. Note each route's segment (`(admin)`, `(public)`, `super-admin`).
2. For every route, navigate to it in the browser (logged in as the demo admin; super-admin routes as `jaamyy`). Record: HTTP status, time-to-interactive, console errors, network 4xx/5xx, and whether real content rendered (no error overlay / "Application error").
3. Verify every **sidebar** nav item routes correctly and the active item highlights. Expand each collapsed group.
4. Verify **middleware** guards: a logged-out request to any `(admin)` route → `/login`; `/demo` and `/portal` load without auth; a non-super-admin hitting `/super-admin` → `/dashboard`.
5. Click-test **cross-page links**: every "Add", "Edit", "View", "Back", receipt links, "Record Payment", masjid switcher, breadcrumbs. Flag any 404 (e.g. an `/x/add` route that doesn't exist because the form is a reveal-button).

---

## Part 3 — Every screen: buttons & actions (functional)
For each module, enumerate every **button / form / server action** and exercise it. Create → verify (in list AND DB) → edit → delete, tagging records `QA-TEST`. Because several forms use **controlled inputs** and **reveal buttons**, drive them like a user (click the real submit button; fill the actual dropdowns) and **verify writes in the DB**, not just the UI.

Modules & their key actions:
- **Members** (`/members`): add (area auto-create, member code M-####), edit, soft-delete (status), families, fees, unpaid, collector sheet.
- **Payments** (`/payments` → `/payments/collect`): record cash (approved + receipt generated), pending slip, **approve/reject**, **receipt view** (opens without 500, shows PAID stamp), **WhatsApp share** button (opens wa.me with the member's number).
- **Slips** (`/slips`): pending list, review/approve.
- **Collections, In-kind, Funds, Bills** (+ **Mark Paid with no fund** must NOT 500), **Expenses**, **Reports**.
- **Staff** (add/edit/delete), **Salaries** (generate/pay), **Staff leave** (request/approve), **Board** (add, **End term & archive**, Past Committees history renders).
- **Reminders, Announcements** (audience `all_members` accepted), **Letters** (AI letter renders logo + name), **Janaza, Jumma, Ramadan, Madarsa, Projects**.
- **Settings** (profile: logo/name/address/reg), **Areas**, **Branches** (lists HQ+branches).
- **AI assistant** (✨ widget): "Add member QA-TEST …, Test Road, fee 100" → creates member + auto-creates area.
- **Super-admin**: create masjid (full provisioning: auth + masjid + admin link + subscription + **2 default funds**), edit, suspend/activate, **Record Payment (N months)**, **Reset Demo Data**, billing status column, password reset.

For each action record: worked? / error text / DB row created-updated-deleted correctly? / redirect correct?

---

## Part 4 — DB integrity
1. **RLS:** every per-masjid table must have SELECT/INSERT/UPDATE policies that let a `masjid_admin` operate but block cross-tenant access. Confirm `payments`, `members`, `collections`, `expenses`, `receipts`, etc. are readable by the masjid's admin and **not** by another masjid's admin.
2. **Referential integrity:** deleting a payment must not orphan a receipt (FK). The demo reset deletes receipts before payments — confirm no FK errors on reset.
3. **Constraints & defaults** as in Part 1.5/1.6, verified live by attempting an insert of a boundary value.
4. **Orphans:** payments without a member, fees without a member, board_members with no masjid, etc. (`LEFT JOIN … WHERE parent IS NULL`).

---

## Part 5 — Cross-cutting
- **Branch scoping:** create a `QA-TEST` record in one masjid, switch masjids, confirm it is NOT visible in the other; switch back.
- **Responsive:** at 390px the sidebar becomes a drawer, hamburger works, cards stack, no horizontal scroll.
- **Console/network:** keep console open all run; list every uncaught error, failed request, hydration warning, with the page.
- **Receipts/WhatsApp:** receipt prints cleanly (buttons hidden in print), WhatsApp deep-link formats `07…` → `+9477…`.
- **Billing:** a fresh masjid starts a 30-day Pro trial on first login; expiry shows a reminder banner on every page but never blocks; super-admin payment clears it.

---

## Output
1. **DB status** — awake/paused, latency, advisor findings.
2. **Static findings** — file:line list of each bug-class hit (Part 1), severity-ranked.
3. **Route table** — every route: status / TTI / errors, slowest first; any 404 links.
4. **Action matrix** — module × action = ✅ / ❌ / N-A, with error text + whether the DB row was correct.
5. **DB integrity** — RLS gaps, orphans, constraint/enum violations.
6. **Bug list** — severity (P0 blocker → P3), page/file, repro, expected vs actual, evidence (console/network/DB).
7. **Cleanup confirmation** — all `QA-TEST` deleted; demo reset if used.
8. **Verdict** — pass/fail + top 5 fixes.

> Known-good baselines (should still hold): amount fields `step="any"`; payments↔receipts embeds use explicit `!fk`; receipt page reads `created_at`/`void_reason`; new masjids get 2 seeded funds; `admin` client key is `service_role`.
