// api/reviewApi.js
// =============================================================================
// Ratings & Reviews API calls.
//
// Uses the same booking-service URL (config/bookingConfig.js) and the same
// response envelope as api/bookingApi.js:
//     { success: true, data: {...} }                  on success
//     { success: false, message: '...', code: '...' }  on error
//
// While USE_MOCK_REVIEWS is true (config/reviewConfig.js) every function
// returns fake data from api/reviewMock.js instead of calling the server.
//
// ---------------------------------------------------------------------------
// PROPOSED BACKEND CONTRACT (share this with the backend teammate)
// Base: http://<ip>:5001/api/v1/reviews     Header: Authorization: Bearer <JWT>
// The server takes the reviewer from the JWT and the reviewee from the booking.
// The app NEVER sends reviewer_id / reviewee_id, so nobody can fake them.
//
// 1) GET  /reviews/booking/:bookingId/context
//    -> data: { bookingId, bookingStatus, canReview, reason,
//               reviewee: { id, name, role }, ride: { from, to, date },
//               myReview: Review | null }
//    canReview is true only if the booking is COMPLETED, the user was the
//    passenger or driver of it, and they have no locked (non-ACTIVE) review.
//
// 2) POST /reviews            body: { bookingId, rating (1-5), comment? }
//    -> 201 data: { review: Review }      409 if already reviewed
//
// 3) PATCH /reviews/:reviewId  body: { rating, comment? }
//    -> data: { review: Review }          only the writer, only if ACTIVE
//
// 4) GET  /reviews/user/:userId?type=received|written&page=1&limit=10
//    -> data: { summary: { average, count, breakdown: {1..5} } | null,
//               reviews: Review[], page, hasMore }
//    "received" returns only ACTIVE reviews. "written" is allowed only for
//    the logged-in user's own id.
//
// 5) GET  /reviews/:reviewId
//    -> data: { review: Review }
//
// Review = { reviewId, bookingId, reviewerId, revieweeId, rating, comment,
//            status: 'ACTIVE'|'HIDDEN'|'FLAGGED'|'REMOVED',
//            createdAt, updatedAt,
//            reviewer: { id, name, role }, reviewee: { id, name, role },
//            ride: { from, to, date } }
// (snake_case column names are also accepted by utils/reviewFormat.js)
// =============================================================================

import * as SecureStore from 'expo-secure-store';

import { TOKEN_KEY } from './client';
import { ApiError } from './bookingApi';
import { API_BASE_URL } from '../config/bookingConfig';
import { USE_MOCK_REVIEWS } from '../config/reviewConfig';
import * as mock from './reviewMock';

const REVIEWS_URL = 'http://192.168.8.159:4001/api/reviews';
const TIMEOUT_MS = 10000;

// ---------------------------------------------------------------------------
// Tell the mock who is logged in. The real backend reads the user from the
// JWT, so this does nothing when the mock is off.
// ---------------------------------------------------------------------------
export function setReviewUser(userId) {
  if (USE_MOCK_REVIEWS) mock.setMockUser(userId);
}

// ---------------------------------------------------------------------------
// Mock errors are plain Errors with status/code; turn them into ApiError so
// the hooks handle both the same way.
// ---------------------------------------------------------------------------
async function runMock(promise) {
  try {
    return await promise;
  } catch (error) {
    throw new ApiError(error.message, error.status ?? 0, error.code);
  }
}

// ---------------------------------------------------------------------------
// Generic request helper (same behaviour as api/bookingApi.js)
// ---------------------------------------------------------------------------
async function request(path, { method = 'GET', body, query } = {}) {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (!token) {
    throw new ApiError('Your session has expired. Please log in again.', 401, 'MISSING_TOKEN');
  }

  // Build "?type=received&page=1" from an object (skips empty values).
  const qs = query
    ? Object.entries(query)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
        .join('&')
    : '';

  // Abort the request if the server does not answer in time.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response;
  try {
    response = await fetch(`${REVIEWS_URL}${path}${qs ? `?${qs}` : ''}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${token}`,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (error) {
    throw new ApiError(
      error.name === 'AbortError'
        ? 'The server took too long to respond.'
        : 'Cannot reach the review server. Check your connection.',
      0,
      'NETWORK_ERROR',
    );
  } finally {
    clearTimeout(timer);
  }

  // Read the JSON body (may be empty or not JSON on some server errors).
  let json = null;
  try {
    json = await response.json();
  } catch {
    // handled below
  }

  if (response.status === 401) {
    throw new ApiError('Your session has expired. Please log in again.', 401, json?.code);
  }

  if (!response.ok || !json?.success) {
    throw new ApiError(json?.message || `Request failed (${response.status})`, response.status, json?.code);
  }

  return json.data;
}

// ---------------------------------------------------------------------------
// 1) Can I review this booking? Who am I reviewing? Did I already review it?
// ---------------------------------------------------------------------------
export function getReviewContext(bookingId) {
  if (USE_MOCK_REVIEWS) return runMock(mock.getReviewContext(bookingId));
  return request(`/booking/${encodeURIComponent(bookingId)}/context`);
}

// ---------------------------------------------------------------------------
// 2) Create a review for a completed booking.
// ---------------------------------------------------------------------------
export function createReview({ bookingId, revieweeId, rating, comment }) {
  const body = {
    bookingId,
    revieweeId,
    rating,
    ...(comment ? { comment } : {}), // leave the field out when empty
  };

  if (USE_MOCK_REVIEWS) return runMock(mock.createReview(body));

  return request('', { method: 'POST', body });
}

// ---------------------------------------------------------------------------
// 3) Edit my own review (rating and/or comment).
// ---------------------------------------------------------------------------
export function updateReview(reviewId, { rating, comment }) {
  const body = { rating, comment: comment || null };
  if (USE_MOCK_REVIEWS) return runMock(mock.updateReview(reviewId, body));
  return request(`/${encodeURIComponent(reviewId)}`, { method: 'PATCH', body });
}

// ---------------------------------------------------------------------------
// 4) Reviews a user received (with summary) or wrote. Paginated.
// ---------------------------------------------------------------------------
export function getUserReviews(userId, { type = 'received', page = 1, limit = 10 } = {}) {
  if (USE_MOCK_REVIEWS) return runMock(mock.getUserReviews(userId, { type, page, limit }));
  return request(`/user/${encodeURIComponent(userId)}`, { query: { type, page, limit } });
}

// ---------------------------------------------------------------------------
// 5) One review (for the details page).
// ---------------------------------------------------------------------------
export function getReviewById(reviewId) {
  if (USE_MOCK_REVIEWS) return runMock(mock.getReviewById(reviewId));
  return request(`/${encodeURIComponent(reviewId)}`);
}
