// components/review/RatingSummaryCard.jsx
// =============================================================================
// Average rating + total + a bar for each star (5 to 1).
// Usage: <RatingSummaryCard summary={{ average, count, breakdown }} />
//        <RatingSummaryCardSkeleton />
// =============================================================================

import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';

import { dashboardColors as C } from '../../theme/colors';
import { Card, ShimmerCard, SkelBox, SP, StarRow } from './reviewUi';

export default function RatingSummaryCard({ summary }) {
  if (!summary) return null;
  const { average, count, breakdown } = summary;
  // Avoid dividing by zero when there are no reviews yet.
  const max = Math.max(1, ...Object.values(breakdown));

  return (
    <Card style={styles.card}>
      {/* Left: big average */}
      <View style={styles.left} accessibilityLabel={`Average ${average.toFixed(1)} from ${count} reviews`}>
        <Text style={styles.average}>{count ? average.toFixed(1) : '–'}</Text>
        <StarRow rating={average} size={15} />
        <Text style={styles.count}>
          {count} review{count === 1 ? '' : 's'}
        </Text>
      </View>

      {/* Right: bars from 5 down to 1 */}
      <View style={styles.right}>
        {[5, 4, 3, 2, 1].map((star) => {
          const n = breakdown[star] ?? 0;
          return (
            <View key={star} style={styles.barRow}>
              <Text style={styles.barLabel}>{star}</Text>
              <Icon name="star" size={12} color={C.star} />
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${(n / max) * 100}%` }]} />
              </View>
              <Text style={styles.barCount}>{n}</Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

/* ---------- Skeleton with the same size ---------- */
export function RatingSummaryCardSkeleton() {
  return (
    <ShimmerCard style={styles.card}>
      <View style={styles.left}>
        <SkelBox width={64} height={40} radius={8} strong />
        <SkelBox width={86} height={14} radius={6} style={{ marginTop: SP.sm }} />
        <SkelBox width={60} height={12} radius={6} style={{ marginTop: SP.sm }} />
      </View>
      <View style={styles.right}>
        {[0, 1, 2, 3, 4].map((i) => (
          <SkelBox key={i} width="100%" height={8} radius={4} style={{ marginVertical: 5 }} />
        ))}
      </View>
    </ShimmerCard>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center' },
  left: { width: 110, alignItems: 'center', marginRight: SP.lg },
  average: { fontSize: 40, fontWeight: '800', color: C.textPrimary, marginBottom: SP.xs },
  count: { fontSize: 12, color: C.textMuted, marginTop: SP.xs },
  right: { flex: 1 },
  barRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 2 },
  barLabel: { width: 12, fontSize: 12, fontWeight: '800', color: C.textSecondary },
  track: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.greySoft,
    marginHorizontal: SP.sm,
    overflow: 'hidden',
  },
  fill: { height: 8, borderRadius: 4, backgroundColor: C.primary },
  barCount: { width: 22, fontSize: 12, color: C.textMuted, textAlign: 'right' },
});
