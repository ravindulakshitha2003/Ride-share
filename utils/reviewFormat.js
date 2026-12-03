// utils/reviewFormat.js
// =============================================================================
// Helpers that turn backend review data into one clean shape for the screens.
//
// The database uses snake_case (review_id, reviewer_id ...). The rest of the
// app uses camelCase (reviewId, reviewerId ...). normalizeReview() accepts
// BOTH, so the screens keep working whichever the backend sends.
// =============================================================================

// Pick the first value that is not null/undefined.
const pick = (...values) => values.find((v) => v !== null && v !== undefined);

// Make sure a role is always 'DRIVER' or 'PASSENGER' (upper case).
export function normalizeRole(role) {
  const r = String(role ?? '').toUpperCase();
  return r === 'DRIVER' ? 'DRIVER' : 'PASSENGER';
}

// Turn a person object from the backend into { id, name, role }.
function normalizePerson(person, fallbackId) {
  if (!person) return { id: fallbackId ?? null, name: 'Share-Ride user', role: 'PASSENGER' };
  return {
    id: pick(person.id, person._id, person.userId, fallbackId) ?? null,
    name: person.name || person.fullName || 'Share-Ride user',
    role: normalizeRole(person.role),
  };
}

/**
 * One review row/object -> the shape every review screen uses:
 * {
 *   reviewId, bookingId, reviewerId, revieweeId,
 *   rating (1-5), comment (string or ''), status ('ACTIVE' ...),
 *   createdAt, updatedAt,
 *   reviewer: { id, name, role }, reviewee: { id, name, role },
 *   ride: { from, to, date } or null
 * }
 */
export function normalizeReview(raw) {
  if (!raw) return null;

  const reviewerId = pick(raw.reviewerId, raw.reviewer_id, raw.reviewer?.id);
  const revieweeId = pick(raw.revieweeId, raw.reviewee_id, raw.reviewee?.id);
  const ride = raw.ride ?? null;

  return {
    reviewId: pick(raw.reviewId, raw.review_id, raw.id, raw._id),
    bookingId: pick(raw.bookingId, raw.booking_id),
    reviewerId,
    revieweeId,
    // Keep the rating inside 1..5 even if the server sends something odd.
    rating: Math.min(5, Math.max(1, Math.round(Number(pick(raw.rating, 0)) || 1))),
    comment: (raw.comment ?? '').trim(),
    status: String(pick(raw.status, 'ACTIVE')).toUpperCase(),
    createdAt: pick(raw.createdAt, raw.created_at),
    updatedAt: pick(raw.updatedAt, raw.updated_at, raw.createdAt, raw.created_at),
    reviewer: normalizePerson(raw.reviewer, reviewerId),
    reviewee: normalizePerson(raw.reviewee, revieweeId),
    ride: ride
      ? {
          from: pick(ride.from, ride.pickupName, ride.pickup_point_name) ?? null,
          to: pick(ride.to, ride.dropoffName, ride.dropoff_point_name) ?? null,
          date: pick(ride.date, ride.completedAt, ride.completed_at) ?? null,
        }
      : null,
  };
}

/** List response -> array of clean reviews (bad rows are skipped). */
export function normalizeReviewList(list) {
  return (Array.isArray(list) ? list : []).map(normalizeReview).filter(Boolean);
}

/**
 * Summary -> { average: 4.3, count: 12, breakdown: { 1: 0, 2: 1, 3: 1, 4: 4, 5: 6 } }
 * Returns null when there is no summary (e.g. the "Written" tab).
 */
export function normalizeSummary(raw) {
  if (!raw) return null;
  const source = raw.breakdown ?? {};
  const breakdown = {};
  for (let star = 1; star <= 5; star += 1) {
    breakdown[star] = Number(source[star] ?? source[String(star)] ?? 0);
  }
  return {
    average: Number(raw.average ?? raw.avg ?? 0),
    count: Number(raw.count ?? raw.total ?? 0),
    breakdown,
  };
}

/** "Kasun Perera" -> "Kasun" (privacy: only first names are shown in lists). */
export function firstName(name) {
  return String(name ?? '').trim().split(/\s+/)[0] || 'User';
}

/** 'DRIVER' -> 'Driver' */
export function roleLabel(role) {
  return normalizeRole(role) === 'DRIVER' ? 'Driver' : 'Passenger';
}

/** Icon for a role: a steering wheel for drivers, a seat for passengers. */
export function roleIcon(role) {
  return normalizeRole(role) === 'DRIVER' ? 'steering' : 'seat-passenger';
}

/** ISO date -> "19 Nov 2026" (returns '' for a missing/invalid date). */
export function formatShortDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
}

/** True when the review was changed more than a minute after it was created. */
export function wasEdited(review) {
  if (!review?.createdAt || !review?.updatedAt) return false;
  return new Date(review.updatedAt).getTime() - new Date(review.createdAt).getTime() > 60 * 1000;
}

/** Safe "time ago" text that never shows "Invalid Date". */
export function safeTimeAgo(iso) {
  if (!iso) return '';
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return '';
  const diff = Math.floor((Date.now() - time) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  if (diff < 7 * 86400) return `${Math.floor(diff / 86400)} d ago`;
  return formatShortDate(iso);
}
