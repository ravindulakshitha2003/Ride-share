// components/review/RateTripBar.jsx
// =============================================================================
// Bottom action bar with a "Rate this trip" button.
// Put it on a booking details screen and show it only for COMPLETED bookings:
// //
// //  {booking.status === 'COMPLETED' ? (
//   <RateTripBar
//     bookingId={booking.bookingId ?? bookingId}
//     passengerId={booking.passengerId}
//     driverId={booking.driverId}
//   />
// ) : null}
//
// It opens the write-review page. If the user already reviewed this trip,
// that page opens in edit mode automatically, so one button covers both.
// =============================================================================

import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors as C } from '../../theme/colors';
import { MAX_W, PressScale, R, SHADOW, SP } from './reviewUi';

export default function RateTripBar({ bookingId }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  if (!bookingId) return null;

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom + SP.lg }]}>
      <View style={styles.inner}>
        <PressScale
          onPress={() => router.push({ pathname: '/write-review', params: { bookingId: String(bookingId) } })}
          style={styles.button}
          label="Rate this trip"
        >
          <Icon name="star-outline" size={20} color={C.white} />
          <Text style={styles.text}>Rate this trip</Text>
        </PressScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingTop: SP.lg,
    backgroundColor: C.surface,
    borderTopLeftRadius: R.lg,
    borderTopRightRadius: R.lg,
    borderTopWidth: 1,
    borderTopColor: C.borderSubtle,
    ...SHADOW,
  },
  inner: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: SP.lg },
  button: {
    height: 50,
    borderRadius: R.md,
    backgroundColor: C.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { color: C.white, fontSize: 15, fontWeight: '800', marginLeft: SP.sm },
});
