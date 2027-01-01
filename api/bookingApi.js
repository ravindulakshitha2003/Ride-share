import { ApiError, bookingClient, requestData } from './client';

const BASE = '/api/v1/bookings';
const request = (path, options) => requestData(bookingClient, BASE + path, options);

async function bookingRequest(bookingId, suffix = '', options) {
  if (!bookingId) throw new ApiError('bookingId is required.', 400, 'MISSING_BOOKING_ID');
  return request(`/${encodeURIComponent(bookingId)}${suffix}`, options);
}

// Driver inbox and passenger booking history.
export function getIncomingRequests({ status = 'PENDING', rideId, limit, offset } = {}) {
  return request('/driver/requests', { query: { status, rideId, limit, offset } });
}

export function getAllPassengerRequests() {
  return request('/passenger');
}

export async function getRequestDetails(bookingId) {
  if (!bookingId) throw new ApiError('bookingId is required.', 400, 'MISSING_BOOKING_ID');
  return request(`/driver/requests/${encodeURIComponent(bookingId)}`);
}

export function getPassengerBookingById(bookingId) {
  return bookingRequest(bookingId);
}

// Booking responses and cancellation for either participant.
export function acceptRequest(bookingId) {
  return bookingRequest(bookingId, '/accept', { method: 'PATCH' });
}

export function rejectRequest(bookingId, reason) {
  return bookingRequest(bookingId, '/reject', { method: 'PATCH', body: { reason: reason || null } });
}

export function cancelBooking(bookingId, reason) {
  return bookingRequest(bookingId, '/cancel', { method: 'PATCH', body: { reason: typeof reason === 'string' ? reason.trim() || null : null } });
}

// The passenger reveals the code; the driver verifies it to complete the trip.
export function revealCompletionCode(bookingId) {
  return bookingRequest(bookingId, '/completion-code', { method: 'POST' });
}

export function completeBooking(bookingId, code) {
  return bookingRequest(bookingId, '/complete', { method: 'PATCH', body: { code } });
}

// Driver and passenger profiles for the selected ride.
export async function getRidePeopleDetails(driverId, rideId) {
  if (!driverId || !rideId) throw new Error('Driver ID and ride ID are required.');
  const response = await bookingClient.get(`${BASE}/ride-details/${encodeURIComponent(rideId)}/${encodeURIComponent(driverId)}`);
  return response.data;
}

// Create a request using the selected matching route.
export function bookRideSeat({
  routeId, seats, driver, passengerOrigin, passengerDestination, pickupPoint, dropoffPoint,
  pickupWalkDistanceM = null, dropoffWalkDistanceM = null, note = null,
  pickupMode = "WALK_TO_ROUTE", dropoffMode = "WALK_TO_ROUTE",
  extraDistanceM = null, extraDurationSeconds = null, requestedTravel, expectedFare,
}) {
  // Reject missing coordinates rather than turning them into a zero point.
  const point = (value, fallback) => {
    if (value?.latitude == null || value?.longitude == null || !Number.isFinite(Number(value.latitude)) ||
        !Number.isFinite(Number(value.longitude)) || Math.abs(Number(value.latitude)) > 90 || Math.abs(Number(value.longitude)) > 180) {
      throw new ApiError('Please select valid journey and meeting points.', 400, 'INVALID_LOCATION');
    }
    return { name: value.name || fallback, latitude: Number(value.latitude), longitude: Number(value.longitude) };
  };
  // Missing measurements are distinct from a measured zero.
  const metric = value => value == null || !Number.isFinite(Number(value)) ? null : Math.round(Number(value));
  return request('', { method: 'POST', body: {
    rideId: String(routeId),
    requestedSeats: Number(seats),
    driverId: driver,
    note: note?.trim() || null,
    requestedTravel, expectedFare,
    passengerJourney: {
      origin: point(passengerOrigin, 'Origin'),
      destination: point(passengerDestination, 'Destination'),
    },
    matchedJourney: {
      matchId: String(routeId),
      pickupMode,
      dropoffMode,
      pickupPoint: point(pickupPoint, 'Pickup'),
      dropoffPoint: point(dropoffPoint, 'Dropoff'),
      pickupWalkDistanceM: metric(pickupWalkDistanceM),
      dropoffWalkDistanceM: metric(dropoffWalkDistanceM),
      extraDistanceM: metric(extraDistanceM ?? (pickupMode === 'WALK_TO_ROUTE' && dropoffMode === 'WALK_TO_ROUTE' ? 0 : null)),
      extraDurationSeconds: metric(extraDurationSeconds ?? (pickupMode === 'WALK_TO_ROUTE' && dropoffMode === 'WALK_TO_ROUTE' ? 0 : null)),
    },
  } });
}
