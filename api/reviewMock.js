// api/reviewMock.js
// =============================================================================
// FAKE review backend (in memory) so the review pages can be built and tested
// before the real endpoints exist. Used only when USE_MOCK_REVIEWS = true in
// config/reviewConfig.js.
//
// It returns the SAME shapes the real API should return (see the contract at
// the top of api/reviewApi.js), so switching to the real backend needs no
// screen changes. Data resets when the app reloads.
//
// Test tips:
//   - bookingId starting with "pending"  -> "ride not completed" screen
//   - bookingId starting with "error"    -> network error screen
//   - any other bookingId                -> you can write a review
// =============================================================================

const DELAY_MS = 700; // pretend network time so loading skeletons are visible

const wait = (ms = DELAY_MS) => new Promise((resolve) => setTimeout(resolve, ms));
const daysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString();

// The logged-in user's id (set by reviewApi.setReviewUser). The real backend
// reads this from the JWT instead.
let me = 'me';
let store = null; // all fake reviews
let seededFor = null; // which user the fake data was built for

// Throw an error that looks like the real ApiError (message + status + code).
function fail(message, status, code) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  throw err;
}

// Build sample data once per user.
function seed() {
  if (store && seededFor === me) return;
  seededFor = me;

  const people = [
    { id: 'u-kasun', name: 'Kasun Perera', role: 'DRIVER' },
    { id: 'u-nimali', name: 'Nimali Silva', role: 'PASSENGER' },
    { id: 'u-tharindu', name: 'Tharindu Fernando', role: 'PASSENGER' },
    { id: 'u-dilani', name: 'Dilani Jayasinghe', role: 'DRIVER' },
    { id: 'u-sahan', name: 'Sahan Wickrama', role: 'PASSENGER' },
    { id: 'u-ishara', name: 'Ishara Bandara', role: 'PASSENGER' },
  ];
  const myself = { id: me, name: 'You', role: 'PASSENGER' };

  // Reviews other people wrote ABOUT me.
  const received = [
    [people[0], 5, 'Very polite and was ready at the pickup point on time. Happy to ride again.', 2, 'Moratuwa', 'Colombo Fort'],
    [people[3], 4, 'Good passenger. Small delay at pickup but informed me early.', 6, 'Nugegoda', 'Kelaniya'],
    [people[0], 5, '', 12, 'Moratuwa', 'Colombo Fort'],
    [people[3], 3, 'Changed the drop-off at the last minute which added a detour.', 20, 'Gampaha', 'Negombo'],
    [people[0], 5, 'Great company on a long trip.', 35, 'Colombo', 'Kandy'],
    [people[3], 4, 'On time.', 48, 'Kelaniya', 'Nugegoda'],
  ].map(([reviewer, rating, comment, age, from, to], i) => ({
    reviewId: `rv-r${i + 1}`,
    bookingId: `bk-r${i + 1}`,
    reviewerId: reviewer.id,
    revieweeId: me,
    rating,
    comment,
    status: 'ACTIVE',
    createdAt: daysAgo(age),
    updatedAt: daysAgo(age),
    reviewer: { ...reviewer, role: 'DRIVER' },
    reviewee: myself,
    ride: { from, to, date: daysAgo(age) },
  }));

  // Reviews I wrote about others (one was hidden by an admin).
  const written = [
    [people[0], 5, 'Safe driving and a clean vehicle.', 3, 'ACTIVE', 'Moratuwa', 'Colombo Fort'],
    [people[3], 2, 'Driver was late by 25 minutes without telling me.', 15, 'HIDDEN', 'Nugegoda', 'Kelaniya'],
  ].map(([reviewee, rating, comment, age, status, from, to], i) => ({
    reviewId: `rv-w${i + 1}`,
    bookingId: `bk-w${i + 1}`,
    reviewerId: me,
    revieweeId: reviewee.id,
    rating,
    comment,
    status,
    createdAt: daysAgo(age),
    updatedAt: daysAgo(age),
    reviewer: myself,
    reviewee,
    ride: { from, to, date: daysAgo(age) },
  }));

  store = [...received, ...written];
}

