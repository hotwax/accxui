---
name: accxui-auth
description: Use when AccxUI app code (any app under apps/*) or framework code in common/ (components, composables, core) deals with login, logout, the session token, route guards or per-session state. Triggers include useAuth, isAuthenticated, logout, updateUserId, clearAuth, checkAppVersionRedirect, initialiseConfig, postLogin / preLogout / postLogout, the common Login component, onSessionCleared, a router guard redirecting to /login, a user who stays on /login after a successful login, data from the previous user showing after re-login, a 401 that logs the user out, INVALID_APP_CONTEXT, "Session expired. Refreshing...", or a tab that logs out when another tab does.
---

# Auth: `useAuth`, the login hooks and session state

`useAuth()` from `@common` is a plain framework helper (not an app composable), so stores, the
router and `.vue` files may all call it. It holds one token per tab (cookies + module refs); the app
plugs in through `initialiseConfig`. The login screen is the framework's `Login` component.

**Inside `common/` itself**, import from the source file with a relative path, never `@common` or
`../index` (the barrel can create circular imports):

```ts
import { useAuth } from "../composables/useAuth";
import { onSessionCleared } from "../core/sessionScope";
import { accxuiConfig, initialiseConfig } from "../core/configRegistry";
```

**Not in worker-reachable framework modules** (`common/core/workerRemoteApi.ts`, `common/db/types.ts`,
`common/db/model/**`, `common/db/schema/**`, `common/db/domain/**`, `common/db/storage/**`, `common/db/sync/**` except the
main-thread `syncService.ts` / `setupAppDbSync.ts`). `useAuth` pulls in `commonUtil`, `cookieHelper`,
`remoteApi`, a Pinia store and Vue, and `configRegistry` imports Vue, so either breaks the sync worker.
`onSessionCleared` has no imports but does nothing there: the worker is a separate realm, so
`logout()` never runs its resets. In those modules:

- **Token:** read `ctx.token` from the `SyncContext`. The main thread publishes each new token over
  `POLLING_TOKEN_CHANNEL` (`db/sync/channels.ts`) and the worker harness keeps the latest; never read
  it from a cookie or `useAuth`.
- **Instance / user:** `ctx.omsInstance` (and `ctx.maargUrl`). A new session value is computed on the
  main thread in `syncService.ts` and passed in the start payload.
- **Session end:** `postLogout` stops sync, which ends the worker and clears the tables; worker code
  needs no reset hook of its own.

## Wiring an app (once, in `main.ts`)

```ts
import { initialiseConfig, Login } from "@common";

initialiseConfig({
  postLogin: useUserStore().postLogin,      // after the token is stored
  preLogout: useUserStore().preLogout,      // optional; manual logout only, session still valid
  postLogout: useUserStore().postLogout,    // after the token is cleared
  get oms() { return useUserStore().oms },  set oms(val) { useUserStore().oms = val },
  get appVersion() { return useUserStore().appVersion }, set appVersion(val) { useUserStore().appVersion = val },
  get current() { return useUserStore().current },       set current(val) { useUserStore().current = val },
  router,
});
// router: { path: "/login", name: "Login", component: Login }
```

`initialiseConfig` replaces the whole config, so pass every field. `oms`, `appVersion` and `current`
are getters/setters onto the app's user store: the framework reads and writes them there.

## What apps use from `useAuth()`

| Member | Where apps use it |
|---|---|
| `isAuthenticated` | `ComputedRef<boolean>` (below): route guards, `App.vue` watches, menus |
| `logout()` | the Logout button (Settings). The sequence is below |
| `updateUserId(userId)` | in the user store, right after loading the profile |
| `clearAuth()` | in the user store's `postLogout`, and when a login must be undone (the app-access check) |
| `checkAppVersionRedirect()` | the router's global `beforeEach`: `if (useAuth().checkAppVersionRedirect()) return false`. It also re-reads the pinned version once per signed-in page load (below) |

Logging in is the framework's `Login` page (`/login` route, from `@common`); app code doesn't call
`login()` or set the token itself.

On a legacy Launchpad redirect, the Login page calls `verifyLaunchpadOms` before accepting the
token. A link can supply only `oms`, or include the paired server in `omsRedirectionUrl`. The
selected OMS's login options identify its backend. If a supplied pair disagrees or a required
backend is unavailable, the page returns to instance selection.

## When `isAuthenticated` is true

All of: a token and an expiration exist, the expiration is in the future, **and** either the app is
embedded (Shopify) or both the `oms` cookie equals the user store's `oms` and the `userId` cookie equals
`current.userId` (the fields passed to `initialiseConfig`).

So `postLogin` must load the profile into `current` **and** call `useAuth().updateUserId(current.userId)`,
and keep `oms` in step with the `oms` cookie. Miss one and the token is valid but `isAuthenticated`
stays false: the user lands back on `/login`.

## Login and logout order

**Login:** the `Login` page signs in (credentials or SSO), stores the token, then `await postLogin()`. It runs for every
login, never for a page reload. A `postLogin` that throws
fails the login.

**Logout** (`logout()`):
1. manual logout only: loader, `await preLogout()` (errors logged), server logout (SAML gives a redirect URL)
2. the token and userId are cleared (except embedded / invalid-context logouts, which toast "Session expired. Refreshing...")
3. `await postLogout()` (errors logged)
4. every `onSessionCleared` reset runs (below)
5. keeps the `oms` cookie and `appVersion`, removes `requestedPagePath`, then redirects to `/login` (or the SAML / Shopify URL)

So: anything that needs the session (removing a push token, saving a draft to the server) goes in
`preLogout`; resetting stores and local state goes in `postLogout`.

**Automatic logouts:**
- any API response `401` → `logout({ isUserUnauthorised: true })`;
- an API call while `isAuthenticated` is false rejects with `Error("INVALID_APP_CONTEXT")` and is never
  sent. Don't toast that error. Then, depending on the cookies (`common/core/remoteApi.ts`):
  - the session is gone (a logout elsewhere, or the cookie expired) → `logout({ isUserUnauthorised: true,
    invalidAppContext: true })` and `clearAuth()`, as before;
  - the cookies hold a live session that isn't this tab's (a login to another instance or as another user,
    in another tab or app) → no logout and no `clearAuth()`: either would delete the other tab's cookies and
    wipe the new instance's app db. It emits `SESSION_CHANGED` instead, and `useSessionChangeAlert` asks the
    user to reload.

## Guards and reacting to auth

```ts
// router
const authGuard = () => { if (!useAuth().isAuthenticated.value) return { path: "/login" } };
// { path: "/orders", component: Orders, beforeEnter: authGuard }
router.beforeEach(() => { if (useAuth().checkAppVersionRedirect()) return false });

// App.vue: work that must run on a reload too (postLogin doesn't run on a reload). The app db sync
// waits for the app permission as well: isAuthenticated turns true as soon as
// fetchUserProfile() calls updateUserId, BEFORE fetchPermissions() can reject the login; a worker
// started then keeps syncing for a user the app turned away (clearAuth() doesn't stop it).
const canSync = computed(() => useAuth().isAuthenticated.value && userStore.permissionsStatus === "success");
watch(canSync, (ready) => { if (ready) void startAppDbSync() }, { immediate: true });
```

`permissionsStatus` is set to `"success"` only after `fetchPermissions()` stores permissions (they are
stored only once `VITE_APP_PERMISSION_ID` passes), and to `"pending"` at the top of `postLogin`, so a
persisted `"success"` from a stale session can't open the gate early. The store is persisted, so a
reload keeps it. Company and Order Manager use `fetchStatus.permissions` for the same flag.

## App version pin

`fetchAppVersion()` asks the OMS which version this app is pinned to, stores it in `appVersion` and
redirects onto `/vX.Y.Z/<same path>` (query and hash kept). It runs on the Login page, and once per
signed-in page load from `checkAppVersionRedirect()`: a module-level flag, reset by every reload, keeps
it to one call, and a Login-page fetch counts. So an admin's change applies on the user's next
refresh, without logging in again; plain SPA navigation never re-fetches. The check doesn't block
rendering: when the pin changed, the old version shows until the answer lands.

A failed call (thrown, or an error body) keeps the stored version; only a never-resolved one
(`undefined`) falls back to `""` (root). An empty list or a missing `currentVersion` is a real "no
version": root. Each hosted build needs this framework code for the refresh to work from it; an older
`/vX.Y.Z/` build only re-resolves on the Login page.

## A login elsewhere (another instance)

The session cookies are shared by every tab and HotWax app on the domain, so a login to another OMS
instance anywhere replaces this tab's session without running its `postLogin`. `useSessionChangeAlert()`
from `@common`, called once in `App.vue`, watches the session cookies against what this tab signed in
with: `oms` against `accxuiConfig.oms`, `userId` against `current.userId` (both set by this tab's own
login), and `maarg` against its value when the tab was first seen signed in (never compared on the Login
page). It reports only a change from a session the tab was seen holding: a page that loads with another
session's cookies isn't authenticated and goes to Login. On a change it emits `sessionChanged` (the app
db sync stops on it) and shows a reload alert that can't be dismissed. Its Reload clears the app's `localStorage` (saved stores, which
only logout resets) and reloads, so the app signs in again from the cookies and runs `postLogin`. It keeps
watching while the alert is open: if the session that replaced this one logs out (or its token expires),
the alert closes, since it would name a session that no longer exists; the tab's next api call then finds
no session and the request guard logs it out. Embedded apps keep a per-tab session
and are skipped; a cleared `userId` is a logout, handled by the 401 / `INVALID_APP_CONTEXT` path. Its
strings ("Signed in to another instance", "This browser is now signed in to {instance} from another tab or
app. Reload to continue.", "Session changed", "This browser is now signed in to a different session from
another tab or app. Reload to continue.", "Reload") go in each app's English file, and Order Manager's
`en-US.json` and `es-ES.json`.

## Session-scoped state

- **App state:** reset it in `postLogout` (`store.$reset()`, stop sync, clear caches).
- **Module-level state in `common`** (a shared composable caching tenant data): register its reset at
  module scope; `logout()` runs it after `postLogout`:

```ts
// common/composables/useSomething.ts
import { onSessionCleared } from "../core/sessionScope";
const cache = new Map<string, any>();
onSessionCleared(() => cache.clear());
```

  Every new composable in `common/` that keeps module-level data (a cache, a `ref` outside the
  function) must do this, or the next user on the same tab sees the previous user's data
  (`common/composables/useProducts.ts` is the reference).

  App code may use `onSessionCleared` the same way (imported from `@common`) for its own module-level state (Company's
  `useSecurity.ts` does).

## Common mistakes

| Mistake | Result | Fix |
|---|---|---|
| `postLogin` doesn't call `updateUserId` (or `current` lacks `userId`) | valid token, `isAuthenticated` false, back to `/login` | set `current`, then `updateUserId(current.userId)` |
| Work that needs the session in `postLogout` | the call fails: the token is already cleared | `preLogout` |
| Starting per-session work only in `postLogin` | nothing runs after a page reload | also a `watch(isAuthenticated, …, { immediate: true })` in `App.vue` |
| Starting the app db sync on `isAuthenticated` alone | a login rejected by `fetchPermissions()` leaves the sync worker running | gate it on the permissions status being `"success"` as well (above) |
| Module-level cache in a shared composable with no reset | the next user sees the previous tenant's data | `onSessionCleared` |
| Toasting `INVALID_APP_CONTEXT` | a second error over the logout or the reload alert | ignore it |
| Calling `logout()` again on a 401 handler | double teardown | the interceptor already does it |
| Omitting fields in `initialiseConfig` | `oms` / `current` undefined, auth never true | pass every field |
| An app composable also named `useAuth` (Company's `composables/useSecurity.ts` has one for `hasPermission` / `userProfile`) | the wrong one imported | `isAuthenticated`, `login`, `logout` come from `@common` |

## Verified backend mode

`isMoquiOmsRef` is exported by `common/composables/useAuth` and the common barrel. It reflects the
successful login-options probe, rather than only the build-time `VITE_OMS_TYPE` default. The
non-sensitive detection result is persisted in sessionStorage under `accxui.omsBackend`, scoped to
the exact OMS cookie value, so a reload in the same tab keeps the backend mode. Changing OMS,
clearing authentication, or starting a new probe discards the old detection. Only a successful probe
persists a replacement. Missing, malformed or unavailable storage falls back to the build default;
login still works when storage is unavailable. Older sessions without a saved detection obtain one
on their next login. Apps read the ref for backend-specific UI; they do not manage this storage.
