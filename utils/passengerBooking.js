// utils/passengerBooking.js
// Converts one row from getAllPassengerRequests() (snake_case) into the
// camelCase object the passenger screens use. Also accepts camelCase rows.

const pick = (row, snake, camel) => row?.[snake] ?? row?.[camel] ?? null;

export function normalizeBooking(row) {
  return {
    bookingId: pick(row, 'booking_id', 'bookingId'),
    rideId: pick(row, 'ride_id', 'rideId'),
    status: pick(row, 'status', 'status'),
    requestedSeats: Number(pick(row, 'requested_seats', 'requestedSeats')) || 0,
    note: pick(row, 'note', 'note'),

    // What the passenger searched for
    originName: pick(row, 'passenger_origin_name', 'passengerOriginName'),
    destinationName: pick(row, 'passenger_destination_name', 'passengerDestinationName'),

    // Where they actually get picked up / dropped off
    pickupName: pick(row, 'pickup_point_name', 'pickupPointName'),
    pickupLat: pick(row, 'pickup_lat', 'pickupLat'),
    pickupLng: pick(row, 'pickup_lng', 'pickupLng'),
    pickupMode: pick(row, 'pickup_mode', 'pickupMode'),
    pickupWalkM: Number(pick(row, 'pickup_walk_distance_m', 'pickupWalkDistanceM')) || 0,

    dropoffName: pick(row, 'dropoff_point_name', 'dropoffPointName'),
    dropoffLat: pick(row, 'dropoff_lat', 'dropoffLat'),
    dropoffLng: pick(row, 'dropoff_lng', 'dropoffLng'),
    dropoffMode: pick(row, 'dropoff_mode', 'dropoffMode'),
    dropoffWalkM: Number(pick(row, 'dropoff_walk_distance_m', 'dropoffWalkDistanceM')) || 0,

    extraDistanceM: Number(pick(row, 'extra_distance_m', 'extraDistanceM')) || 0,
    extraDurationSeconds: Number(pick(row, 'extra_duration_seconds', 'extraDurationSeconds')) || 0,

    rejectReason: pick(row, 'reject_reason', 'rejectReason'),
    cancelReason: pick(row, 'cancel_reason', 'cancelReason'),
    cancelledBy: pick(row, 'cancelled_by', 'cancelledBy'),

    respondedAt: pick(row, 'responded_at', 'respondedAt'),
    completedAt: pick(row, 'completed_at', 'completedAt'),
    createdAt: pick(row, 'created_at', 'createdAt'),
  };
}

// getAllPassengerRequests() may return the array itself or { data: [...] }.
export function normalizeBookingList(result) {
  const rows = Array.isArray(result) ? result : Array.isArray(result?.data) ? result.data : [];
  return rows
    .map(normalizeBooking)
    .filter((b) => b.bookingId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); // newest first
}

// Statuses the passenger may still cancel.
export const CANCELLABLE_STATUSES = ['PENDING', 'CONFIRMED'];
export const canCancel = (booking) => CANCELLABLE_STATUSES.includes(booking?.status);
export const isActive = canCancel; // active = still PENDING or CONFIRMED