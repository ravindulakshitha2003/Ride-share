// =============================================================================
// StatusBadge - small coloured pill showing a booking status.
// Usage: <StatusBadge status="PENDING" />
// =============================================================================

import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';

import { colors as C, dashboardColors as F, freshMobility } from '../../theme/colors';

// Same names as the backend's BookingStatus. All colors come from theme/colors.js.
export const STATUS_STYLE = {
  PENDING: { bg: C.warningSoft, fg: C.amber, icon: 'clock-outline', label: 'Pending' },
  CONFIRMED: { bg: C.successSoft, fg: C.success, icon: 'check-circle-outline', label: 'Confirmed' },
  REJECTED: { bg: C.dangerSoft, fg: C.danger, icon: 'close-circle-outline', label: 'Rejected' },
  CANCELLED: { bg: C.greySoft, fg: C.grey, icon: 'cancel', label: 'Cancelled' },
  COMPLETED: { bg: C.infoSoft, fg: C.info, icon: 'flag-checkered', label: 'Completed' },
};

export const FRESH_STATUS_STYLE = {
  PENDING: { ...STATUS_STYLE.PENDING, bg: freshMobility.warningSurface, fg: freshMobility.warningForeground },
  CONFIRMED: { ...STATUS_STYLE.CONFIRMED, bg: F.successSurface, fg: F.successForeground, icon: 'check-circle' },
  REJECTED: { ...STATUS_STYLE.REJECTED, bg: F.dangerSurface, fg: F.dangerForeground, icon: 'close-circle' },
  CANCELLED: { ...STATUS_STYLE.CANCELLED, bg: F.dangerSurface, fg: F.dangerForeground },
  COMPLETED: { ...STATUS_STYLE.COMPLETED, bg: F.successSurface, fg: F.successForeground },
};

// Display the actual booking status using the selected palette and optional role-specific label.
export default function StatusBadge({ status, appearance, label, outlined = false }) {
  const fresh = appearance === 'freshMobility';
  const style = fresh
    ? FRESH_STATUS_STYLE[String(status || '').toUpperCase()] ?? {
        bg: F.subtleSurface, fg: F.textSecondary, icon: 'information-outline', label: 'Unknown',
      }
    : STATUS_STYLE[status] ?? STATUS_STYLE.CANCELLED;

  return (
    <View style={[styles.badge, fresh && styles.freshBadge, outlined ? { backgroundColor: F.surface, borderWidth: 1.5, borderColor: style.fg } : { backgroundColor: style.bg }]}>
      <Icon name={style.icon} size={outlined ? 18 : 14} color={style.fg} accessible={false} />
      <Text style={[styles.text, { color: style.fg }]}>{label ?? style.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 28,
    borderRadius: 999,
  },
  freshBadge: { height: 'auto', minHeight: 28, paddingVertical: 5, flexShrink: 1 },
  text: { flexShrink: 1, fontSize: 12, fontWeight: '800', marginLeft: 5 },
});
