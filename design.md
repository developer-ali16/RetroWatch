# RestoWatch — Design

## 1. Design principles
- **Transparency first** — every party should always be able to see exactly where a complaint stands and why.
- **Trust through clarity** — plain language over legal/bureaucratic jargon. Status labels should be self-explanatory.
- **Low friction for reporting** — filing a complaint should take under 2 minutes on mobile.
- **Calm, not alarming** — this is an accountability tool, not a shaming tool. Neutral tone throughout, especially on the restaurant side.

## 2. Visual direction
- Clean, official-feeling but approachable — closer to a modern civic-tech product than a consumer app.
- Neutral base palette (whites/grays) with status colors used consistently everywhere:
  - Submitted — neutral gray/blue
  - Under review — amber/purple (in progress)
  - Action taken — coral/red (accountability outcome)
  - Dismissed / cancelled — gray (closed, no action)
  - Closed — muted, archived look
- One consistent status badge component used across all three dashboards so the same complaint looks identical no matter who's viewing it.

## 3. User dashboard
- **Complaint list view:** card per complaint — restaurant name, category, status badge, date filed.
- **New complaint form:** restaurant search/select → category dropdown → description → optional photo upload → submit.
- **Complaint detail/timeline view:** vertical timeline showing each status change with timestamp and (where applicable) admin notes. This is the trust-building screen — make it prominent.
- **Cancel action:** visible only while status = submitted, with a confirmation step.

## 4. Restaurant dashboard
- **Complaints inbox:** list of complaints against the restaurant, sorted newest first, status badge visible.
- **Complaint detail view:** full complaint text + evidence, with a clear "Respond" action if still under_review.
- **Response form:** text box + optional evidence upload, one submission per complaint (no back-and-forth thread in v1 — keeps scope simple).
- **History/reputation view:** past complaints and outcomes, so an owner can see patterns, not just the current one.
- Tone matters here: this should feel like a fair due-process screen, not an accusation wall.

## 5. Admin dashboard
- **Queue view:** all complaints, filterable by status/category/date/restaurant, sortable by oldest-first (default) so nothing stalls.
- **Complaint review screen:** side-by-side — user's complaint + evidence on one side, restaurant's response + evidence on the other, admin action panel below.
- **Action panel:** three clear buttons — Dismiss / Mark action taken / Cancel — each opens a required notes field before confirming (no silent one-click actions).
- **Restaurant profile view:** full complaint history per restaurant, useful for spotting repeat offenders — surface a simple "X complaints in last 90 days" indicator.

## 6. Shared components
- **Status badge** — one component, reused everywhere, colors as defined in section 2.
- **Timeline component** — reused on user and restaurant detail views, admin sees an extended version with internal notes.
- **Evidence viewer** — consistent photo gallery/lightbox for viewing uploaded evidence across all three roles.

## 7. Accessibility & mobile
- Mobile-first for the user-facing complaint form (most complaints will originate on-site, on a phone).
- Sufficient color contrast on all status badges — don't rely on color alone, pair with text labels.
- Admin dashboard can be desktop-optimized first (typically used at a desk), but should remain usable on tablet.

## 8. Open design questions
- Should restaurants see the complainant's identity, or should complaints be anonymized to the restaurant (visible only to admin)? This has real trust/safety implications and should be decided before building the restaurant response screen.
- Should there be a public-facing restaurant profile page (outside login) showing aggregate outcomes, or is all complaint data admin/party-only in v1?
