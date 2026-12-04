# Native enforcement (Android / iOS)

MediaBot's web backend cannot forcibly block or kill third-party apps. Native
OS integration is required on each platform. This document describes what must be
built and why it cannot be implemented/tested in this Linux environment.

## Android (Part C)

### Required capabilities
1. **Usage access** — `UsageStatsManager` to read foreground app usage (requires the
   "Usage access" system permission granted by the user in Settings).
2. **App blocking** — one of:
   - **Device Policy Manager (device owner / profile owner)** — can set
     `setPackagesSuspended`, app restrictions, and lock-task mode. Requires the app
     to be provisioned as a device/profile owner (typically via MDM or NFC bump),
     not installable from the Play Store.
   - **Accessibility Services** — can detect when a restricted app comes to the
     foreground and return the user to the home screen / show a blocker overlay.
     Requires the Accessibility permission and transparent disclosure to the user.
   - **Foreground service** — to poll usage stats in the background on newer
     Android versions.

### What cannot be done from a standard Play Store app
A normal user-installed app cannot forcibly kill or block arbitrary third-party
apps without the privileges above. MediaBot must disclose this limitation in its
restriction-status response (`reason` field) and UI.

### Recommended native module (Kotlin)
A React Native native module exposing:
- `requestUsageAccess()` — open usage-access settings
- `isUsageAccessGranted()` — boolean
- `getForegroundApp()` — package name of current foreground app
- `startBlocking(packageName)` — launch blocker overlay / return-to-home
- `stopBlocking(packageName)`
- `isDeviceOwner()` — check DPC status
- `startForegroundService()` / `stopForegroundService()`

Since this environment has no Android SDK or device, no Kotlin code can be compiled
or tested here. Stubs would live under `mobile/android/` after ejecting from Expo
or using a dev client with `create-react-native-library`.

### Permissions to add to `AndroidManifest.xml`
- `android.permission.INTERNET`
- `android.permission.FOREGROUND_SERVICE`
- `android.permission.POST_NOTIFICATIONS`
- `android.permission.RECEIVE_BOOT_COMPLETED`
- `android.permission.PACKAGE_USAGE_STATS` (declared; granted by user in Settings)

## iOS (Part D)

### Required capabilities
1. **FamilyControls** — to select which apps to restrict.
2. **ManagedSettings** — to apply the restriction (block apps, enforce limits).
3. **DeviceActivity** — to monitor usage and receive center/token callbacks.

### Entitlements & prerequisites
- `com.apple.developer.manageddevice` or supervised device / MDM enrollment.
- The user must authorize Screen Time access via the Family Controls picker.
- A regular App Store app **cannot** force-quit or block third-party apps.

### What the restriction-status API returns
When native enforcement is unavailable, `GET /api/restriction/status` should return
a `reason` field explaining the limitation (e.g. `"native_enforcement_unavailable"`)
and the UI should direct the user to the platform's built-in Screen Time / Digital
Wellbeing settings.

### Cannot be built/tested here
No macOS, Xcode, or iOS device is available in this environment, so no Swift/
Objective-C code or entitlement configuration can be produced or validated.

## Cross-platform note

Until native modules are implemented, MediaBot's mobile app can:
- View usage, limits, and restriction status from the backend.
- Allow the user to self-enforce (pause, override, app limits).
- Notify the user when limits are approached/reached (via push notifications,
  once a backend notification worker is implemented).

But it cannot forcibly block apps on either platform without the native integrations
above.
