---
name: call-backend-api
description: How the Share-Ride mobile app calls the backend (which api client per service, base URLs, JWT from SecureStore, response envelope, ApiError and error messages, hooks pattern). Use whenever adding or changing an API call in Ride-share_1.
---

# Calling the backend from the app

## 1. Pick the client for the service
| Data | Use | File for your functions |
|---|---|---|
| auth, profile, drivers, vehicles | `client` from `api/client.js` (axios, port 4001) | `api/auth.js`, `api/vehicleApi.js` |
| publish / search rides | `rideClient` from `api/rideClient.js` (port 4002) | `api/rideService.js` |
| bookings, reviews | `fetch` + `request()` helper in `api/bookingApi.js`, base `API_BASE_URL` from `config/bookingConfig.js` (5001 `/api/v1`) | `api/bookingApi.js`, `api/reviewApi.js` |
| notifications | `notificationClient` from `api/notificationClient.js` (port 4003) | `api/notificationApi.js` |

Add your function to the matching `api/*.js` file. Don't create a new axios instance or paste an IP: get the base URL from `config/` (the `bookingConfig.js` pattern reads the IP from Expo's `hostUri`).

## 2. Auth
- The JWT is stored under `TOKEN_KEY = 'access_token'` in **`expo-secure-store`** (never AsyncStorage).
- The axios clients add `Authorization: Bearer <token>` automatically. The fetch helper uses `authHeaders()`, which throws `ApiError(401, 'MISSING_TOKEN')` when there is no token.
- **Don't send the user's own id** (`passengerId`, `reviewerId`, `x-passenger-id` ...). The backend must take it from the token. Send only ids of *other* things (`bookingId`, `rideId`).
- Get the logged-in user in screens/hooks with `const { user } = useAuth();` → `user.id ?? user._id`, `user.role` (`'driver' | 'passenger'`).

## 3. Response shape
Backends answer:
```json
{ "success": true, "data": { ... } }
{ "success": false, "message": "...", "code": "BOOKING_NOT_FOUND", "errors": [{ "field": "...", "message": "..." }] }
```
API functions **return `data`** (not the whole response) and **throw** on failure.

## 4. Errors
- fetch-based files throw `ApiError(message, status, code)` (`api/bookingApi.js`). Switch on `error.code` / `error.status`, not on message text.
- axios-based files: turn errors into text with `getErrorMessage(error)` (`client.js`), `getRideErrorMessage` (`rideClient.js`) or `getBookingErrorMessage`.
- Handle: 401/403 → "session expired, log in again"; 409 → show the server message (conflict, already reviewed, seat taken); timeout (`ECONNABORTED` / `AbortError`) → "check your connection"; no response → "cannot reach server".
- Set a timeout on every call (10–15 s; 60 s only for image uploads).

## 5. Example
```js
// api/bookingApi.js
/**
 * Driver accepts a booking.
 * Backend: PATCH /api/v1/bookings/:bookingId/accept
 * @returns {Promise<{ booking: object }>}
 */
export function acceptBooking(bookingId) {
  return request(`/${encodeURIComponent(bookingId)}/accept`, { method: 'PATCH' });
}
```
```js
// hooks/useAcceptBooking.js - the screen calls the hook, never the api file directly
const [submitting, setSubmitting] = useState(false);
async function accept(id) {
  if (submitting) return;                 // block double taps
  setSubmitting(true);
  try {
    const { booking } = await acceptBooking(id);
    showToast({ type: 'success', title: 'Booking accepted' });
    return booking;
  } catch (e) {
    showToast({ type: 'error', title: 'Could not accept', message: e.message });
  } finally {
    setSubmitting(false);
  }
}
```

## 6. Data shape
Backends may send snake_case (`booking_id`) or camelCase. Normalise once in a `utils/xxxFormat.js` helper (see `utils/reviewFormat.js`, `utils/bookingFormat.js`) so screens only see camelCase.

## 7. Document the contract
Put the endpoint contract in a comment at the top of the api file (method, path, body, response, error codes), like `api/reviewApi.js`. Share it with the backend teammate. If the endpoint doesn't exist yet → see `build-feature-with-mock`.

## 8. Privacy
- Never `console.log` tokens, passwords, OTP codes or full user objects.
- Don't keep personal data in global state longer than needed. On logout, clear the token (the `authContext` logout already does).
