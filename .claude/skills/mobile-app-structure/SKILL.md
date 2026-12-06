---
name: mobile-app-structure
description: Map of the Share-Ride Expo / React Native mobile app (real folder layout, route groups, providers, which backend each api file talks to, naming rules). Use first whenever working in the Ride-share_1 repo. It corrects the generic Expo template in CLAUDE.md, which says src/app and TypeScript; this project uses app/ at the root and JavaScript/JSX.
---

# Share-Ride mobile app — structure

**Stack:** Expo SDK 58, React Native 0.88, React 19, **Expo Router** (file-based routing), **JavaScript + JSX (no TypeScript)**, axios + fetch, `expo-secure-store` for the token.
Check `package.json` for exact versions before using any Expo API (versions change often).

> CLAUDE.md is the generic Expo template. Where it disagrees with this file, **this file wins**:
> routes are in **`app/`** (not `src/app/`), files are **`.jsx` / `.js`** (not `.tsx`), and there is no `tsc` step.

## Folders (all at the repo root)

```
app/                 SCREENS ONLY - every file is a route (Expo Router)
  _layout.jsx        root Stack + all providers
  index.jsx          landing screen
  (auth)/            login, register, signup-email, verify-email, forgot/reset password, complete-google-profile
  (dashbord)/        bottom-tab area: MyRequestsScreen, resultsScreen (Explore), profile, notifications ...
  (booking)/         driver incoming requests, request details, passenger booking details
  (Driver)/          driver vehicles, add vehicle, publish ride
  (review)/          reviews list, write-review, review-details
api/                 one file per backend area: HTTP calls only
components/          reusable UI; feature folders: booking/ review/ notifications/ map/ common/
context/             React context providers (auth, toast, notifications, route, vehicle)
hooks/               screen logic (useReviewForm, useCancelBooking, useRideSearch ...)
config/              feature settings & base URLs (bookingConfig.js, reviewConfig.js)
theme/               colors.js (single source of colours), mapColors.js, shared style files
utils/               pure helpers (formatters, validation, googleSignIn, maskEmail)
services/            older helpers - prefer api/ + hooks/ for new code
assets/              images, icons, fonts
android/             generated native project - do NOT edit by hand; configure in app.json
```

A folder name in brackets, like `(review)`, is a **route group**: it groups screens and gives them a shared `_layout.jsx`, but **does not appear in the URL**. `app/(review)/write-review.jsx` → `/write-review`.
Existing spellings (`(dashbord)`, `Addvehical.jsx`, `TheamView.jsx`) are referenced in routes — **don't rename them** without updating every `router.push`. Spell new names correctly.

## Providers (app/_layout.jsx)
`AuthProvider → NotificationProvider → RouteProvider → VehicleProvider → ToastProvider → <Stack>` + `<Toast />`.
So every screen can use `useAuth()`, `useToast()`, `useNotifications()` etc. Don't add a second `AuthProvider` inside a layout (the `(dashbord)` layout currently does — avoid copying that).

## Backend services the app calls

| api file | Service | Port | Auth |
|---|---|---|---|
| `api/client.js` (axios) → `api/auth.js`, `api/emailAuth.js`, `api/vehicleApi.js` | Identity | 4001 (8080 via Nginx) | Bearer token interceptor |
| `api/rideClient.js` → `api/rideService.js`, `api/rides.js` | Ride / route matching | 4002 | Bearer token interceptor |
| `api/bookingApi.js` (fetch) → `config/bookingConfig.js` `API_BASE_URL` | Booking | 5001 `/api/v1` | `authHeaders()` |
| `api/reviewApi.js` | Booking service `/api/v1/reviews` (planned) | 5001 | uses mock while `USE_MOCK_REVIEWS = true` |
| `api/notificationClient.js` → `api/notificationApi.js` | Notification | 4003 | Bearer token interceptor |

The backend IP is currently hard-coded as the developer's LAN IP in several files (`client.js`, `rideClient.js`, `bookingClient.js`, `notificationClient.js`, `api/map/baseUrl.js`). `config/bookingConfig.js` does it better: it reads the IP from Expo's `hostUri`. **For new code, take base URLs from `config/`** — never paste an IP into a new file.

## Naming
- Screens: kebab-case for new route files (`write-review.jsx`, `review-details.jsx`) — that becomes the URL.
- Components: PascalCase `.jsx` in a feature folder (`components/review/StarPicker.jsx`).
- Hooks: `useXxx.jsx` in `hooks/`. Contexts: `xxxContext.jsx` / `XxxContext.jsx` in `context/`.
- Every file starts with a comment header: path, what it does, how to use it (see `hooks/useReviewForm.jsx`).

## Commands
```bash
npm install                  # after pulling
npx expo install <package>   # add packages (picks SDK-compatible versions) - not npm install <pkg>
npx expo start               # dev server
npx expo run:android         # dev build (needed for Google sign-in, maps, native modules)
npx expo lint
```

## Related skills
`add-screen`, `call-backend-api`, `build-feature-with-mock`.
