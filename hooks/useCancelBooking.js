// hooks/useCancelBooking.js
// Shared cancel flow for the passenger screens (list + details).
//
// const cancel = useCancelBooking({ onDone: reload });
// cancel.open(bookingId)  -> opens the reason popup
// <CancelBookingModal cancel={cancel} />

import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

// !! Rename this import if your passenger cancel function has another name.
import { cancelBookingAsPassenger } from '../api/bookingApi';

export default function useCancelBooking({ onDone } = {}) {
  const [targetId, setTargetId] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const open = useCallback((bookingId) => setTargetId(bookingId), []);
  const close = useCallback(() => {
    if (!cancelling) setTargetId(null);
  }, [cancelling]);

  const confirm = useCallback(
    async (reason) => {
      if (!targetId || cancelling) return;

      setCancelling(true);
      try {
        await cancelBookingAsPassenger(targetId, reason);
        setTargetId(null);
        Alert.alert('Cancelled', 'Your booking request was cancelled.');
        onDone?.();
      } catch (err) {
        if (err.status === 409) {
          // The driver already answered, or it was cancelled elsewhere.
          setTargetId(null);
          Alert.alert(
            'Already updated',
            'This request was already changed. Refreshing the latest status.'
          );
          onDone?.();
        } else {
          Alert.alert('Could not cancel', err.message || 'Please try again.');
        }
      } finally {
        setCancelling(false);
      }
    },
    [targetId, cancelling, onDone]
  );

  return { targetId, open, close, confirm, cancelling };
}