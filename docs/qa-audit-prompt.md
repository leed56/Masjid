# MasjidHub LK — Full App Audit & Test Prompt

Paste this whole prompt to an agent that has **Claude-in-Chrome** (browser automation) access.
It performs a navigation speed test + full CRUD (create → verify → edit → delete) on every
module, captures console/network errors, and returns a scored report.

---

## Environment

- **Admin app:** https://masjid-admin-web-tan.vercel.app
- **Login:** `jaamyy@gmail.com` / `masjidhub123`
- **Test masjid:** switch to **Jaamiuth Thowheed** (ஜாமியுத் தவ்ஹீத்) before testing —
  it is a safe place to create/delete throwaway data. Use the top-bar masjid switcher,
  or set cookie `active_masjid=2be2398a-649e-4c5a-8c93-db3684dee312` then reload.
- **Public portal (read-only check):** https://masjid-admin-web-tan.vercel.app/portal

> ⚠️ Only create and delete records you yourself made in this run. Tag every test record
> with the prefix **`QA-TEST`** (name/title/note) so cleanup is unambiguous. Never delete
> pre-existing data.

---

## Part A — Navigation speed test

For **every** sidebar item below, navigate to it and record:
`page · HTTP status · time-to-interactive (ms) · console errors · network 4xx/5xx`.

Measure load time with `performance.now()` around navigation, or
`performance.getEntriesByType('navigation')[0].duration`. Flag anything **> 2500 ms** as SLOW
and **> 5000 ms** as FAIL.

Nav items (expand every collapsed group first):

| Group | Routes |
|---|---|
| Overview | `/dashboard` |
| Members | `/members`, `/settings/areas` |
| Finance | `/payments`, `/slips`, `/collections`, `/donations/in-kind`, `/funds`, `/bills`, `/expenses`, `/reports` |
| Team | `/staff`, `/salaries`, `/staff/leave`, `/board` |
| Community | `/reminders`, `/announcements`, `/letters`, `/janaza`, `/jumma`, `/ramadan`, `/madarsa` |
| System | `/projects`, `/audit`, `/settings/branches`, `/settings` |
| Super-admin | `/super-admin` |

Also confirm on each page: no raw error overlay, the sidebar logo + Tamil name render,
the active nav item shows the gold bar, and the page has real content (not an empty shell).

---

## Part B — Full CRUD test per module

For each module: **Create** a `QA-TEST` record → **verify** it appears in the list →
**Edit** one field (if edit exists) → **Delete** it → **verify** it is gone. Record
pass/fail + any error at each step.

1. **Members** (`/members → Add`): name `QA-TEST Member`, phone `0770000001`, an area/road
   (type a new road name → confirm it auto-creates an area), monthly fee `100`. Verify in
   list + that a member code `M-####` was assigned. Edit phone. Delete.
2. **Areas** (`/settings/areas`): add `QA-TEST Road`. Verify. Delete.
3. **Payments** (`/payments → record`): for the QA member, amount `100`, this month. Verify
   it shows; approve it if there's an approval step; check it affects the dashboard total.
   Delete/void.
4. **Slips** (`/slips`): if upload-based, confirm the page loads and the pending list works
   (skip file upload if not feasible) — note as "manual".
5. **Collections** (`/collections → add`): box/Friday collection `QA-TEST`, amount `250`,
   today. Verify total updates. Delete.
6. **In-kind donations** (`/donations/in-kind → add`): item `QA-TEST Rice`, qty `1`, value
   `500`. Verify. Delete.
7. **Funds** (`/funds → add`): `QA-TEST Fund`. Verify. Delete.
8. **Bills** (`/bills → add`): `QA-TEST Electricity`, amount `300`, due date. Verify. Mark
   paid → confirm it does NOT 500 even with no fund. Delete.
9. **Expenses** (`/expenses → add`): `QA-TEST Expense`, amount `200`, category. Verify.
   Delete.
10. **Staff** (`/staff → add`): `QA-TEST Staff`, role `imam`. Verify. Edit. Delete.
11. **Salaries** (`/salaries`): generate/record a salary for QA staff if supported. Verify.
    Delete.
12. **Staff leave** (`/staff/leave → add`): QA staff, 2 days, reason `QA-TEST`. Verify
    pending count on dashboard. Approve then delete.
13. **Board** (`/board → add`): `QA-TEST Board Member`, position. Verify. Delete.
14. **Reminders** (`/reminders → add`): `QA-TEST Reminder`. Verify. Delete.
15. **Announcements** (`/announcements → add`): title `QA-TEST`, audience `all_members`.
    Verify (confirm audience value is accepted, not rejected). Delete.
16. **Letters** (`/letters`): generate an AI letter with subject `QA-TEST`; confirm it
    renders the masjid logo + Tamil name in the header. Delete/discard.
17. **Janaza** (`/janaza → add`): `QA-TEST Deceased`, date. Verify. Delete.
18. **Jumma** (`/jumma`): set/add a khateeb or topic `QA-TEST` for a date. Verify. Delete.
19. **Ramadan** (`/ramadan`): toggle a kanji/iftar/27th-night entry `QA-TEST`. Verify. Revert.
20. **Madarsa** (`/madarsa → add`): class/student `QA-TEST`. Verify. Delete.
21. **Projects** (`/projects → add`): `QA-TEST Project`, target amount. Verify. Delete.
22. **Settings → Branches** (`/settings/branches`): confirm it lists HQ + branches; do NOT
    create a branch (side effects) unless asked.
23. **Settings** (`/settings`): confirm masjid profile loads with the Tamil name, logo,
    address, Reg. No.; confirm logo preview is the circular image.
24. **AI assistant** (floating ✨ widget): type `Add member QA-TEST Ai, phone 0770000002,
    Test Road, fee 100`. Confirm it creates the member + auto-creates the area. Then delete
    that member.
25. **Reports** (`/reports`): confirm figures render and reflect the QA payment/collection
    before you deleted them (or note timing).

---

## Part C — Cross-cutting checks

- **Branch scoping:** create a QA member in Jaamiuth Thowheed, switch to another masjid,
  confirm the QA member is **not** visible there (no cross-tenant leak). Switch back.
- **Tamil rendering:** confirm the masjid name shows in Noto Sans Tamil (bold) on dashboard
  + sidebar, and the logo is a clean circle (no white box).
- **Responsive:** resize to 390 px (mobile). Confirm the sidebar collapses to a drawer, the
  hamburger works, and the dashboard/cards stack without horizontal scroll.
- **Console/network:** keep the console open the whole run; list every uncaught error,
  failed request (4xx/5xx), and any React hydration warning, with the page it occurred on.
- **Auth guard:** open an admin URL in a logged-out tab → must redirect to `/login`.

---

## Output format

Return:

1. **Speed table** — every route with load ms + SLOW/FAIL flags, sorted slowest first.
2. **CRUD matrix** — module × {create, verify, edit, delete} = ✅ / ❌ / N-A, with the error
   text for any ❌.
3. **Bug list** — each issue: severity (P0 blocker / P1 / P2 / P3), page, repro steps,
   expected vs actual, console/network evidence.
4. **Cleanup confirmation** — every `QA-TEST` record was deleted; list anything left behind.
5. **Overall verdict** — pass/fail + top 5 things to fix first.
