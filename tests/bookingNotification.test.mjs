import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getBookingNotificationRole } from '../utils/bookingNotification.js';
import { normalizeBooking } from '../utils/passengerBooking.js';

test('booking alerts use the participant role even when both accounts drive', () => {
  const data = { passengerId: 'Driver-A', driverId: 'Driver-B', role: 'DRIVER' };

  assert.equal(getBookingNotificationRole({ type: 'booking.created', data }, 'driver-a'), 'PASSENGER');
  assert.equal(getBookingNotificationRole({ type: 'booking.created', data }, 'Driver-B'), 'DRIVER');
  assert.equal(getBookingNotificationRole({ type: 'booking.created', data }, 'driver-c'), null);
  assert.equal(getBookingNotificationRole({ type: 'ride.published', data }, 'Driver-B'), null);
});

test('legacy booking alerts only get a booking action when the recipient role is known', () => {
  const alert = { type: 'booking.accepted' };

  assert.equal(getBookingNotificationRole({ ...alert, data: { passenger_id: 'p1' } }, 'p1'), 'PASSENGER');
  assert.equal(getBookingNotificationRole({ ...alert, data: { role: 'driver' } }, 'd1'), 'DRIVER');
  assert.equal(getBookingNotificationRole(alert, 'd1'), null);
  assert.equal(getBookingNotificationRole({ ...alert, data: { role: 'driver', driverId: 'd2' } }, 'd1'), null);
});

test('passenger details normalize the single-booking response and older list rows', () => {
  const detail = normalizeBooking({
    bookingId: 'booking-1',
    status: 'CONFIRMED',
    passengerJourney: { origin: { name: 'Home' }, destination: { name: 'Office' } },
    pickup: { name: 'Pickup', latitude: 0, longitude: 79, mode: 'WALK_TO_ROUTE', walkDistanceM: 150 },
    dropoff: { name: 'Drop-off', mode: 'DRIVER_DETOUR' },
    detour: { extraDistanceM: 500, extraDurationSeconds: 90 },
  });
  assert.equal(detail.originName, 'Home');
  assert.equal(detail.destinationName, 'Office');
  assert.equal(detail.pickupLat, 0);
  assert.equal(detail.pickupWalkM, 150);
  assert.equal(detail.dropoffMode, 'DRIVER_DETOUR');
  assert.equal(detail.extraDurationSeconds, 90);
  assert.equal(normalizeBooking({ pickup_point_name: 'Old pickup' }).pickupName, 'Old pickup');
});
