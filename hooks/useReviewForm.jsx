// hooks/useReviewForm.jsx
// =============================================================================
// All the logic for the "Rate your trip" page (create OR edit a review).
// The screen only draws the UI; this hook does loading, validation & saving.
//
// Usage:
//   const form = useReviewForm(bookingId, { passengerId, driverId });
//   form.rating, form.setRating(4), form.comment, form.setComment('...'),
//   form.togglePhrase('On time'), form.submit()
//
// WHO IS REVIEWED (revieweeId):
//   The trip screen passes passengerId + driverId. The person being reviewed is
//   the one who is NOT the logged-in user:
//     I am the driver    -> revieweeId = passengerId
//     I am the passenger -> revieweeId = driverId
//   If the ids do not match my user id (for example driverId is a driver-profile
//   id), it falls back to my role (user.role: 'driver' | 'passenger').
//
// The logged-in user comes from the existing AuthContext (useAuth), so
// authContext.jsx does not need any change.
// =============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import useAuth from './useAuth';
import { createReview, getReviewContext, setReviewUser, updateReview } from '../api/reviewApi';
import { normalizeReview, normalizeRole } from '../utils/reviewFormat';
import {
  COMMENT_MAX,
  COMMENT_MIN_FOR_LOW,
  LOW_RATING_NEEDS_COMMENT,
  QUICK_PHRASES,
} from '../config/reviewConfig';

// Make a phrase safe to use inside a RegExp ("Late (10 min)" -> "Late \(10 min\)").
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Route params can be a string, an array, or the text "undefined" (from String(undefined)).
// Returns a clean string id, or null when it is missing.
function cleanId(value) {
  const v = Array.isArray(value) ? value[0] : value;
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return !s || s === 'undefined' || s === 'null' ? null : s;
}

// Decide who the logged-in user is reviewing.
// Returns { id, role } where role is the role of the person being reviewed.
function resolveReviewee({ myId, myRole, passengerId, driverId }) {
  const me = myId ? String(myId) : null;

  if (me && driverId && me === driverId) return { id: passengerId, role: 'PASSENGER' };
  if (me && passengerId && me === passengerId) return { id: driverId, role: 'DRIVER' };

  // Ids did not match -> use my role from the login data.
  if (myRole === 'driver') return { id: passengerId, role: 'PASSENGER' };
  if (myRole === 'passenger') return { id: driverId, role: 'DRIVER' };

  return { id: null, role: 'DRIVER' };
}

