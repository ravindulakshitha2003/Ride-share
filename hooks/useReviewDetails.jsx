// hooks/useReviewDetails.jsx
// =============================================================================
// Loads ONE review for the details page and tells the screen whether the
// logged-in user wrote it and may still edit it.
//
// Usage: const { review, loading, error, canEdit, refresh } = useReviewDetails(reviewId);
// =============================================================================

import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import useAuth from './useAuth';
import { getReviewById, setReviewUser } from '../api/reviewApi';
import { normalizeReview } from '../utils/reviewFormat';

export default function useReviewDetails(reviewId) {
  const { user } = useAuth();
  const myId = user?.id ?? user?._id ?? null;

  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [refreshError, setRefreshError] = useState(null);
  const requestId = useRef(0);
  const hasData = useRef(false);

  // silent = keep the current review on screen while reloading
  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!reviewId) {
        setError('No review was selected.');
        setLoading(false);
        return;
      }
      const thisRequest = ++requestId.current;
      if (!silent) {
        setLoading(true);
        setError(null);
      }

      try {
        setReviewUser(myId);
        const data = await getReviewById(String(reviewId));
        if (thisRequest !== requestId.current) return;
        setReview(normalizeReview(data?.review ?? data));
        setError(null);
        setRefreshError(null);
        hasData.current = true;
      } catch (err) {
        if (thisRequest !== requestId.current) return;
        if (hasData.current) setRefreshError('Could not refresh this review.');
        else setError(err.message || 'Unable to load this review.');
      } finally {
        if (thisRequest === requestId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [reviewId, myId],
  );

  // Reload every time the page is focused (shows the latest after editing).
  useFocusEffect(
    useCallback(() => {
      load({ silent: hasData.current });
    }, [load]),
  );

  const refresh = useCallback(() => {
    setRefreshing(true);
    load({ silent: true });
  }, [load]);

  const isMine = !!review && !!myId && String(review.reviewerId) === String(myId);
  const aboutMe = !!review && !!myId && String(review.revieweeId) === String(myId);

  return {
    review,
    loading,
    refreshing,
    error,
    refreshError,
    retry: () => load(),
    refresh,
    isMine,
    aboutMe,
    // Only the writer can edit, and only while the review is ACTIVE.
    canEdit: isMine && review?.status === 'ACTIVE',
  };
}
