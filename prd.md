# RestoWatch — Product Requirements Document (PRD)

## 1. Problem statement
Many restaurants provide food that fails basic quality or safety standards, and there is often no clear, trusted channel for the public to report issues and see that something is actually done about them. Health authorities frequently lack a centralized, transparent system to track complaints, enforce accountability, and give restaurants a fair chance to respond.

## 2. Goal
Build a platform where citizens can file complaints against restaurants, restaurant owners can see and respond to complaints against them, and government/health admins can review, act on, or dismiss complaints — with the full history visible and traceable by all relevant parties.

## 3. Users & roles

| Role | Who they are | Primary need |
|---|---|---|
| User (complainant) | General public | File a complaint, track what happens to it |
| Restaurant | Restaurant owner/manager | See complaints against their business, respond, view outcome |
| Admin | Government/health authority | Review evidence, decide outcome, take enforcement action |

## 4. Core features (v1 scope)

### 4.1 User
- Register/login
- File a complaint against a restaurant (category, description, optional photo/evidence, date/location of incident)
- View own complaint list with current status
- View full status history/timeline for each complaint
- Cancel own complaint (only while status = `submitted`)

### 4.2 Restaurant
- Register/claim restaurant profile (verified by admin)
- View list of complaints filed against their restaurant
- View complaint details and evidence
- Submit a response/counter-evidence to a complaint
- View outcome and status history

### 4.3 Admin
- View all complaints across all restaurants, filterable by status, category, date, restaurant
- Review complaint details, user evidence, and restaurant response
- Take one of the following actions on a complaint:
  - **Dismiss** (no violation found)
  - **Mark action taken** (e.g. warning, fine, re-inspection ordered, closure — with notes)
  - **Cancel** (invalid/duplicate/spam complaint)
- Every action requires a note explaining the decision (stored permanently)
- View a restaurant's full complaint history to spot repeat offenders

## 5. Complaint lifecycle (see architecture.md for full state machine)
`submitted` → `under_review` → (`dismissed` | `action_taken` | `cancelled`) → `closed`

## 6. Non-functional requirements
- All status changes must be logged with actor, timestamp, and notes (auditability is core to trust in this system).
- Role-based access: each party sees only what they're authorized to see.
- Mobile-friendly (many users will file complaints from their phone, on-site).
- Evidence uploads (photos) must be supported for both complainants and restaurants.

## 7. Out of scope for v1
- Automated inspection scheduling
- Payment/fine collection integration
- Public star-rating aggregation (may come later, once complaint data volume is meaningful)
- Multi-language support (add post-launch based on region)

## 8. Success metrics
- Time from complaint submission to admin resolution
- % of complaints resolved (not left in `under_review` indefinitely)
- Repeat complaint rate per restaurant (signals whether action taken is effective)
- User trust/adoption — number of complaints filed over time

## 9. Open questions
- Should restaurants be able to request more time before a decision, or is their input limited to one response?
- Should there be an appeals process if a restaurant disputes an "action taken" outcome?
- Does the admin role need sub-tiers (e.g. regional admin vs senior admin) for escalation?
