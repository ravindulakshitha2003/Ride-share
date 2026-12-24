import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';

import StatusBadge from './StatusBadge';
import { SP } from './bookingUi';
import { dashboardColors as C } from '../../theme/colors';
import { formatDistance } from '../../utils/bookingFormat';

const MIN_WALK_M = 20;

// Render one journey stop, keeping the route line aligned with wrapped locations.
function RouteStop({ label, name, walkMeters, first = false }) {
  return (
    <View style={styles.stop}>
      <View style={[styles.markerColumn, first && styles.firstMarkerColumn]}>
        <View style={styles.marker}>
          <Icon name={first ? 'circle-slice-8' : 'map-marker'} size={first ? 16 : 21} color={C.primary} />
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
function RequestFact({ icon, label, tone = 'neutral' }) {
  const color = tone === 'positive' ? C.successForeground : C.textSecondary;
  const background = tone === 'positive' ? C.successSurface : C.secondary;
  return (
    <View style={[styles.fact, { backgroundColor: background }]}>
      <Icon name={icon} size={16} color={color} />
      <Text style={[styles.factText, { color }]}>{label}</Text>
    </View>
  );
}

// Share the same journey and request actions between received and passenger requests.
export default function RequestListCard({
  title, timestamp, status, statusLabel, pickup, dropoff, pickupWalkM, dropoffWalkM,
  facts, note, reason, onPress, onCancel, cancelDisabled, actionLabel = 'View details',
}) {
  return (
    <View style={styles.card}>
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
          <StatusBadge status={status} label={statusLabel} appearance="freshMobility" />
        </View>

        <View style={styles.journey}>
          <RouteStop first label="Pickup" name={pickup} walkMeters={pickupWalkM} />
          <RouteStop label="Drop-off" name={dropoff} walkMeters={dropoffWalkM} />
        </View>

        <View style={styles.facts}>
          {facts.map((fact) => <RequestFact key={fact.icon} {...fact} />)}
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
            <Text style={[styles.messageText, styles.reasonText]}>{reason}</Text>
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
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.surface,
    borderRadius: 20,
    padding: SP.md,
    marginBottom: SP.md,
    borderWidth: 1,
    borderColor: C.subtleSurface,
  },
  header: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: SP.sm, padding: SP.xs },
  identity: { flex: 1, minWidth: 120, flexDirection: 'row', alignItems: 'center', gap: SP.sm },
  identityIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.subtleSurface, alignItems: 'center', justifyContent: 'center' },
  identityCopy: { flex: 1 },
  person: { fontSize: 16, fontWeight: '700', color: C.textPrimary },
  requested: { fontSize: 12, color: C.textSecondary },
  timestamp: { fontSize: 13, color: C.textSecondary, fontWeight: '500', marginTop: 2 },
  journey: { marginTop: SP.md, padding: SP.md, backgroundColor: C.secondary, borderRadius: 14 },
  stop: { flexDirection: 'row', alignItems: 'flex-start', gap: SP.md },
  markerColumn: { width: 24, alignItems: 'center' },
  firstMarkerColumn: { alignSelf: 'stretch' },
  marker: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  rail: { width: 2, flex: 1, backgroundColor: C.primary, opacity: 0.3 },
  stopCopy: { flex: 1 },
  firstStopCopy: { paddingBottom: SP.md },
  stopLabel: { fontSize: 12, color: C.textSecondary, fontWeight: '500' },
  place: { fontSize: 15, color: C.textPrimary, fontWeight: '700', marginTop: 2 },
  walk: { flexDirection: 'row', alignItems: 'center', gap: SP.xs, marginTop: SP.xs },
  walkText: { fontSize: 12, color: C.textSecondary, flexShrink: 1 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm, marginTop: SP.md },
  fact: { flexDirection: 'row', alignItems: 'center', gap: SP.xs, paddingVertical: SP.xs, paddingHorizontal: SP.sm, borderRadius: 8, minHeight: 30, maxWidth: '100%' },
  factText: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  message: { flexDirection: 'row', alignItems: 'flex-start', gap: SP.sm, padding: SP.md, marginTop: SP.md, borderRadius: 12, backgroundColor: C.subtleSurface },
  messageText: { flex: 1, fontSize: 13, color: C.textSecondary },
  reason: { backgroundColor: C.dangerSurface },
  reasonText: { color: C.dangerForeground },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm, marginTop: SP.md, paddingTop: SP.md, borderTopWidth: 1, borderTopColor: C.subtleSurface },
  button: { flex: 1, minWidth: 112, minHeight: 48, padding: SP.sm, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: SP.xs },
  detailsButton: { backgroundColor: C.primary },
  detailsText: { fontSize: 14, fontWeight: '700', color: C.surface, flexShrink: 1 },
  cancelButton: { backgroundColor: C.dangerSurface },
  cancelText: { fontSize: 14, fontWeight: '700', color: C.dangerForeground, flexShrink: 1 },
  pressed: { transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.5 },
});
