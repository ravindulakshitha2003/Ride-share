---
name: build-feature-with-mock
description: The Share-Ride pattern for building a whole mobile feature before its backend exists, with a config file, an api file with mock switch, mock data, normalise helper, hooks, components and screens (modelled on the Ratings & Reviews feature). Use when starting a new feature in Ride-share_1, especially when the backend endpoints are not ready yet.
---

# Building a feature (with a mock until the backend is ready)

The Ratings & Reviews feature is the reference — copy its shape:

```
config/reviewConfig.js        settings + USE_MOCK_REVIEWS flag + limits + labels + status enum
api/reviewApi.js              contract comment + real calls + mock switch
api/reviewMock.js             in-memory fake data with the SAME shape as the real API
utils/reviewFormat.js         normalizeReview(): snake_case/camelCase -> one app shape
hooks/useReviewForm.jsx       logic for one screen (load, validate, submit)
hooks/useUserReviews.jsx      list logic (paging, refresh, reload on focus)
hooks/useReviewDetails.jsx
components/review/*.jsx       StarPicker, ReviewCard, RatingSummaryCard, ReviewStatusBadge ...
app/(review)/_layout.jsx      Stack + AuthGate
app/(review)/reviews.jsx      screens: UI only
app/(review)/write-review.jsx
app/(review)/review-details.jsx
```

## Steps

1. **Agree on the contract first.** Write it at the top of `api/<feature>Api.js`: every endpoint, body, response and error code. Send it to the backend teammate (for reviews it's also in the project doc `reviews-api-contract.md`).
   The server takes "who is calling" from the JWT, so the contract never has the caller's id in the body.

2. **Config** — `config/<feature>Config.js`:
   ```js
   export const USE_MOCK_<FEATURE> = true;   // flip to false when the backend is live
   export const <FEATURE>_PAGE_SIZE = 10;
   export const <FEATURE>_STATUS = Object.freeze({ ACTIVE: 'ACTIVE', ... });  // match backend values
   ```
   Put every limit here (max lengths, page size) and tell the backend to enforce the **same** limits.

3. **Mock** — `api/<feature>Mock.js`: return exactly the shape of the real `data`, add a small delay (`await new Promise(r => setTimeout(r, 400))`), and throw errors with `status` + `code` like the server would (404, 409). Use made-up names. **Never put real user data in a mock.**

4. **API file** — each function checks the flag:
   ```js
   export async function getThing(id) {
     if (USE_MOCK_THING) return runMock(mock.getThing(id));   // runMock turns mock errors into ApiError (see reviewApi.js)
     return request(`/things/${encodeURIComponent(id)}`);
   }
   ```
   Screens and hooks never know whether the mock is on.

5. **Normalise** — `utils/<feature>Format.js` turns whatever the API returns into one camelCase shape with safe defaults (`?? null`, `|| 'Unknown'`).

6. **Hooks** — one per screen. They own `loading`, `error`, `submitting`, validation and saving; use a `mounted` ref so state isn't set after unmount and a `submittingRef` to block double taps.

7. **Components** — small, reusable, in `components/<feature>/`. Shared styles/helpers in `components/<feature>/<feature>Ui.jsx`.

8. **Screens + layout** — see `add-screen`.

9. **Switch to the real backend**: set the flag to `false`, test every endpoint against the server (and in Postman), compare the real response with the mock, and fix `normalize` if fields differ. Delete nothing — keep the mock for demos and offline work.

## Before calling it done
- [ ] Works with the mock on and off
- [ ] Loading, empty, error and retry states on every screen
- [ ] Limits in config match the backend
- [ ] No caller ids sent in bodies; no personal data in logs
- [ ] Every new file has a comment header
- [ ] Commit on your feature branch, small commits per layer (config+api+mock → hooks → components → screens)
