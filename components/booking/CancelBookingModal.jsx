// components/booking/CancelBookingModal.jsx
// Reason popup for the passenger's cancel button. Uses the shared ReasonModal.

import ReasonModal from './ReasonModal';

const PASSENGER_REASONS = ['Change of plans', 'Found another ride', 'Pickup point too far'];

export default function CancelBookingModal({ cancel }) {
  return (
    <ReasonModal
      visible={cancel.targetId !== null}
      title="Cancel booking"
      confirmLabel="Cancel booking"
      subtitle="Reason (optional) - the driver will see this."
      quickReasons={PASSENGER_REASONS}
      loading={cancel.cancelling}
      onConfirm={cancel.confirm}
      onCancel={cancel.close}
    />
  );
}