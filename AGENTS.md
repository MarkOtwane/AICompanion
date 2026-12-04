# MediaBot

AI-powered digital discipline, screen-time management, and productivity enforcement platform.

## Tech stack
- Backend: Node.js, Express, TypeScript
- Database: PostgreSQL, Drizzle ORM
- Frontend: React (Vite) + Tailwind + shadcn/ui
- AI: OpenAI (gpt-4o) via secured backend API

## Required environment variables
Create a `.env` file in the project root:
```
DATABASE_URL=postgresql://user:pass@host:5432/db
SESSION_SECRET=change-me-in-production
OPENAI_API_KEY=sk-...
NODE_ENV=production
```

## Commands
| Command | Purpose |
|---|---|
| `npm run dev` | Start dev server (port 5000) |
| `npm run build` | Production build (vite + esbuild) |
| `npm start` | Start production server |
| `npm run check` | TypeScript typecheck |
| `npm test` | Run vitest unit tests |
| `npm run db:push` | Push Drizzle schema to PostgreSQL |

## API overview (all `/api` prefixed)
Auth: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/password-reset/request`, `POST /api/auth/password-reset/confirm`
Apps: `GET /api/applications`, `GET/POST/DELETE /api/user/applications`
Usage: `POST /api/usage`, `GET /api/usage/today`, `GET /api/usage/range`
Restriction: `GET /api/restriction/status`, `POST/GET /api/restriction/override`, `POST /api/restriction/override/revoke`, `POST/GET /api/pause`
Tasks: `GET/POST/PUT/DELETE /api/activities`, `POST /api/activities/:id/sessions`, `POST /api/activities/sessions/:sessionId/end|verify`, `GET /api/activities/sessions`
Gaming: `GET/POST /api/gaming/config`, `POST /api/gaming/sessions`, `POST /api/gaming/sessions/:sessionId/end`, `GET /api/gaming/sessions`
AI coach: `POST /api/ai/coach/analyze`, `GET /api/ai/coach/report`
Notifications: `GET/POST /api/notifications`, `PUT /api/notifications/:id/read|sent`, `GET /api/notifications/unsent`
Export/account: `GET /api/export`, `DELETE /api/account`

## Platform limitations (important)
MediaBot is a web dashboard + backend API. Native app blocking requires a mobile client:

- **Android:** usage monitoring via `UsageStatsManager` (requires "Usage access" permission); app blocking via Device Policy Manager (device owner/profile owner) or Accessibility Services (transparent disclosure required). A standard Play Store app cannot forcibly kill or block arbitrary third-party apps without these privileges.
- **iOS:** app restrictions via `FamilyControls` + `ManagedSettings` + `DeviceActivity` (Screen Time), requiring supervised device / MDM entitlements and user authorization. A regular App Store app cannot force-quit or block third-party apps.

MediaBot does not claim to forcibly log users out of Instagram, Facebook, TikTok, X, Snapchat, YouTube, Reddit, or games where the OS provides no such capability. The strongest legitimate platform mechanism is used on each supported platform, and limitations are disclosed in the restriction-status response (`reason` field) and UI.

## Security
- Passwords hashed with PBKDF2-SHA256 (210k iterations, random 16-byte salt).
- Session cookies: HttpOnly, SameSite=Lax, secure in production.
- Auth routes rate-limited (10 req/min); general API 120 req/min.
- All mutating endpoints require authentication (`requireAuth` middleware).
- User enumeration resistance on password-reset endpoints.
- Audit log records sensitive actions (override, pause, export, deletion).

## Tests
Unit tests cover password hashing and the pure restriction-evaluation engine. Integration tests require a provisioned PostgreSQL database (`DATABASE_URL`).

## Known production fixes needed (see AUDIT_REPORT.md)
1. **Session persistence:** Express 4 does not await async `passport.deserializeUser`, making cross-request session restore racy. Upgrade to Express 5 or wrap `passport.session()` before production deployment.
2. **Notification delivery:** Notifications are stored but never dispatched. Implement a background worker to send push/local notifications.
3. **Migrations:** Commit `drizzle-kit` migration files (`./migrations/`) for reproducible schema deploys; currently `drizzle-kit push` is used ad-hoc.
4. **Native enforcement:** Android (UsageStatsManager / Device Policy Manager / Accessibility) and iOS (FamilyControls / ManagedSettings / DeviceActivity) app-blocking require a React Native mobile client consuming this API; they cannot be implemented in the web backend alone.
