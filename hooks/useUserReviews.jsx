// hooks/useUserReviews.jsx
// =============================================================================
// Loads the reviews a user RECEIVED (with average + star breakdown) or the
// reviews the logged-in user WROTE. Supports pull-to-refresh, "load more"
// paging and a silent reload when the screen comes back into focus (e.g.
// after editing a review).
//
// Usage:
//   const list = useUserReviews({ userId, type: 'received' });
//   // userId is optional -> defaults to the logged-in user (from useAuth)
// =============================================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import useAuth from './useAuth';
import { getUserReviews, setReviewUser } from '../api/reviewApi';
import { normalizeReviewList, normalizeSummary } from '../utils/reviewFormat';
import { REVIEWS_PAGE_SIZE } from '../config/reviewConfig';

// Remove duplicates by reviewId (paging can overlap if new reviews arrive).
function uniqueById(list) {
  const seen = new Set();
  return list.filter((r) => {
    if (seen.has(r.reviewId)) return false;
    seen.add(r.reviewId);
    return true;
  });
}

export default function useUserReviews({ userId, type = 'received' } = {}) {
  const { user } = useAuth();
  const myId = user?.id ?? user?._id ?? null;
  const targetId = userId || myId; // whose reviews we show

  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true); // first load (skeletons)
  const [refreshing, setRefreshing] = useState(false); // pull-to-refresh
  const [loadingMore, setLoadingMore] = useState(false); // next page
  const [error, setError] = useState(null); // first load failed -> error screen
  const [refreshError, setRefreshError] = useState(null); // later load failed -> warning banner

  // Each request gets a number; answers from older requests are ignored
  // (stops a slow "Received" answer from showing on the "Written" tab).
  const requestId = useRef(0);
  const hasData = useRef(false);

  // mode: 'initial' | 'refresh' | 'silent' | 'more'
  const fetchPage = useCallback(
    async (pageToLoad, mode) => {
      if (!targetId) return;
      const thisRequest = ++requestId.current;

      if (mode === 'initial') {
        setLoading(true);
        setError(null);
      }
      if (mode === 'more') setLoadingMore(true);

      try {
        setReviewUser(myId);
        const data = await getUserReviews(targetId, { type, page: pageToLoad, limit: REVIEWS_PAGE_SIZE });
        if (thisRequest !== requestId.current) return;

        const list = normalizeReviewList(data?.reviews);
        setReviews((prev) => (mode === 'more' ? uniqueById([...prev, ...list]) : list));
        if (mode !== 'more') setSummary(normalizeSummary(data?.summary));
        setPage(pageToLoad);
        setHasMore(!!data?.hasMore);
        setError(null);
        setRefreshError(null);
        hasData.current = true;
      } catch (err) {
        if (thisRequest !== requestId.current) return;
        if (hasData.current) {
          // Keep showing the old list, just warn.
          setRefreshError(mode === 'more' ? 'Could not load more reviews.' : 'Could not refresh. Showing your last loaded reviews.');
        } else {
          setError(err.message || 'Unable to load reviews.');
        }
      } finally {
        if (thisRequest === requestId.current) {
          setLoading(false);
          setRefreshing(false);
          setLoadingMore(false);
        }
      }
    },
    [targetId, type, myId],
  );

  // Switching tab / user -> clear the old list so skeletons show.
  // (Declared BEFORE useFocusEffect so it runs first.)
  useEffect(() => {
    hasData.current = false;
    setReviews([]);
    setSummary(null);
    setHasMore(false);
    setRefreshError(null);
    setLoading(true);
  }, [targetId, type]);

  // Load when the screen is focused (first time: skeletons, later: silent).
  useFocusEffect(
    useCallback(() => {
      fetchPage(1, hasData.current ? 'silent' : 'initial');
    }, [fetchPage]),
  );

  const refresh = useCallback(() => {
    setRefreshing(true);
    fetchPage(1, 'refresh');
  }, [fetchPage]);

  const loadMore = useCallback(() => {
    if (!hasMore || loadingMore || loading || refreshing) return;
    fetchPage(page + 1, 'more');
  }, [hasMore, loadingMore, loading, refreshing, fetchPage, page]);

  const retry = useCallback(() => fetchPage(1, 'initial'), [fetchPage]);

  return {
    reviews,
    summary,
    hasMore,
    loading,
    refreshing,
    loadingMore,
    error,
    refreshError,
    refresh,
    loadMore,
    retry,
    myId,
    isMe: !!myId && String(targetId) === String(myId),
  };
}
