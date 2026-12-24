import { notificationClient } from './client';

const BASE = '/api/notifications';

// Shared inbox and unread state.
export async function fetchNotifications(page = 1, limit = 20) {
  return (await notificationClient.get(BASE, { params: { page, limit } })).data;
}

export async function fetchUnreadCount() {
  return (await notificationClient.get(BASE + '/unread-count')).data.unreadCount;
}

export async function markNotificationAsRead(id) {
  return (await notificationClient.patch(`${BASE}/${encodeURIComponent(id)}/read`)).data;
}

export async function markAllNotificationsAsRead() {
  return (await notificationClient.patch(BASE + '/read-all')).data;
}
