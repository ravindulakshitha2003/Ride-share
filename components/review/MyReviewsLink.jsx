// components/review/MyReviewsLink.jsx
// =============================================================================
// Tappable card for the Profile page that opens "Ratings & reviews".
// Usage (anywhere in a screen):  <MyReviewsLink />
// =============================================================================

import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';

import { dashboardColors as C } from '../../theme/colors';
import { PressScale, R, SHADOW, SP } from './reviewUi';

export default function MyReviewsLink({ style }) {
  const router = useRouter();

  return (
    <PressScale onPress={() => router.push('/reviews')} style={[styles.card, style]} label="Open ratings and reviews">
      {/* Star icon tile */}
      <View style={styles.tile}>
        <Icon name="star-circle-outline" size={24} color={C.primary} />
      </View>

      {/* Title + hint */}
      <View style={styles.flex}>
        <Text style={styles.title}>Ratings & reviews</Text>
        <Text style={styles.sub}>See what co-travellers say about you</Text>
      </View>

      <Icon name="chevron-right" size={24} color={C.textMuted} />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderRadius: R.lg,
    padding: SP.lg,
    // Space above (the profile info card has no bottom margin).
    marginTop: SP.xl,
    borderWidth: 1,
    borderColor: C.borderSubtle,
    ...SHADOW,
  },
  tile: {
    width: 44,
    height: 44,
    borderRadius: R.sm,
    backgroundColor: C.tint,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SP.md,
  },
  title: { fontSize: 16, fontWeight: '800', color: C.textPrimary },
  sub: { fontSize: 13, color: C.textSecondary, marginTop: 2 },
});
