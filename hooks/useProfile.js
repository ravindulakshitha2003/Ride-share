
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

  // Initially load passenger information and compact driver information.
  const loadPeople = useCallback(async () => {
    if (!driverId || !rideId) {
      setError('Driver or ride identifier is missing.');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError('');

      const data = await getRidePeopleDetails(
        driverId,
        rideId,
        false
      );

      if (data?.success === false) {
        throw new Error(data.message || 'Could not load ride people.');
      }

      setDriverSummary(data?.driver || null);
      setPassengers(
        Array.isArray(data?.passengers) ? data.passengers : []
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

  // Load the full driver profile only when requested.
  const loadDriverDetails = useCallback(async () => {
    if (driverDetailsLoaded || driverLoading) return;

    try {
      setDriverLoading(true);
      setDriverError('');

      const data = await getRidePeopleDetails(
        driverId,
        rideId,
        true
      );

      if (data?.success === false) {
        throw new Error(data.message || 'Could not load driver details.');
      }

      setDriverProfile(data?.driver || null);
      setDriverDetailsLoaded(true);
    } catch (err) {
      setDriverError(
        err.response?.data?.message ||
        err.message ||
        'Could not load driver details.'
      );
    } finally {
      setDriverLoading(false);
    }
  }, [driverId, rideId, driverDetailsLoaded, driverLoading]);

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