// Average + count + star breakdown for a list of reviews.
function summarize(list) {
  const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  list.forEach((r) => {
    breakdown[r.rating] += 1;
  });
  const count = list.length;
  const total = list.reduce((sum, r) => sum + r.rating, 0);
  return { average: count ? Math.round((total / count) * 10) / 10 : 0, count, breakdown };
}

/* -------------------------------------------------------------------------- */
/* Same function names / arguments as the real API in api/reviewApi.js         */
/* -------------------------------------------------------------------------- */

export function setMockUser(userId) {
  if (userId) me = String(userId);
}

export async function getReviewContext(bookingId) {
  await wait();
  seed();
  const id = String(bookingId ?? '');
  if (id.startsWith('error')) fail('Cannot reach the review server. Check your connection.', 0, 'NETWORK_ERROR');

  const myReview = store.find((r) => r.bookingId === id && r.reviewerId === me) ?? null;
  const notDone = id.startsWith('pending');

  return {
    bookingId: id,
    bookingStatus: notDone ? 'CONFIRMED' : 'COMPLETED',
    canReview: !notDone && (!myReview || myReview.status === 'ACTIVE'),
    reason: notDone
      ? 'You can rate this trip after the driver marks it as completed.'
      : myReview && myReview.status !== 'ACTIVE'
        ? 'This review was hidden by the Share-Ride team and can no longer be edited.'
        : null,
    reviewee: { id: 'u-kasun', name: 'Kasun Perera', role: 'DRIVER' },
    ride: { from: 'Moratuwa', to: 'Colombo Fort', date: daysAgo(0) },
    myReview,
  };
}

export async function createReview({ bookingId, rating, comment }) {
  await wait();
  seed();
  if (store.some((r) => r.bookingId === bookingId && r.reviewerId === me)) {
    fail('You have already reviewed this trip.', 409, 'REVIEW_EXISTS');
  }
  const now = new Date().toISOString();
  const review = {
    reviewId: `rv-${Date.now()}`,
    bookingId,
    reviewerId: me,
    revieweeId: 'u-kasun',
    rating,
    comment: comment ?? '',
    status: 'ACTIVE',
    createdAt: now,
    updatedAt: now,
    reviewer: { id: me, name: 'You', role: 'PASSENGER' },
    reviewee: { id: 'u-kasun', name: 'Kasun Perera', role: 'DRIVER' },
    ride: { from: 'Moratuwa', to: 'Colombo Fort', date: now },
  };
  store.unshift(review);
  return { review };
}

export async function updateReview(reviewId, { rating, comment }) {
  await wait();
  seed();
  const review = store.find((r) => r.reviewId === reviewId);
  if (!review) fail('Review not found.', 404, 'REVIEW_NOT_FOUND');
  if (review.reviewerId !== me) fail('You can only edit your own review.', 403, 'NOT_OWNER');
  if (review.status !== 'ACTIVE') fail('This review can no longer be edited.', 409, 'REVIEW_LOCKED');
  review.rating = rating;
  review.comment = comment ?? '';
  review.updatedAt = new Date().toISOString();
  return { review };
}

export async function getUserReviews(userId, { type = 'received', page = 1, limit = 10 } = {}) {
  await wait();
  seed();
  const target = userId ? String(userId) : me;

  const all =
    type === 'written'
      ? store.filter((r) => r.reviewerId === target)
      : // Received: other people only see ACTIVE reviews.
        store.filter((r) => r.revieweeId === target && r.status === 'ACTIVE');

  all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const start = (page - 1) * limit;

  return {
    summary: type === 'written' ? null : summarize(all),
    reviews: all.slice(start, start + limit),
    page,
    hasMore: start + limit < all.length,
  };
}

export async function getReviewById(reviewId) {
  await wait();
  seed();
  const review = store.find((r) => r.reviewId === reviewId);
  if (!review) fail('This review is no longer available.', 404, 'REVIEW_NOT_FOUND');
  return { review };
}
