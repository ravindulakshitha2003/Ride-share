
import { useCallback, useEffect, useState } from 'react';
import { getRidePeopleDetails } from '../api/ridePeopleService';

export default function useProfile(driverId, rideId) {
  const [driverSummary, setDriverSummary] = useState(null);
  const [driverProfile, setDriverProfile] = useState(null);
  const [passengers, setPassengers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [driverLoading, setDriverLoading] = useState(false);
  const [error, setError] = useState('');
  const [driverError, setDriverError] = useState('');

  const [driverDetailsLoaded, setDriverDetailsLoaded] = useState(false);

  // Load driver and passenger information.
  const loadPeople = useCallback(async () => {
    if (!driverId || !rideId) {
      setError('Driver or ride identifier is missing.');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError('');

      const data = await getRidePeopleDetails(driverId, rideId);
      console.log(data);

      setDriverSummary(data?.data?.driver);
    
     setPassengers(
  Array.isArray(data?.data?.passengers) ? data.data.passengers : []
);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Could not load passenger information.'
      );
    } finally {
      setLoading(false);
    }
  }, [driverId, rideId]);

  // Load full driver profile when requested.
  const loadDriverDetails = useCallback(async () => {
    if (driverDetailsLoaded || driverLoading) return;

    if (!driverId || !rideId) {
      setDriverError('Driver or ride identifier is missing.');
      return;
    }

    try {
      setDriverLoading(true);
      setDriverError('');

      // The existing endpoint already returns the driver profile.
      // Reuse the loaded driver summary instead of making another request.
      setDriverProfile(driverSummary);
      setDriverDetailsLoaded(true);
    } catch (err) {
      setDriverError(
        err.message || 'Could not load driver details.'
      );
    } finally {
      setDriverLoading(false);
    }
  }, [
    driverId,
    rideId,
    driverSummary,
    driverDetailsLoaded,
    driverLoading,
  ]);

  useEffect(() => {
    loadPeople();
  }, [loadPeople]);

  return {
    driverSummary,
    driverProfile,
    passengers,
    loading,
    driverLoading,
    error,
    driverError,
    loadDriverDetails,
  };
}
