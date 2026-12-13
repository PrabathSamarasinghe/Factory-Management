# Galatura Desktop Core

Shared foundation for the Galatura PySide6 desktop apps (C1 admin console, C4
dispatch, C5 accounts and C6 inventory). It is intentionally UI-light:
configuration, HTTP client, authentication/session handling, token storage,
theme, and reusable widgets live here.

## Install

On each Windows PC, place the project folder there and double-click
`tools\desktop\install.bat`. Choose the app needed on that PC. Setup installs
the shared desktop package and only the selected app into a local, isolated
Python environment, then creates that app's shortcut on the PC's Desktop. Each
PC connects to the shared deployed gateway. After setup, double-click the
shortcut; no terminal commands are required to launch the app.

Python 3.11 or newer is required. To run setup from PowerShell instead:

```powershell
.\tools\desktop\setup.ps1
```

To launch the selected app from PowerShell instead of its Desktop shortcut:

```powershell
.\tools\desktop\run.ps1 -App admin
```

Python 3.11 or newer is required. To use a local gateway, pass its URL:

```powershell
.\tools\desktop\run.ps1 -App admin -GatewayUrl http://localhost:3000
```

## Configuration

All settings come from environment variables:

| Variable                    | Default                           | Purpose                                      |
| --------------------------- | --------------------------------- | -------------------------------------------- |
| `GALATURA_GATEWAY_URL`      | `https://galatura-dev-gateway.onrender.com` | Gateway base URL                   |
| Fleet API base              | `<gateway>/api/v1/fleet`          | Derived from `GALATURA_GATEWAY_URL`          |
| Accounts API base           | `<gateway>/api/v1/accounts`       | Derived from `GALATURA_GATEWAY_URL`          |
| Inventory API base          | `<gateway>/api/v1/inventory`      | Derived from `GALATURA_GATEWAY_URL`          |
| Monitor API base            | `<gateway>/api/v1/monitor`        | Derived from `GALATURA_GATEWAY_URL`          |
| `GALATURA_CLIENT_APP`       | `C1`                              | Client app code sent as `x-client-app`       |
| `GALATURA_REQUEST_TIMEOUT`  | `20`                              | HTTP timeout in seconds                      |
| `GALATURA_VERIFY_TLS`       | `true`                            | Verify TLS certificates                      |
| `GALATURA_KEYRING_SERVICE`  | `galatura-factory-management`     | Keyring service name                         |
| `GALATURA_KEYRING_ACCOUNT`  | `admin-console`                   | Keyring account name                         |
| `GALATURA_DISABLE_KEYRING`  | unset                             | Set to `1` to keep tokens in memory only     |

## What is included

- `config.py` - environment-driven `DesktopConfig` with gateway API bases.
- `api_client.py` - `requests` session with bearer auth, `x-client-app`,
  development identity headers, proactive token refresh, one retry after a
  `401`, and typed errors (`ApiError`, `AuthenticationError`, `NetworkError`).
- `token_store.py` - keyring-backed token persistence with an in-memory
  fallback when no backend is available.
- `identity_api.py` / `people_api.py` / `fleet_api.py` / `accounts_api.py` /
  `inventory_api.py` - thin clients for the identity, people, fleet, accounts
  and inventory service endpoints.
- `monitoring_api.py` - read-only client for the reporting projections
  (`/today`, `/trips`, `/attendance`, `/collections?date=`, `/finance`,
  `/inventory`, `/rebuild`); decimal fields are normalized to strings.
- `ApiClient.request` accepts per-request `headers` (for example
  `Idempotency-Key`) and `raw_response` for binary exports.
- C6 uses `session.inventory` and defaults `x-client-app` to `C6`; inventory
  quantities and costs are sent as decimal strings.
- `session.monitoring` exposes the monitor read models to C1/C7; it requires
  `monitor:read` (and `monitor:finance` for the finance projection).
- `session.py` - `SessionManager` (Qt signals `logged_in` / `logged_out`,
  login/2FA/logout, profile + permission decoding).
- `theme.py`, `widgets.py` - dark theme, page headers, cards, data tables,
  status banners, and the UI-thread-safe `run_async` helper.

## Using it in another desktop app

```python
from galatura_desktop_core import SessionManager, apply_theme
from galatura_desktop_core.widgets import run_async

session = SessionManager()
run_async(session.restore, on_success, on_error)
```

`run_async` executes work on the global `QThreadPool` and delivers the
result/error back on the Qt event loop. Never touch widgets from the worker
callback itself.

## Development

```powershell
python -m compileall src
```
