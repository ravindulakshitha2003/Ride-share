// =============================================================================
// PassengerBookingCard - one request in "My Requests".
// Basic idea at a glance: status, time, pickup -> drop-off, seats, detour,
// reason (if rejected/cancelled). Buttons: Details + Cancel (when allowed).
// =============================================================================

import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';

import StatusBadge from './StatusBadge';
import { PressScale, R, SHADOW, SP } from './bookingUi';
import { colors as C } from '../../theme/colors';
import { formatDistance, formatDuration, timeAgo } from '../../utils/bookingFormat';
import { canCancel } from '../../utils/passengerBooking';

const MIN_WALK_M = 20; // hide tiny walks such as 2 m

function InfoPill({ icon, label, tone = 'violet' }) {
  const tones = {
    violet: { bg: C.tint, fg: C.primary },
    green: { bg: C.successSoft, fg: C.success },
    amber: { bg: C.warningSoft, fg: C.amber },
  };
  const t = tones[tone] || tones.violet;

  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <Icon name={icon} size={16} color={t.fg} />
      <Text style={[styles.pillText, { color: t.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function WalkNote({ meters }) {
  if (!(meters >= MIN_WALK_M)) return null;
  return (
    <View style={styles.walkRow}>
      <Icon name="walk" size={14} color={C.textMuted} />
      <Text style={styles.walkText}>{formatDistance(meters)} walk</Text>
    </View>
  );
}

export default function PassengerBookingCard({ booking, onPress, onCancel, cancelDisabled }) {
  const reason =
    booking.status === 'REJECTED'
      ? booking.rejectReason
      : booking.status === 'CANCELLED'
        ? booking.cancelReason
        : null;

  const seats = booking.requestedSeats;

  return (
    <PressScale
      onPress={onPress}
      style={styles.card}
      label={`Booking from ${booking.pickupName} to ${booking.dropoffName}, ${booking.status}. Opens details.`}
    >
      {/* Status + time */}
      <View style={styles.headerRow}>
        <StatusBadge status={booking.status} />
        <View style={styles.timeWrap}>
          <Icon name="clock-outline" size={14} color={C.textMuted} />
          <Text style={styles.time}>{timeAgo(booking.createdAt)}</Text>
        </View>
      </View>

      {/* Pickup -> Drop-off */}
      <View style={styles.timeline}>
        <View style={styles.rail} />

        <View style={styles.stop}>
          <View style={styles.dotCol}>
            <View style={styles.dotFrom} />
          </View>
          <View style={styles.stopText}>
            <Text style={styles.eyebrow}>PICKUP</Text>
            <Text style={styles.place} numberOfLines={1}>
              {booking.pickupName || 'Pickup point'}
            </Text>
            <WalkNote meters={booking.pickupWalkM} />
          </View>
        </View>

        <View style={[styles.stop, { marginTop: SP.lg }]}>
          <View style={styles.dotCol}>
            <Icon name="map-marker" size={22} color={C.primary} />
          </View>
          <View style={styles.stopText}>
            <Text style={styles.eyebrow}>DROP-OFF</Text>
            <Text style={styles.place} numberOfLines={1}>
              {booking.dropoffName || 'Drop-off point'}
            </Text>
            <WalkNote meters={booking.dropoffWalkM} />
          </View>
        </View>
      </View>

      {/* Key facts */}
      <View style={styles.pillRow}>
        <InfoPill
          icon="seat-passenger"
          label={`${seats} seat${seats === 1 ? '' : 's'}`}
        />
        {booking.extraDistanceM > 0 ? (
          <InfoPill
            icon="map-marker-path"
            label={`+${formatDistance(booking.extraDistanceM)} · +${formatDuration(booking.extraDurationSeconds)}`}
            tone="amber"
          />
        ) : (
          <InfoPill icon="check-circle-outline" label="No detour" tone="green" />
        )}
      </View>

      {/* Why it was rejected / cancelled */}
      {reason ? (
        <View
          style={[
            styles.reasonBox,
            { backgroundColor: booking.status === 'REJECTED' ? C.dangerSoft : C.greySoft },
          ]}
        >
          <Icon
            name={booking.status === 'REJECTED' ? 'close-circle-outline' : 'cancel'}
            size={16}
            color={booking.status === 'REJECTED' ? C.danger : C.grey}
          />
          <Text style={styles.reasonText} numberOfLines={2}>
            {reason}
          </Text>
        </View>
      ) : null}

      {/* Buttons */}
      <View style={styles.buttonRow}>
        <View style={[styles.button, styles.detailsBtn]}>
          <Text style={styles.detailsText}>Details</Text>
          <Icon name="chevron-right" size={20} color={C.white} />
        </View>

        {canCancel(booking) ? (
          <Pressable
            onPress={onCancel}
            disabled={cancelDisabled}
            style={[styles.button, styles.cancelBtn, cancelDisabled && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel="Cancel booking"
          >
            <Icon name="close" size={18} color={C.danger} />
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        ) : null}
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    padding: SP.lg,
    marginBottom: SP.lg,
    borderWidth: 1,
    borderColor: C.borderSubtle,
    ...SHADOW,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  timeWrap: { flexDirection: 'row', alignItems: 'center' },
  time: { fontSize: 12, fontWeight: '600', color: C.textMuted, marginLeft: 4 },

  timeline: { marginTop: SP.xl, position: 'relative' },
  rail: { position: 'absolute', left: 11, top: 14, bottom: 20, width: 2, backgroundColor: C.line },
  stop: { flexDirection: 'row', alignItems: 'flex-start' },
  dotCol: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  dotFrom: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: C.primary,
    backgroundColor: C.surface,
  },
  stopText: { flex: 1, marginLeft: SP.sm },
  eyebrow: { color: C.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  place: { color: C.text, fontSize: 16, fontWeight: '800', marginTop: 1 },
  walkRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  walkText: { color: C.textMuted, fontSize: 12, fontWeight: '600', marginLeft: 4 },

  pillRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: SP.lg },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SP.md,
    height: 32,
    borderRadius: R.pill,
    marginRight: SP.sm,
    marginBottom: SP.sm,
    maxWidth: '100%',
  },
  pillText: { fontSize: 13, fontWeight: '700', marginLeft: 5, flexShrink: 1 },

  reasonBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: R.sm,
    padding: SP.md,
    marginBottom: SP.sm,
  },
  reasonText: { flex: 1, color: C.text, fontSize: 13, fontWeight: '600', marginLeft: SP.sm },

  buttonRow: { flexDirection: 'row', marginTop: SP.sm },
  button: {
    flex: 1,
    height: 46,
    borderRadius: R.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailsBtn: { backgroundColor: C.primary },
  detailsText: { color: C.white, fontSize: 15, fontWeight: '800', marginRight: 2 },
  cancelBtn: {
    marginLeft: SP.sm,
    borderWidth: 1.5,
    borderColor: C.danger,
    backgroundColor: C.surface,
  },
  cancelText: { color: C.danger, fontSize: 15, fontWeight: '800', marginLeft: SP.xs },
  disabled: { opacity: 0.6 },
});