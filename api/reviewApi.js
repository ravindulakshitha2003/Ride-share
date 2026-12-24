import { identityClient, requestData } from './client';

const BASE = '/api/reviews';
const request = (path, options) => requestData(identityClient, BASE + path, options);

// Eligibility and feedback for completed bookings.
export function getReviewContext(bookingId) {
  return request(`/booking/${encodeURIComponent(bookingId)}/context`);
}

export function createReview({ bookingId, revieweeId, rating, comment }) {
  return request('', { method: 'POST', body: { bookingId, revieweeId, rating, ...(comment ? { comment } : {}) } });
}

export function updateReview(reviewId, { rating, comment }) {
  return request(`/${encodeURIComponent(reviewId)}`, { method: 'PATCH', body: { rating, comment: comment || null } });
}

export function getUserReviews(userId, { type = 'received', page = 1, limit = 10 } = {}) {
  return request(`/user/${encodeURIComponent(userId)}`, { query: { type, page, limit } });
}

export function getReviewById(reviewId) {
  return request(`/${encodeURIComponent(reviewId)}`);
}
