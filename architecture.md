# RestoWatch — Architecture

## 1. High-level overview
A single backend API serves three role-based frontends (user, restaurant, admin) that are really just filtered views over one shared dataset — primarily the `complaints` table. Auth determines what each caller can see and do.

## 2. Tech stack
- **Backend:** Node.js + Express
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Frontend:** React (Vite)
- **Auth:** JWT (role embedded in token, verified server-side per request)
- **File storage:** S3-compatible bucket for evidence photos, accessed via signed URLs
- **Hosting:** Railway or Render (backend + DB), Vercel/Netlify (frontend)

## 3. Data model

### users
| field | type | notes |
|---|---|---|
| id | uuid | PK |
| name | string | |
| email | string | unique |
| password_hash | string | |
| role | enum | `user`, `restaurant`, `admin` |
| created_at | timestamp | |

### restaurants
| field | type | notes |
|---|---|---|
| id | uuid | PK |
| name | string | |
| address | string | |
| owner_id | uuid | FK → users.id (role must be `restaurant`) |
| verified | boolean | admin-verified business |
| current_rating | string | derived/cached, optional v1 |
| created_at | timestamp | |

### complaints
| field | type | notes |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK → users.id |
| restaurant_id | uuid | FK → restaurants.id |
| category | enum | e.g. `hygiene`, `food_quality`, `false_advertising`, `other` |
| description | text | |
| evidence_url | string[] | photo(s), nullable |
| status | enum | `submitted`, `under_review`, `dismissed`, `action_taken`, `cancelled`, `closed` |
| created_at | timestamp | |
| updated_at | timestamp | |

### complaint_responses
| field | type | notes |
|---|---|---|
| id | uuid | PK |
| complaint_id | uuid | FK |
| restaurant_id | uuid | FK |
| response_text | text | |
| evidence_url | string[] | nullable |
| created_at | timestamp | |

### complaint_status_history
| field | type | notes |
|---|---|---|
| id | uuid | PK |
| complaint_id | uuid | FK |
| actor_id | uuid | FK → users.id |
| from_status | enum | nullable (null on creation) |
| to_status | enum | |
| notes | text | required for admin actions |
| created_at | timestamp | |

## 4. Complaint state machine

```
submitted --> under_review --> dismissed --> closed
                             |
                             --> action_taken --> closed
                             |
                             --> cancelled --> closed
submitted --> cancelled (user can cancel before review starts)
```

Transition rules:
- `submitted → under_review`: triggered automatically once a restaurant views/responds, or manually by admin.
- `submitted → cancelled`: only by the complaint's own user.
- `under_review → dismissed | action_taken | cancelled`: only by admin, notes required.
- `dismissed | action_taken | cancelled → closed`: automatic, final state, read-only after this.

No status can be skipped. Every transition writes to `complaint_status_history`.

## 5. API structure (representative, not exhaustive)

```
POST   /api/auth/register
POST   /api/auth/login

POST   /api/complaints                    (user: create)
GET    /api/complaints?scope=mine         (user: own complaints)
GET    /api/complaints/:id                (user/restaurant/admin: role-checked)
PATCH  /api/complaints/:id/cancel         (user: only if status=submitted)

GET    /api/restaurant/complaints         (restaurant: own restaurant's complaints)
POST   /api/complaints/:id/response       (restaurant: submit response)

GET    /api/admin/complaints              (admin: all, filterable)
PATCH  /api/admin/complaints/:id/action   (admin: dismiss/action_taken/cancel + notes)
GET    /api/admin/restaurants/:id/history (admin: repeat-offender view)
```

## 6. Access control summary
| Action | User | Restaurant | Admin |
|---|---|---|---|
| Create complaint | Yes | No | No |
| View own complaints | Yes | Yes (own restaurant only) | Yes (all) |
| Cancel complaint | Yes (own, pre-review only) | No | Yes (any, with notes) |
| Respond to complaint | No | Yes | No |
| Dismiss / mark action taken | No | No | Yes |

## 7. Auditability
`complaint_status_history` is append-only. No API endpoint should ever update or delete rows in this table — it is the trust layer of the entire system and must be tamper-evident.

## 8. Future considerations (not v1)
- Public aggregate ratings derived from complaint outcomes
- Notification system (email/SMS on status change)
- Admin role tiers (regional vs senior) for escalation workflows
- Appeals process for restaurants disputing an action_taken decision
