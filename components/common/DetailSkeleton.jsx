import React from 'react';
import { StyleSheet, View } from 'react-native';

import { dashboardColors as colors } from '../../theme/colors';
import { SkelBox } from '../ui';

export default function DetailSkeleton() {
  return (
    <View style={styles.container} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* Driver/Vehicle Card Skeleton */}
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <SkelBox color={colors.subtleSurface} width={48} height={48} radius={24} />
          <View style={{ marginLeft: 14, flex: 1 }}>
            <SkelBox color={colors.subtleSurface} width="60%" height={16} radius={6} />
            <SkelBox color={colors.subtleSurface} width="35%" height={12} radius={4} style={{ marginTop: 6 }} />
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.row}>
          <SkelBox color={colors.subtleSurface} width="45%" height={14} radius={6} />
          <SkelBox color={colors.subtleSurface} width="35%" height={14} radius={6} />
        </View>
        <View style={[styles.row, { marginTop: 10 }]}>
          <SkelBox color={colors.subtleSurface} width="40%" height={14} radius={6} />
          <SkelBox color={colors.subtleSurface} width="30%" height={14} radius={6} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 14,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
