// components/review/ReviewStatusBadge.jsx
// =============================================================================
// Small pill showing a review's status (the `status` column).
// Usage: <ReviewStatusBadge status="HIDDEN" />
// =============================================================================

import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';

import { dashboardColors as C } from '../../theme/colors';

// Look for each backend status. Unknown statuses fall back to "grey".
export const REVIEW_STATUS_STYLE = {
  ACTIVE: { bg: C.successSoft, fg: C.success, icon: 'check-circle-outline', label: 'Published' },
  HIDDEN: { bg: C.greySoft, fg: C.grey, icon: 'eye-off-outline', label: 'Hidden' },
  FLAGGED: { bg: C.warningSoft, fg: C.amber, icon: 'flag-outline', label: 'Under review' },
  REMOVED: { bg: C.dangerSoft, fg: C.danger, icon: 'close-circle-outline', label: 'Removed' },
};

export default function ReviewStatusBadge({ status }) {
  const s = REVIEW_STATUS_STYLE[status] ?? {
    bg: C.greySoft,
    fg: C.grey,
    icon: 'information-outline',
    label: String(status ?? 'Unknown').toLowerCase(),
  };

  return (
    <View style={[styles.badge, { backgroundColor: s.bg }]} accessibilityLabel={`Status: ${s.label}`}>
      <Icon name={s.icon} size={14} color={s.fg} />
      <Text style={[styles.text, { color: s.fg }]}>{s.label}</Text>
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
