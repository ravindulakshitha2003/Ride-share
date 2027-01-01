import RequestListCard from './RequestListCard';
import { formatDistance, formatDuration, timeAgo } from '../../utils/bookingFormat';
import { canCancel } from '../../utils/passengerBooking';

// Adapt a normalized passenger booking to the shared request card and preserve cancel eligibility.
export default function PassengerBookingCard({ booking, onPress, onCancel, cancelDisabled, fontsReady }) {
  const status = booking.status;
  const reason = status === 'REJECTED' ? booking.rejectReason
    : status === 'CANCELLED' ? booking.cancelReason : null;
  const seats = booking.requestedSeats;
  const createdAt = booking.createdAt;
  const timestamp = createdAt && Number.isFinite(new Date(createdAt).getTime())
    ? timeAgo(createdAt) : 'Time unavailable';
  const facts = [
    {
      icon: 'seat-passenger',
      label: seats > 0 ? `${seats} seat${seats === 1 ? '' : 's'}` : 'Seats unavailable',
    },
    booking.extraDistanceM == null || booking.extraDurationSeconds == null
      ? { icon: 'map-marker-path', label: 'Detour unavailable' }
      : booking.extraDistanceM > 0
      ? {
          icon: 'map-marker-path',
          label: `+${formatDistance(booking.extraDistanceM)} / +${formatDuration(booking.extraDurationSeconds)}`,
        }
      : { icon: 'check-circle-outline', label: 'No detour', tone: 'positive' },
  ];

  return (
    <RequestListCard
      status={status}
      timestamp={timestamp}
      pickup={booking.pickupName || 'Pickup point'}
      dropoff={booking.dropoffName || 'Drop-off point'}
      pickupWalkM={booking.pickupWalkM}
      dropoffWalkM={booking.dropoffWalkM}
      facts={facts}
      reason={reason}
      onPress={onPress}
      onCancel={canCancel(booking) ? onCancel : undefined}
      cancelDisabled={cancelDisabled}
      fontsReady={fontsReady}
    />
  );
}
