
import bookingClient from './bookingClient';

// Booking Service endpoint.
// The backend must implement this endpoint and response structure.
export async function getRidePeopleDetails(
  driverId,
  rideId
) {
  console.warn("reqest came")
  if (!driverId || !rideId) {
    throw new Error('Driver ID and ride ID are required.');
  }
 
  const response = await bookingClient.get(

    `/api/v1/bookings/ride-details/${rideId}/${driverId}`
 
);
  
 console.warn("reqest came 2") 

  return response.data;
}
