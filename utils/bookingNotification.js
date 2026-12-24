export function getBookingNotificationRole(notification, userId) {
  if (!userId || !notification.type?.startsWith('booking.')) return null;

  const { role, passengerId, driverId, passenger_id, driver_id } = notification.data || {};
  const id = String(userId).toLowerCase();
  const isPassenger = String(passengerId ?? passenger_id ?? '').toLowerCase() === id;
  const isDriver = String(driverId ?? driver_id ?? '').toLowerCase() === id;

  if (isPassenger && isDriver) return null;
  if (isPassenger) return 'PASSENGER';
  if (isDriver) return 'DRIVER';

  const recipientRole = typeof role === 'string' ? role.trim().toUpperCase() : null;
  if (recipientRole === 'PASSENGER' && !(passengerId ?? passenger_id)) return recipientRole;
  if (recipientRole === 'DRIVER' && !(driverId ?? driver_id)) return recipientRole;
  return null;
}
