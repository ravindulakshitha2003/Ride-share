
import bookingClient from './bookingClient';

// Booking Service endpoint.
// The backend must implement this endpoint and response structure.
export async function getRidePeopleDetails(
  driverId,
  rideId,
  includeDriverDetails = false
) {
  if (!driverId || !rideId) {
    throw new Error('Driver ID and ride ID are required.');
  }

  const response = await bookingClient.get('/api/v1/ride-details', {
    params: {
      driverId,
      rideId,
      includeDriverDetails,
    },
  });

  return response.data;
}
