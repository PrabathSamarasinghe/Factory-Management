# Galatura Monitor (C7)

Read-only React Native monitor app for factory aggregates.

## Scope

- Read-only dashboard: Today, Trips, Attendance, Collections, Inventory, Finance, Alerts.
- No create/update/delete actions.
- Finance screen requires `monitor:finance`; otherwise shows a locked state.
- Cached last view per screen via `@galatura/mobile-core` AsyncStorage cache.
- Realtime channels: `monitor.today`, `trips.live`, `weighing.live` with catch-up.
- FCM registration wrapper emits `monitor.refresh`; no sensitive push payload logging.
- No offline writes. No phone numbers, bank details, employee names, or event payload internals shown.

## Setup

```powershell
pnpm install
pnpm --filter @galatura/mobile-monitor typecheck
pnpm --filter @galatura/mobile-monitor test
pnpm --filter @galatura/mobile-monitor lint
pnpm --filter @galatura/mobile-monitor start
```

## API

Uses `https://galatura-dev-gateway.onrender.com/api/v1` by default and
endpoints under `/api/v1/monitor/*`. All requests include `x-client-app: C7`.
For local development, use `http://10.0.2.2:3000/api/v1` on an Android
emulator, `http://localhost:3000/api/v1` on the iOS simulator, or your
computer's LAN address on a physical device.

Build standalone Android APKs (with the JavaScript bundle included) from the
repository root:

```powershell
.\tools\mobile\build-android.ps1
```

The monitor APK is written to
`apps/mobile-monitor/android/app/build/outputs/apk/release/app-release.apk`.
These test builds use the development signing key and are not suitable for
Play Store release.
