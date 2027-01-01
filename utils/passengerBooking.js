// utils/passengerBooking.js
// Converts one row from getAllPassengerRequests() (snake_case) into the
// camelCase object the passenger screens use. Also accepts camelCase rows.

const pick = (row, snake, camel) => row?.[snake] ?? row?.[camel] ?? null;

// Preserve unknown metrics instead of presenting them as measured zero.
const metric = value => value == null || !Number.isFinite(Number(value)) ? null : Number(value);

// Normalize both older flat booking rows and the current nested response.
export function normalizeBooking(row) {
  return {
    bookingId: pick(row, 'booking_id', 'bookingId'),
    rideId: pick(row, 'ride_id', 'rideId'),
    passengerId: pick(row, 'passenger_id', 'passengerId'),
    driverId: pick(row, 'driver_id', 'driverId'),
    status: pick(row, 'status', 'status'),
    requestedSeats: Number(pick(row, 'requested_seats', 'requestedSeats')) || 0,
    note: pick(row, 'note', 'note'),

    // What the passenger searched for
    originName: row?.passengerJourney?.origin?.name ?? pick(row, 'passenger_origin_name', 'passengerOriginName'),
    destinationName: row?.passengerJourney?.destination?.name ?? pick(row, 'passenger_destination_name', 'passengerDestinationName'),

    // Where they actually get picked up / dropped off
    pickupName: row?.pickup?.name ?? pick(row, 'pickup_point_name', 'pickupPointName'),
    pickupLat: row?.pickup?.latitude ?? pick(row, 'pickup_lat', 'pickupLat'),
    pickupLng: row?.pickup?.longitude ?? pick(row, 'pickup_lng', 'pickupLng'),
    pickupMode: row?.pickup?.mode ?? pick(row, 'pickup_mode', 'pickupMode'),
    pickupWalkM: metric(row?.pickup?.walkDistanceM ?? pick(row, 'pickup_walk_distance_m', 'pickupWalkDistanceM')),

    dropoffName: row?.dropoff?.name ?? pick(row, 'dropoff_point_name', 'dropoffPointName'),
    dropoffLat: row?.dropoff?.latitude ?? pick(row, 'dropoff_lat', 'dropoffLat'),
    dropoffLng: row?.dropoff?.longitude ?? pick(row, 'dropoff_lng', 'dropoffLng'),
    dropoffMode: row?.dropoff?.mode ?? pick(row, 'dropoff_mode', 'dropoffMode'),
    dropoffWalkM: metric(row?.dropoff?.walkDistanceM ?? pick(row, 'dropoff_walk_distance_m', 'dropoffWalkDistanceM')),

    extraDistanceM: metric(row?.detour?.extraDistanceM ?? pick(row, 'extra_distance_m', 'extraDistanceM')),
    extraDurationSeconds: metric(row?.detour?.extraDurationSeconds ?? pick(row, 'extra_duration_seconds', 'extraDurationSeconds')),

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
