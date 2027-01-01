// =============================================================================
// RequestCard - one card in the Incoming Requests list.
// Shows only what the driver needs to decide quickly:
// status, time, pickup -> drop-off (+ walking distance), seats, detour, note.
// Everything else lives on the full details page ("View details").
// =============================================================================

import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';

import StatusBadge from './StatusBadge';
import PassengerSummary from './PassengerSummary';
import { PressScale, R, SHADOW, SP } from './bookingUi';
import { dashboardColors as C } from '../../theme/colors';
import { formatDistance, formatDuration, timeAgo } from '../../utils/bookingFormat';

// Hide tiny walks (e.g. 2 m) - they are just noise.
const MIN_WALK_M = 20;

function InfoPill({ icon, label, tone = 'violet' }) {
  const tones = {
    violet: { bg: C.tint, fg: C.primary },
    green: { bg: C.successSoft, fg: C.success },
    amber: { bg: C.warningSoft, fg: C.amber },
    grey: { bg: C.greySoft, fg: C.grey },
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

// Show unknown walking distances while suppressing negligible known walks.
function WalkNote({ meters }) {
  if (meters != null && !(meters >= MIN_WALK_M)) return null;
  return (
    <View style={styles.walkRow}>
      <Icon name="walk" size={14} color={C.textMuted} />
      <Text style={styles.walkText}>{meters == null ? "Walking distance unavailable" : `${formatDistance(meters)} walk`}</Text>
    </View>
  );
}

// Summarize a single booking and open its full details by ID.
export default function RequestCard({ request, onPress }) {
  const { pickup, dropoff, requestedSeats, detour, createdAt, status, note } = request;

  const pickupWalk = pickup?.walkDistanceM ?? null;
  const dropoffWalk = dropoff?.walkDistanceM ?? null;
  const seats = Number(requestedSeats) || 0;
  const extraDistance = detour?.extraDistanceM ?? null;
  const extraDuration = detour?.extraDurationSeconds ?? null;

  return (
    <PressScale
      onPress={onPress}
      style={styles.card}
      label={`Ride request from ${pickup?.name} to ${dropoff?.name}. Opens details.`}
    >
      {/* Status + time */}
      <View style={styles.headerRow}>
        <StatusBadge status={status} appearance="freshMobility" />
        <View style={styles.timeWrap}>
          <Icon name="clock-outline" size={14} color={C.textMuted} />
          <Text style={styles.time}>{timeAgo(createdAt)}</Text>
        </View>
      </View>

      <PassengerSummary passenger={request.passenger} />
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
              {pickup?.name || 'Pickup point'}
            </Text>
            <WalkNote meters={pickupWalk} />
          </View>
        </View>

        <View style={[styles.stop, { marginTop: SP.lg }]}>
          <View style={styles.dotCol}>
            <Icon name="map-marker" size={22} color={C.primary} />
          </View>
          <View style={styles.stopText}>
            <Text style={styles.eyebrow}>DROP-OFF</Text>
            <Text style={styles.place} numberOfLines={1}>
              {dropoff?.name || 'Drop-off point'}
            </Text>
            <WalkNote meters={dropoffWalk} />
          </View>
        </View>
      </View>

      {/* Key facts */}
      <View style={styles.pillRow}>
        <InfoPill
          icon="seat-passenger"
          label={`${seats} seat${seats === 1 ? '' : 's'}`}
          tone="violet"
        />
        {extraDistance > 0 ? (
          <InfoPill
            icon="map-marker-path"
            label={`+${formatDistance(extraDistance)} · +${formatDuration(extraDuration)}`}
            tone="amber"
          />
        ) : (
          <InfoPill icon="map-marker-path" label={extraDistance === 0 && extraDuration === 0 ? "No detour" : "Detour unavailable"} tone={extraDistance === 0 && extraDuration === 0 ? "green" : "grey"} />
        )}
        <InfoPill icon="cash" label={request.fare ? `${request.fare.currency} ${request.fare.total}` : "Fare unavailable"} tone="grey" />
        {note ? <InfoPill icon="message-text-outline" label="Has note" tone="grey" /> : null}
      </View>

      {/* More details button */}
      <View style={styles.button}>
        <Text style={styles.buttonText}>View details</Text>
        <Icon name="chevron-right" size={20} color={C.white} />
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
  rail: {
    position: 'absolute',
    left: 11,
    top: 14,
    bottom: 20,
    width: 2,
    backgroundColor: C.line,
  },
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

  button: {
    marginTop: SP.sm,
    height: 46,
    borderRadius: R.md,
    backgroundColor: C.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { color: C.white, fontSize: 15, fontWeight: '800', marginRight: 2 },
});
