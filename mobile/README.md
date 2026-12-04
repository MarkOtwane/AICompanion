# MediaBot Mobile (React Native / Expo)

This is the native mobile client for MediaBot. It consumes the MediaBot backend API
(`http://localhost:5000` by default) and handles auth, usage viewing, app limits,
restriction status, pause/override, activities, gaming, AI coach, notifications,
data export, and account deletion.

> ⚠️ Native app blocking (Android UsageStatsManager / Device Policy Manager and
> iOS FamilyControls / ManagedSettings / DeviceActivity) cannot be implemented in
> this Expo-managed app alone. It requires a dev client with native modules or a
> bare React Native project. See `NATIVE_ENFORCEMENT.md` and AGENTS.md for details.

## Prerequisites

- Node.js 18+
- `npx create-expo-app` (or install deps manually)
- Xcode (iOS) or Android Studio (Android) for device/simulator builds
- A running MediaBot backend on port 5000

## Setup

```bash
# From the mobile/ directory
npm install --legacy-peer-deps

# Start the dev server
npx expo start

# Run on Android emulator
npx expo start --android

# Run on iOS simulator
npx expo start --ios
```

Configure the backend URL in `app.json` under `extra.API_BASE_URL`, or set
`EXPO_PUBLIC_API_BASE_URL` in your environment. The API client reads it from
`process.env.EXPO_PUBLIC_API_BASE_URL` (fallback: `http://localhost:5000`).

## Project structure

```
mobile/
├── app.json              # Expo config
├── babel.config.js
├── package.json
├── tsconfig.json
├── assets/               # app icons & splash (add icon.png, splash.png)
├── src/
│   ├── App.tsx           # entry point (AuthProvider + navigator)
│   ├── api/client.ts     # axios client w/ persistent session cookie (SecureStore)
│   ├── types.ts          # shared TS types + Zod request schemas
│   ├── context/AuthContext.tsx
│   ├── navigation/AppNavigator.tsx
│   ├── components/       # Button, Card, Input
│   └── screens/          # Login, Register, Dashboard, Restriction, Apps, Usage,
│                          Activities, ActivityDetail, ActivitySession, Gaming,
│                          Coach, Notifications, Settings, PasswordReset*
```

## Auth & sessions

The backend uses `express-session` with a `connect.sid` cookie. The mobile client
persists the cookie in `expo-secure-store` and re-attaches it to every request, so
the user stays signed in across app restarts.

## Limitations (cannot be verified in this environment)

- This code has **not** been `npm install`ed, compiled, or run on a device.
- TypeScript types may need adjustment once dependencies are installed.
- Push/notification delivery still requires a backend worker (see AUDIT_REPORT.md).

## Next steps

1. `cd mobile && npm install --legacy-peer-deps`
2. Start the MediaBot backend (`npm run dev` in the repo root).
3. `npx expo start --android` (or `--ios`).
4. Add native modules for app-blocking per `NATIVE_ENFORCEMENT.md`.