export default function useReviewForm(bookingId, params = {}) {
  const { user } = useAuth();
  const myId = user?.id ?? user?._id ?? null;
  const myRole = String(user?.role ?? '').toLowerCase();

  const passengerId = cleanId(params.passengerId);
  const driverId = cleanId(params.driverId);

  // Who I am reviewing, worked out from the route params.
  const reviewee = useMemo(
    () => resolveReviewee({ myId, myRole, passengerId, driverId }),
    [myId, myRole, passengerId, driverId],
  );

  // ---- data from the server ----
  const [context, setContext] = useState(null); // { canReview, reason, reviewee, ride, myReview }
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // ---- form fields ----
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [touched, setTouched] = useState(false); // true after the first submit tap

  // ---- saving ----
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [savedReview, setSavedReview] = useState(null); // set after a successful save

  const mounted = useRef(true);
  const submittingRef = useRef(false); // blocks double taps instantly

  // ---------------------------------------------------------------------------
  // Load "can I review this booking?" + the existing review (if any).
  // If the backend has no /context endpoint (404), the form is built from the
  // route params instead, so creating a review still works.
  // ---------------------------------------------------------------------------
  const load = useCallback(async () => {
    if (!bookingId) {
      setLoadError('No trip was selected to review.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);

    try {
      setReviewUser(myId);
      const data = await getReviewContext(String(bookingId));
      if (!mounted.current) return;

      const myReview = normalizeReview(data?.myReview);
      setContext({
        canReview: !!data?.canReview,
        reason: data?.reason ?? null,
        bookingStatus: data?.bookingStatus ?? null,
        reviewee: {
          id: data?.reviewee?.id ?? reviewee.id ?? null,
          name: data?.reviewee?.name || 'your co-traveller',
          role: normalizeRole(data?.reviewee?.role),
        },
        ride: data?.ride ?? null,
        myReview,
      });

      // Editing -> fill the form with the saved values.
      if (myReview) {
        setRating(myReview.rating);
        setComment(myReview.comment);
      }
        } catch (error) {
      if (!mounted.current) return;

      // The backend has no /context endpoint (or it failed) -> build the form from the
      // route params. The POST /api/reviews call is still checked by the server.
      // Only real network failures (status 0) and expired sessions (401) stay as errors.
      const canFallBack = error?.status !== 0 && error?.status !== 401 && !!reviewee.id;

      if (canFallBack) {
        if (__DEV__) console.log('[review] context unavailable, using route params:', error?.message);
        setContext({
          canReview: true,
          reason: null,
          bookingStatus: null,
          reviewee: { id: reviewee.id, name: 'your co-traveller', role: reviewee.role },
          ride: null,
          myReview: null,
        });
      } else {
        setLoadError(error.message || 'Unable to load this trip.');
      }
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [bookingId, myId, reviewee]);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  // ---------------------------------------------------------------------------
  // Validation (re-calculated whenever rating/comment change)
  // ---------------------------------------------------------------------------
  const myReview = context?.myReview ?? null;
  const isEdit = !!myReview;
  const trimmed = comment.trim();
  const needsComment = rating > 0 && rating <= LOW_RATING_NEEDS_COMMENT;

  const validationError = useMemo(() => {
    if (!rating) return 'Please choose a star rating.';
    if (trimmed.length > COMMENT_MAX) return `Your comment must be ${COMMENT_MAX} characters or less.`;
    if (needsComment && trimmed.length < COMMENT_MIN_FOR_LOW) {
      return `Please tell us briefly what went wrong (at least ${COMMENT_MIN_FOR_LOW} characters).`;
    }
    return null;
  }, [rating, trimmed, needsComment]);

  // In edit mode the Save button only works if something changed.
  const hasChanges = !isEdit || rating !== myReview.rating || trimmed !== myReview.comment;

  // Quick phrases for the current rating (positive for 4-5, negative for 1-3).
  const phrases = useMemo(() => {
    if (!rating || !context) return [];
    const set = QUICK_PHRASES[context.reviewee.role] ?? QUICK_PHRASES.DRIVER;
    return rating >= 4 ? set.positive : set.negative;
  }, [rating, context]);

  // ---------------------------------------------------------------------------
  // Tap a phrase chip: add it to the comment, tap again to remove it
  // ---------------------------------------------------------------------------
  const togglePhrase = useCallback((phrase) => {
    setComment((prev) => {
      if (prev.includes(phrase)) {
        return prev
          .replace(new RegExp(`\\s*${escapeRegExp(phrase)}\\.?`), '')
          .replace(/^\s+/, '');
      }
      const base = prev.trimEnd();
      if (!base) return `${phrase}.`;
      const separator = /[.!?]$/.test(base) ? ' ' : '. ';
      return `${base}${separator}${phrase}.`.slice(0, COMMENT_MAX);
    });
  }, []);

  // Keep the comment within the limit while typing.
  const changeComment = useCallback((text) => setComment(text.slice(0, COMMENT_MAX)), []);

  // ---------------------------------------------------------------------------
  // Save (POST for a new review, PATCH when editing)
  // ---------------------------------------------------------------------------
  const submit = useCallback(async () => {
    setTouched(true);
    if (submittingRef.current || validationError || !hasChanges || !context?.canReview) return null;

    // The server's answer wins; otherwise use the id worked out from the route params.
    const revieweeId = context?.reviewee?.id ?? reviewee.id;

    if (!isEdit && !revieweeId) {
      setSubmitError('We could not work out who you are reviewing. Please go back and try again.');
      return null;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError(null);

    try {
      setReviewUser(myId);
      const payload = { rating, comment: trimmed };

      let data;
      if (isEdit) {
        data = await updateReview(myReview.reviewId, payload);
      } else {
        const body = { bookingId: String(bookingId), revieweeId: String(revieweeId), ...payload };
        if (__DEV__) console.log('[review] POST /api/reviews', body);
        data = await createReview(body);
      }

      const review = normalizeReview(data?.review ?? data);
      if (mounted.current) {
        setSavedReview(review);
        setContext((prev) => (prev ? { ...prev, myReview: review } : prev));
        setTouched(false);
      }
      return review;
    } catch (error) {
      if (mounted.current) setSubmitError(error.message || 'Could not save your review. Please try again.');
      return null;
    } finally {
      submittingRef.current = false;
      if (mounted.current) setSubmitting(false);
    }
  }, [validationError, hasChanges, context, reviewee, myId, rating, trimmed, isEdit, myReview, bookingId]);

  // From the success screen: go back to the form to change the review.
  const startEditing = useCallback(() => {
    setSavedReview(null);
    setSubmitError(null);
  }, []);

  return {
    // data
    context,
    loading,
    loadError,
    reload: load,
    isEdit,
    // fields
    rating,
    setRating,
    comment,
    setComment: changeComment,
    phrases,
    togglePhrase,
    needsComment,
    // validation (only show the message after the first submit tap)
    validationError: touched ? validationError : null,
    hasChanges,
    // saving
    submit,
    submitting,
    submitError,
    savedReview,
    startEditing,
  };
}