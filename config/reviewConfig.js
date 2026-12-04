// config/reviewConfig.js
// =============================================================================
// Settings for the Ratings & Reviews feature (one place to change them).
// =============================================================================

// true  -> the app uses fake in-memory data from api/reviewMock.js
//          (use this until the backend review endpoints exist)
// false -> the app calls the real backend at  <API_BASE_URL>/reviews
export const USE_MOCK_REVIEWS = false;
// Longest comment a user can type (the backend should check the same limit).
export const COMMENT_MAX = 500;

// Ratings at or below this number must include a short comment,
// so the other person (and the admin team) knows what went wrong.
export const LOW_RATING_NEEDS_COMMENT = 2;
export const COMMENT_MIN_FOR_LOW = 10;

// How many reviews to load per page in the reviews list.
export const REVIEWS_PAGE_SIZE = 10;

// Word shown under the stars for each rating.
export const RATING_LABELS = {
  1: 'Poor',
  2: 'Fair',
  3: 'Okay',
  4: 'Good',
  5: 'Excellent',
};

// Emoji-style icon (MaterialCommunityIcons) shown next to the rating word.
export const RATING_ICONS = {
  1: 'emoticon-cry-outline',
  2: 'emoticon-sad-outline',
  3: 'emoticon-neutral-outline',
  4: 'emoticon-happy-outline',
  5: 'emoticon-excited-outline',
};

// Quick phrases the user can tap to add to the comment.
// Key = the role of the person BEING reviewed in that trip.
// "positive" phrases are shown for 4-5 stars, "negative" for 1-3 stars.
export const QUICK_PHRASES = {
  DRIVER: {
    positive: ['On time', 'Safe driving', 'Clean vehicle', 'Friendly', 'Smooth ride'],
    negative: ['Late pickup', 'Unsafe driving', 'Rude behaviour', 'Wrong route', 'Vehicle not clean'],
  },
  PASSENGER: {
    positive: ['On time', 'Polite', 'Easy pickup', 'Respectful', 'Good company'],
    negative: ['Kept me waiting', 'Did not show up', 'Rude behaviour', 'Changed plans last minute'],
  },
};

// Review statuses that come from the backend `status` column.
// ACTIVE   -> visible to everyone
// HIDDEN   -> hidden by an admin (only the writer still sees it, read-only)
// FLAGGED  -> reported, waiting for the admin team to check
// REMOVED  -> taken down by an admin
export const REVIEW_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  HIDDEN: 'HIDDEN',
  FLAGGED: 'FLAGGED',
  REMOVED: 'REMOVED',
});
