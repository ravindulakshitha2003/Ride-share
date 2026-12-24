import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import StatusBadge from './StatusBadge';
import { SP, withAlpha } from './bookingUi';
import { withFont } from '../ride/rideDesign';
import { dashboardColors as C, freshMobility } from '../../theme/colors';
import { formatDistance } from '../../utils/bookingFormat';

const MIN_WALK_M = 20;

// Render one journey stop, keeping the route line aligned with wrapped locations.
function RouteStop({ label, name, walkMeters, first = false, styles }) {
  return (
    <View style={styles.stop}>
      <View style={[styles.markerColumn, first && styles.firstMarkerColumn]}>
        <View style={[styles.marker, !first && styles.destinationMarker]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Icon name={first ? 'circle-slice-8' : 'map-marker'} size={first ? 16 : 18} color={first ? C.primary : C.textPrimary} />
        </View>
        {first && <View style={styles.rail} />}
      </View>
      <View style={[styles.stopCopy, first && styles.firstStopCopy]}>
        <Text style={styles.stopLabel}>{label}</Text>
        <Text style={styles.place}>{name}</Text>
        {walkMeters >= MIN_WALK_M && (
          <View style={styles.walk}>
            <Icon name="walk" size={14} color={C.textSecondary} />
            <Text style={styles.walkText}>{formatDistance(walkMeters)} walk</Text>
          </View>
        )}
      </View>
    </View>
  );
}

// Display a request fact with the semantic color appropriate to its value.
function RequestFact({ icon, label, tone = 'neutral', styles }) {
  const positive = tone === 'positive';
  const accent = icon === 'seat-passenger';
  const color = positive ? C.successForeground : accent ? freshMobility.warningForeground : C.textPrimary;
  const iconColor = positive || accent ? color : C.primary;
  const background = positive ? C.successSurface : accent ? freshMobility.warningSurface : C.secondary;
  return (
    <View style={[styles.fact, { backgroundColor: background }]}>
      <Icon name={icon} size={16} color={iconColor} />
      <Text style={[styles.factText, { color }]}>{label}</Text>
    </View>
  );
}

// Share the same journey and request actions between received and passenger requests.
export default function RequestListCard({
  title, timestamp, status, statusLabel, pickup, dropoff, pickupWalkM, dropoffWalkM,
  facts, note, reason, onPress, onCancel, cancelDisabled, actionLabel = 'View details', fontsReady,
}) {
  const styles = fontsReady ? outfitStyles : systemStyles;
  const pending = status === 'PENDING';
  return (
    <LinearGradient
      colors={[withAlpha(C.primary, pending ? 0.18 : 0.09), C.surface, withAlpha(freshMobility.accent, pending ? 0.25 : 0.16)]}
      start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={styles.card}
    >
      <Pressable onPress={onPress} accessible={false}>
        <View style={styles.header}>
          <View style={styles.identity}>
            <View style={styles.identityIcon}>
              <Icon name={title ? 'account-outline' : 'ticket-outline'} size={22} color={C.primary} />
            </View>
            <View style={styles.identityCopy}>
              {title ? <Text style={styles.person}>{title}</Text> : <Text style={styles.requested}>Requested</Text>}
              <Text style={styles.timestamp}>{timestamp}</Text>
            </View>
          </View>
          <StatusBadge status={status} label={statusLabel ?? (status === 'CONFIRMED' ? 'Accepted' : undefined)} appearance="freshMobility" outlined />
        </View>

        <View style={styles.journey}>
          <RouteStop first label="Pickup" name={pickup} walkMeters={pickupWalkM} styles={styles} />
          <RouteStop label="Drop-off" name={dropoff} walkMeters={dropoffWalkM} styles={styles} />
        </View>

        <View style={styles.facts}>
          {facts.map((fact) => <RequestFact key={fact.icon} {...fact} styles={styles} />)}
        </View>

        {!!note && (
          <View style={styles.message}>
            <Icon name="message-text-outline" size={18} color={C.textSecondary} />
            <Text style={styles.messageText}>{note}</Text>
          </View>
        )}
        {!!reason && (
          <View style={[styles.message, styles.reason]}>
            <Icon name="alert-circle-outline" size={18} color={C.dangerForeground} />
            <View style={styles.reasonCopy}>
              <Text style={styles.reasonTitle}>{status === 'CANCELLED' ? 'Cancellation reason' : status === 'REJECTED' ? 'Rejection reason' : 'Reason'}</Text>
              <Text style={styles.reasonText}>{reason}</Text>
            </View>
          </View>
        )}
      </Pressable>

      <View style={styles.actions}>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${actionLabel}, ${title ? title + ", " : ""}${pickup} to ${dropoff}`}
          style={({ pressed }) => [styles.button, styles.detailsButton, pressed && styles.pressed]}
        >
          <Text style={styles.detailsText}>{actionLabel}</Text>
          <Icon name="arrow-right" size={18} color={C.surface} />
        </Pressable>
        {!!onCancel && (
          <Pressable
            onPress={onCancel}
            disabled={cancelDisabled}
            accessibilityRole="button"
            accessibilityLabel={`Cancel booking from ${pickup} to ${dropoff}`}
            accessibilityState={{ disabled: !!cancelDisabled }}
            style={({ pressed }) => [
              styles.button, styles.cancelButton, pressed && styles.pressed,
              cancelDisabled && styles.disabled,
            ]}
          >
            <Icon name="close-circle-outline" size={18} color={C.dangerForeground} />
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        )}
      </View>
    </LinearGradient>
  );
}

const cardStyles = {
  card: {
    backgroundColor: C.surface,
    borderRadius: 20,
    padding: SP.md,
    marginBottom: SP.md,
    overflow: 'hidden',
  },
  header: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: SP.sm, padding: SP.xs },
  identity: { flex: 1, minWidth: 120, flexDirection: 'row', alignItems: 'center', gap: SP.sm },
  identityIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  identityCopy: { flex: 1, minWidth: 0 },
  person: { fontSize: 19, fontWeight: '700', color: C.textPrimary },
  requested: { fontSize: 15, fontWeight: '700', color: C.textPrimary },
  timestamp: { fontSize: 14, color: C.textSecondary, fontWeight: '400', marginTop: 2 },
  journey: { marginTop: SP.md, paddingHorizontal: SP.xs },
  stop: { flexDirection: 'row', alignItems: 'flex-start', gap: SP.md },
  markerColumn: { width: 24, alignItems: 'center' },
  firstMarkerColumn: { alignSelf: 'stretch' },
  marker: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  destinationMarker: { borderRadius: 12, backgroundColor: freshMobility.accent },
  rail: { width: 2, flex: 1, backgroundColor: C.primary, opacity: 0.3 },
  stopCopy: { flex: 1, minWidth: 0 },
  firstStopCopy: { paddingBottom: SP.sm },
  stopLabel: { fontSize: 12, color: C.textSecondary, fontWeight: '600' },
  place: { fontSize: 17, color: C.textPrimary, fontWeight: '700', marginTop: 2 },
  walk: { flexDirection: 'row', alignItems: 'center', gap: SP.xs, marginTop: SP.xs },
  walkText: { fontSize: 12, color: C.textSecondary, flexShrink: 1 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm, marginTop: SP.sm },
  fact: { flexDirection: 'row', alignItems: 'center', gap: SP.xs, paddingVertical: SP.xs, paddingHorizontal: SP.sm, borderRadius: 8, minHeight: 30, maxWidth: '100%' },
  factText: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  message: { flexDirection: 'row', alignItems: 'flex-start', gap: SP.sm, padding: SP.sm, marginTop: SP.sm, borderRadius: 12, backgroundColor: C.surface },
  messageText: { flex: 1, fontSize: 15, color: C.textSecondary },
  reason: { backgroundColor: C.surface, padding: SP.md },
  reasonCopy: { flex: 1, minWidth: 0, gap: SP.xs },
  reasonTitle: { color: C.dangerForeground, fontSize: 16, fontWeight: '800' },
  reasonText: { color: C.dangerForeground, fontSize: 15, fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm, marginTop: SP.sm },
  button: { flexGrow: 1, flexBasis: 112, minHeight: 44, padding: SP.sm, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: SP.xs },
  detailsButton: { backgroundColor: C.primary, minHeight: 48 },
  detailsText: { fontSize: 16, fontWeight: '800', color: C.surface, flexShrink: 1 },
  cancelButton: { backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.dangerForeground, minHeight: 48 },
  cancelText: { fontSize: 16, fontWeight: '800', color: C.dangerForeground, flexShrink: 1 },
  pressed: { transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.5 },
};

const systemStyles = StyleSheet.create(cardStyles);
const outfitStyles = StyleSheet.create(withFont(cardStyles));
