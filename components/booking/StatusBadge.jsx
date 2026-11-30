// =============================================================================
// StatusBadge - small coloured pill showing a booking status.
// Usage: <StatusBadge status="PENDING" />
// =============================================================================

import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';

import { colors as C } from '../../theme/colors';

// Same names as the backend's BookingStatus. All colors come from theme/colors.js.
export const STATUS_STYLE = {
  PENDING: { bg: C.warningSoft, fg: C.amber, icon: 'clock-outline', label: 'Pending' },
  CONFIRMED: { bg: C.successSoft, fg: C.success, icon: 'check-circle-outline', label: 'Confirmed' },
  REJECTED: { bg: C.dangerSoft, fg: C.danger, icon: 'close-circle-outline', label: 'Rejected' },
  CANCELLED: { bg: C.greySoft, fg: C.grey, icon: 'cancel', label: 'Cancelled' },
  COMPLETED: { bg: C.infoSoft, fg: C.info, icon: 'flag-checkered', label: 'Completed' },
};

export default function StatusBadge({ status }) {
  const style = STATUS_STYLE[status] ?? STATUS_STYLE.CANCELLED;

  return (
    <View style={[styles.badge, { backgroundColor: style.bg }]}>
      <Icon name={style.icon} size={14} color={style.fg} />
      <Text style={[styles.text, { color: style.fg }]}>{style.label}</Text>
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
  text: { fontSize: 12, fontWeight: '800', marginLeft: 5 },
});