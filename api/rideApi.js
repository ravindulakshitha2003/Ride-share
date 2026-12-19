import { rideClient, requestData } from './client';

const BASE = '/api/v1/route-matching';

// Publish the route selected by the driver.
export function publishRide(payload) {
  return requestData(rideClient, BASE + '/publish', { method: 'POST', body: payload, timeout: 30000 });
}

// Search matching published rides for the passenger.
export async function searchAvailableRides({ pickup, dropoff, departureDate, seats, maxDistanceMeters = 5000 }) {
  const data = await requestData(rideClient, BASE + '/search', { method: 'POST', body: {
    pickup: { latitude: Number(pickup.latitude), longitude: Number(pickup.longitude) },
    dropoff: { latitude: Number(dropoff.latitude), longitude: Number(dropoff.longitude) },
    departureDate,
    seats: Number(seats),
    maxDistanceMeters: Number(maxDistanceMeters),
  } });
  if (!Array.isArray(data)) throw new Error('Invalid ride list format received from server.');
  return data;
}

export async function fetchRideDetails(rideId) {
  if (!rideId) throw new Error('Ride ID is required.');
  return requestData(rideClient, `${BASE}/${encodeURIComponent(rideId)}`);
}
