import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  fetchNotifications,
  fetchUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from '../services/notificationService';

const EMPTY_FEED = { notifications: [], unreadCount: 0, error: null };
const POLL_INTERVAL_MS = 12000;

export function useNotifications(userId) {
  const session = useMemo(() => ({
    active: false,
    pending: Promise.resolve(),
    feed: EMPTY_FEED,
    loadingFeed: null,
  }), [userId]);
  const [result, setResult] = useState(null);
  const [refreshingSession, setRefreshingSession] = useState(null);

  useLayoutEffect(() => {
    session.active = Boolean(userId);
    return () => { session.active = false; };
  }, [session, userId]);

  const update = useCallback((changes) => {
    if (!session.active) return;
    session.feed = { ...session.feed, ...changes };
    setResult({ session, feed: session.feed });
  }, [session]);

  // Serialize reads and mutations so a poll cannot restore a stale unread count.
  const enqueue = useCallback((operation) => {
    const next = session.pending.then(() => {
      if (session.active) return operation();
    });
    session.pending = next.catch(() => {});
    return next;
  }, [session]);

  const load = useCallback(() => {
    if (session.loadingFeed) return session.loadingFeed;

    session.loadingFeed = enqueue(async () => {
      try {
        const [page, unreadCount] = await Promise.all([
          fetchNotifications(),
          fetchUnreadCount(),
        ]);
        update({ notifications: page.notifications ?? [], unreadCount: Number(unreadCount) || 0, error: null });
      } catch (error) {
        update({ error: error.response?.data?.message || 'Unable to load notifications. Pull down to try again.' });
      }
    }).finally(() => { session.loadingFeed = null; });

    return session.loadingFeed;
  }, [enqueue, session, update]);

  useEffect(() => {
    if (!userId) return;
    load();
    const interval = setInterval(load, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [load, userId]);

  const refresh = useCallback(async () => {
    setRefreshingSession(session);
    try {
      await load();
    } finally {
      setRefreshingSession((current) => current === session ? null : current);
    }
  }, [load, session]);

  const markAsRead = useCallback((id) => enqueue(async () => {
    const { notifications, unreadCount } = session.feed;
    if (!notifications.some((item) => item._id === id && !item.readAt)) return;

    await markNotificationAsRead(id);
    const readAt = new Date().toISOString();
    update({
      notifications: notifications.map((item) => item._id === id ? { ...item, readAt } : item),
      unreadCount: Math.max(0, unreadCount - 1),
    });
  }), [enqueue, session, update]);

  const markAllAsRead = useCallback(() => enqueue(async () => {
    await markAllNotificationsAsRead();
    const readAt = new Date().toISOString();
    update({
      notifications: session.feed.notifications.map((item) => ({ ...item, readAt: item.readAt || readAt })),
      unreadCount: 0,
    });
  }), [enqueue, session, update]);

  return {
    ...(result?.session === session ? result.feed : EMPTY_FEED),
    loading: Boolean(userId) && result?.session !== session,
    refreshing: refreshingSession === session,
    refresh,
    markAsRead,
    markAllAsRead,
  };
}
