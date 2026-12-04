# Backend integration notes (Part E) & E2E acceptance test scenario (Part F)

## Part E — Mobile ↔ Backend integration

### Base URL
- Default: `http://localhost:5000` (dev)
- Configure via `mobile/app.json` `extra.API_BASE_URL` or `EXPO_PUBLIC_API_BASE_URL`
- Read in `mobile/src/api/client.ts` as `API_BASE_URL`

### Authentication
- Backend uses `express-session` + `connect-pg-simple` + passport-local.
- Session cookie name: `connect.sid`
- Mobile client persists the cookie in `expo-secure-store` key `mediabot_session_cookie`
- Every axios request attaches the stored `Cookie` header; `Set-Cookie` responses
  (login/register) are written back to SecureStore.
- Endpoints used:
  - `POST /api/auth/register` → sets cookie, returns `{ user }`
  - `POST /api/auth/login` → sets cookie, returns `{ user }`
  - `POST /api/auth/logout` → clears cookie
  - `GET /api/auth/me` → returns `{ user }` or 401
  - `POST /api/auth/password-reset/request` → enumeration-resistant, 200 always
  - `POST /api/auth/password-reset/confirm` → `{ token, password }`

### Endpoints consumed by the mobile app
| Screen | Endpoints |
|--------|-----------|
| Dashboard | `GET /api/dashboard/summary`, `POST /api/auth/logout` |
| Restriction | `GET /api/restriction/status`, `GET /api/restriction/override`, `POST /api/restriction/override`, `POST /api/restriction/override/revoke`, `GET /api/pause`, `POST /api/pause` |
| Apps | `GET /api/applications`, `GET /api/user/applications`, `POST /api/user/applications`, `DELETE /api/user/applications/:appId` |
| Usage | `POST /api/usage`, `GET /api/usage/today`, `GET /api/usage/range` |
| Activities | `GET /api/activities`, `POST /api/activities`, `PUT /api/activities/:id`, `DELETE /api/activities/:id` |
| Activity sessions | `POST /api/activities/:id/sessions`, `POST /api/activities/sessions/:id/end`, `POST /api/activities/sessions/:id/verify`, `GET /api/activities/sessions` |
| Gaming | `GET /api/gaming/config`, `POST /api/gaming/config`, `POST /api/gaming/sessions`, `POST /api/gaming/sessions/:id/end`, `GET /api/gaming/sessions` |
| Coach | `POST /api/ai/coach/analyze`, `GET /api/ai/coach/report` |
| Notifications | `GET /api/notifications`, `POST /api/notifications`, `PUT /api/notifications/:id/read` |
| Settings | `GET /api/export`, `DELETE /api/account` |

### Rate limiting
- General API: 120 req/min
- Auth routes: 10 req/min
- Disabled when `NODE_ENV=test`; ensure enabled in production.

### Known gap
- Express 4 does not await async `passport.deserializeUser`, so cross-request
  session restore is racy. The mobile app relies on the cookie being present;
  if the server fails to restore `req.user`, `/api/auth/me` returns 401 and the
  app treats the user as unauthenticated. Fix: upgrade to Express 5 or wrap
  `passport.session()` (see AUDIT_REPORT.md).

## Part F — E2E acceptance test scenario

Cannot be executed in this environment (no real PostgreSQL DB, no mobile
device/simulator, no Expo toolchain). Documented here for future execution.

### Prerequisites
1. Provisioned PostgreSQL with `DATABASE_URL` set.
2. MediaBot backend running (`npm run dev`, port 5000).
3. Mobile app installed on Android emulator or iOS simulator.
4. `EXPO_PUBLIC_API_BASE_URL` pointing to the backend.

### Scenario: "Parent sets a social-media limit and the teen is blocked"

1. **Register** → `POST /api/auth/register` (username `teen`, password). Expect 201 + cookie.
2. **Verify me** → `GET /api/auth/me` returns the user.
3. **Catalog** → `GET /api/applications` returns seeded apps including Instagram.
4. **Set limit** → `POST /api/user/applications` with Instagram `appId`, `dailyLimitMinutes=30`, `isRestricted=true`. Expect 200.
5. **Record usage** → `POST /api/usage` with Instagram `appId`, `minutes=30`. Expect 200.
6. **Check restriction** → `GET /api/restriction/status` returns Instagram `restricted: true`, reason "daily limit reached".
7. **Pause** → `POST /api/pause` `{ isPaused: true, reason: "dinner time" }`. Expect 200.
8. **Verify paused** → `GET /api/restriction/status` returns `isPaused: true`.
9. **Resume** → `POST /api/pause` `{ isPaused: false }`. Expect 200.
10. **Override** → `POST /api/restriction/override` `{ reason: "homework", expiresAt: <1h> }`. Expect 200 + override active.
11. **Verify override** → `GET /api/restriction/status` returns `isOverrideActive: true`.
12. **Revoke** → `POST /api/restriction/override/revoke`. Expect 200.
13. **Activity** → `POST /api/activities` `{ name: "Math homework", durationMinutes: 45 }`. Expect 201.
14. **Session** → `POST /api/activities/:id/sessions`. Expect 201.
15. **End session** → `POST /api/activities/sessions/:id/end` `{ elapsedMinutes: 40 }`. Expect 200.
16. **Verify** → `POST /api/activities/sessions/:id/verify` `{ method: "confirmation" }`. Expect 200 + verified.
17. **Coach** → `POST /api/ai/coach/analyze`. Expect 200 + analysis (or fallback if no OpenAI key).
18. **Export** → `GET /api/export`. Expect 200 + full user data.
19. **Delete** → `DELETE /api/account`. Expect 200; cookie cleared; subsequent `/api/auth/me` → 401.

### Expected assertions
- All mutating endpoints require a valid session cookie (401 without).
- User data isolation: user B cannot read/modify user A's resources (403/404).
- Rate limiting active in production (429 after threshold).
- Audit log records override, pause, export, deletion.
