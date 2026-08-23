# RestoWatch — Build Phases

## Phase 0 — Setup
- Initialize repo, .cursorrules, Prisma + PostgreSQL connection
- Set up auth scaffolding (register/login, JWT, role middleware)
- Deploy skeleton (empty backend + frontend) to confirm hosting pipeline works end to end

## Phase 1 — Core data model
- Implement `users`, `restaurants`, `complaints`, `complaint_status_history` tables via Prisma
- Seed script with sample restaurants and test users for each role
- No UI yet — verify schema and relations via API testing tool (e.g. Postman/Thunder Client)

## Phase 2 — User: file & track complaints
- Complaint creation endpoint + form (category, description, evidence upload)
- User complaint list + detail/timeline view
- Cancel complaint (only while `submitted`)
- This phase proves the core object (complaint) works end to end for one role

## Phase 3 — Restaurant: view & respond
- Restaurant registration/claim flow (admin-verified)
- Restaurant complaint inbox, filtered to their own restaurant_id
- Response submission (text + evidence)
- Auto-transition `submitted → under_review` on first restaurant view or response

## Phase 4 — Admin: review & act
- Admin queue view with filters (status, category, date, restaurant)
- Side-by-side complaint review screen (user evidence + restaurant response)
- Action panel: dismiss / action_taken / cancel, notes required, writes to status history
- Restaurant history view for spotting repeat offenders

## Phase 5 — Polish & trust features
- Full timeline UI on all three dashboards using shared status badge/timeline components
- Notifications (email at minimum) on status change
- Basic analytics for admin: resolution time, complaints by category/region, repeat-offender flags

## Phase 6 — Hardening & launch prep
- Rate limiting on complaint submission
- Evidence upload security review (file type/size validation, signed URLs)
- Role-permission audit — verify no cross-role data leakage (a restaurant can never see another restaurant's complaints, etc.)
- Load test the admin queue view for larger datasets
- Deploy to production, onboard first pilot health department/region

## Suggested sequencing note
Build strictly in this order — each phase depends on the previous one working end to end. Don't start Phase 3 (restaurant) until Phase 2 (user) is fully functional, since Phase 3 is just a second view over the same complaint data. Resist the urge to build all three dashboards in parallel — it multiplies debugging time when the shared data model isn't fully proven yet.
