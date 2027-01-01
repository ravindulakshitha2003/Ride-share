import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { bookRideSeat } from '../api/bookingApi';
import { MAX_W, R, SP, withAlpha } from '../components/ui';
import { BackgroundCircles, useAppFonts, withFont } from '../components/ride/rideDesign';
import { dashboardColors as C, freshMobility } from '../theme/colors';
import { useToast } from '../context/ToastContext';

// Display the quoted amount without rounding away cents.
function formatCurrency(amount, currency = 'Rs') {
  if (amount == null || !Number.isFinite(Number(amount))) return 'Fare unavailable';
  return `${currency} ${Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDistance(meters) {
  const m = Number(meters);
  if (!Number.isFinite(m) || m <= 0) return '';
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

function estimateWalkTime(meters) {
  const m = Number(meters);
  if (!m || m <= 0) return '';
  return `${Math.ceil(m / 80)} min walk`;
}

// Read coordinates from the search or selected GeoJSON match.
function extractCoords(source) {
  if (!source) return null;
  if (source.geometry) return extractCoords(source.geometry);
  if (source.coordinates && Array.isArray(source.coordinates) && source.coordinates[0] != null && source.coordinates[1] != null) {
    return { longitude: Number(source.coordinates[0]), latitude: Number(source.coordinates[1]) };
  }
  if (source.latitude != null && source.longitude != null) {
    return { latitude: Number(source.latitude), longitude: Number(source.longitude) };
  }
  if (source.lat != null && source.lng != null) {
    return { latitude: Number(source.lat), longitude: Number(source.lng) };
  }
  return null;
}

// Use the selected point name when available, otherwise label the actual coordinates.
function namedPoint(source) {
  const point = extractCoords(source);
  if (!point || !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude) ||
      Math.abs(point.latitude) > 90 || Math.abs(point.longitude) > 180) return null;
  return { ...point, name: source.name || source.label || `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}` };
}

function formatBookingDate(value) {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dateOnly ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
    ...(dateOnly ? {} : { hour: 'numeric', minute: '2-digit' }),
  });
}

// Draw a location on the trip timeline and leave the place name free to wrap.
function JourneyPoint({ label, place, destination, styles }) {
  return (
    <View style={styles.point}>
      <View style={styles.rail} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {!destination && <View style={styles.railLine} />}
        <View style={[styles.pointMarker, destination && styles.destinationMarker]}>
          <Ionicons name={destination ? 'location' : 'radio-button-on'} size={17} color={destination ? C.textPrimary : C.primary} />
        </View>
      </View>
      <View style={styles.pointCopy}>
        <Text style={styles.caption}>{label}</Text>
        <Text style={styles.pointName}>{place}</Text>
      </View>
    </View>
  );
}

// Pair each travel distance with its label and route color.
function TransferStep({ icon, title, detail, accent, styles }) {
  return (
    <View style={styles.transferStep}>
      <View style={styles.stepLabel}>
        <View style={[styles.travelIcon, accent && styles.accentTravelIcon]}>
          <Ionicons name={icon} size={17} color={accent ? freshMobility.warningForeground : C.primaryDark} />
        </View>
        <Text style={styles.stepTitle}>{title}</Text>
      </View>
      <Text style={styles.stepDetail}>{detail}</Text>
    </View>
  );
}

/* =======================================================
   BOOKING CONFIRMATION SCREEN (P2)
======================================================= */
// Confirm and submit the exact passenger journey and fare.
export default function BookingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const { showToast } = useToast();
  const styles = useAppFonts() ? outfitStyles : systemStyles;

  // 1. Parse ride passed from ride-details.jsx
  const ride = useMemo(() => {
    try {
      if (!params.ride) return {};
      const raw = Array.isArray(params.ride) ? params.ride[0] : params.ride;
      return typeof raw === 'string' ? JSON.parse(raw) : raw || {};
    } catch (err) {
      console.error('Failed to parse ride parameters:', err);
      return {};
    }
  }, [params.ride]);

  const availableSeats = Number(ride.available_seats ?? ride.availableSeats ?? ride.seatsFree ?? 0);
  const maxAvailableSeats = Number.isFinite(availableSeats) ? Math.min(8, Math.max(0, availableSeats)) : 0;
  const [selectedSeats, setSelectedSeats] = useState(Math.max(1, Math.min(maxAvailableSeats, Number(ride.requestedSeats) || 1)));
  const [isBooking, setIsBooking] = useState(false);
  const [note, setNote] = useState('');
  const [revisedFare, setRevisedFare] = useState(null);
  const submission = useRef(false);

  const driver = ride.driver ;
  const pricePerSeat = Number(revisedFare?.perSeat ?? ride.price_per_seat ?? ride.pricePerSeat ?? NaN);
  const totalPrice = pricePerSeat * selectedSeats;
  const currency = revisedFare?.currency ?? ride.currency ?? 'LKR';

  const passengerOrigin = useMemo(() => namedPoint(ride.searchPickup || ride.passengerJourney?.origin), [ride]);
  const passengerDestination = useMemo(() => namedPoint(ride.searchDropoff || ride.passengerJourney?.destination), [ride]);
  const pickupPoint = useMemo(() => namedPoint(ride.suggested_pickup || ride.suggestedPickup), [ride]);
  const dropoffPoint = useMemo(() => namedPoint(ride.suggested_dropoff || ride.suggestedDropoff), [ride]);
  const departureDate = ride.departure_at || ride.departureAt || ride.date || 'Upcoming Trip';

  // Keep requested seats within the current ride availability.
  const handleSeatChange = useCallback(
    (delta) => {
      setSelectedSeats((current) => {
        const next = current + delta;
        if (next < 1) return 1;
        if (next > maxAvailableSeats) return maxAvailableSeats;
        return next;
      });
    },
    [maxAvailableSeats]
  );

  // Validate all four points before opening the submission confirmation.
  const handleConfirmBooking = useCallback(async () => {
    if (submission.current || isBooking) return;
    const routeId = ride.route_id || ride.id;
    if (!routeId || !passengerOrigin || !passengerDestination || !pickupPoint || !dropoffPoint || !Number.isFinite(pricePerSeat) || pricePerSeat <= 0 || selectedSeats > maxAvailableSeats) {
      showToast({
        type: 'error',
        title: 'Invalid Route',
        message: 'Check the selected journey, meeting points, seat availability and fare. Please go back and select a valid match.',
      });
      return;
    }

    Alert.alert(
      'Confirm Booking Request',
      `Submit request for ${selectedSeats} seat${selectedSeats > 1 ? 's' : ''} (${formatCurrency(
        totalPrice,
        currency
      )}) to the driver?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Submit Request',
          onPress: async () => {
            if (submission.current) return;
            submission.current = true;
            setIsBooking(true);
            try {
              await bookRideSeat({
                routeId, seats: selectedSeats, driver,
                passengerOrigin, passengerDestination, pickupPoint, dropoffPoint,
                pickupWalkDistanceM: ride.pickup_distance_meters ?? ride.pickupDistanceMeters,
                dropoffWalkDistanceM: ride.dropoff_distance_meters ?? ride.dropoffDistanceMeters,
                pickupMode: ride.pickupMode ?? 'WALK_TO_ROUTE',
                dropoffMode: ride.dropoffMode ?? 'WALK_TO_ROUTE',
                extraDistanceM: ride.extraDistanceM,
                extraDurationSeconds: ride.extraDurationSeconds,
                note, requestedTravel: ride.requestedTravel,
                expectedFare: { perSeat: pricePerSeat.toFixed(2), currency },
              });

              showToast({
                type: 'success',
                title: 'Request Sent! 🎉',
                message: 'Your seat request was submitted to the driver.',
                duration: 4000,
              });

              Alert.alert(
                'Request Sent! 🎉',
                'Your seat request was submitted. The driver will review and accept it shortly.',
                [
                  {
                    text: 'View Search',
                    onPress: () => router.replace('/(dashbord)/resultsScreen'),
                  },
                ]
              );
            } catch (err) {
              if (err.code === 'FARE_CHANGED' && err.response?.data?.data?.fare) {
                setRevisedFare(err.response.data.data.fare);
                Alert.alert('Fare changed', 'Review the updated fare before submitting again.');
                return;
              }
              showToast({
                type: 'error',
                title: 'Booking Request Failed',
                message: err.message || 'Could not complete your request.',
              });
              Alert.alert('Booking Request Failed', err.message || 'Could not complete your request.');
            } finally {
              submission.current = false;
              setIsBooking(false);
            }
          },
        },
      ]
    );
  }, [ride, selectedSeats, totalPrice, currency, pricePerSeat, maxAvailableSeats, driver, passengerOrigin, passengerDestination, pickupPoint, dropoffPoint, note, router, isBooking, showToast]);

  const seatLabel = `${selectedSeats} ${selectedSeats === 1 ? 'seat' : 'seats'}`;
  const estimatedFare = formatCurrency(totalPrice, currency);
  const pickupDistance = ride.pickup_distance_meters ?? ride.pickupDistanceMeters;
  const rideDistance = ride.ride_distance_meters ?? ride.rideDistanceMeters;
  const dropoffDistance = ride.dropoff_distance_meters ?? ride.dropoffDistanceMeters;
  const pickup = formatDistance(pickupDistance);
  const journey = formatDistance(rideDistance);
  const dropoff = formatDistance(dropoffDistance);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <BackgroundCircles />
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.backButton}
          accessibilityRole="button" accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={22} color={C.primary} />
        </Pressable>
        <Text style={styles.topBarTitle} accessibilityRole="header">Confirm booking</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      >
        <LinearGradient
          colors={[withAlpha(C.primary, 0.16), C.surface]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.journeyHeader}
        >
          <Ionicons name="calendar-outline" size={21} color={C.primaryDark} />
          <View style={styles.grow}>
            <Text style={styles.caption}>Departure</Text>
            <Text style={styles.date}>{formatBookingDate(departureDate)}</Text>
            {ride.durationMin ? (
              <Text style={styles.caption}>{ride.durationMin} min travel time</Text>
            ) : null}
          </View>
        </LinearGradient>

        <View style={styles.routePoints}>
          <JourneyPoint label="Passenger origin" place={passengerOrigin?.name || 'Unavailable'} styles={styles} />
          <JourneyPoint label="Pickup" place={pickupPoint?.name || 'Unavailable'} styles={styles} />
          <JourneyPoint label="Drop-off" place={dropoffPoint?.name || 'Unavailable'} styles={styles} />
          <JourneyPoint label="Passenger destination" place={passengerDestination?.name || 'Unavailable'} destination styles={styles} />
          <Text style={styles.caption}>Driver route: {ride.origin_name || ride.from} to {ride.destination_name || ride.to}</Text>
        </View>

        <LinearGradient
          colors={[withAlpha(freshMobility.accent, 0.20), C.surface]}
          start={{ x: 1, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.travelDetails}
        >
          <TransferStep
            icon="walk-outline"
            title="Walk to pickup"
            detail={pickup ? `${pickup} · ${estimateWalkTime(pickupDistance)}` : 'Distance unavailable'}
            styles={styles}
          />
          <TransferStep
            icon="car-outline"
            title="Ride distance"
            detail={journey || 'Distance unavailable'}
            styles={styles}
          />
          <TransferStep
            icon="walk-outline"
            title="Walk after drop-off"
            detail={dropoff || 'Distance unavailable'}
            accent
            styles={styles}
          />
        </LinearGradient>

        <View style={styles.stepperRow}>
          <View style={styles.seatDetails}>
            <Text style={styles.sectionTitle} accessibilityRole="header">Seats to request</Text>
            <Text style={styles.caption}>
              {Number.isFinite(maxAvailableSeats)
                ? `${maxAvailableSeats} ${maxAvailableSeats === 1 ? 'seat' : 'seats'} available`
                : 'Seat availability unknown'}
            </Text>
            <Text style={styles.seatPrice}>{formatCurrency(pricePerSeat, currency)} per seat</Text>
          </View>
          <View style={styles.stepperControls}>
            <Pressable
              onPress={() => handleSeatChange(-1)}
              disabled={selectedSeats <= 1}
              accessibilityRole="button"
              accessibilityLabel="Remove one seat"
              accessibilityState={{ disabled: selectedSeats <= 1 }}
              style={[styles.stepBtn, selectedSeats <= 1 && styles.stepBtnDisabled]}
            >
              <Ionicons name="remove" size={20} color={C.textPrimary} />
            </Pressable>
            <Text style={styles.seatCount} accessibilityLiveRegion="polite">{selectedSeats}</Text>
            <Pressable
              onPress={() => handleSeatChange(1)}
              disabled={selectedSeats >= maxAvailableSeats}
              accessibilityRole="button"
              accessibilityLabel="Add one seat"
              accessibilityState={{ disabled: selectedSeats >= maxAvailableSeats }}
              style={[styles.stepBtn, selectedSeats >= maxAvailableSeats && styles.stepBtnDisabled]}
            >
              <Ionicons name="add" size={20} color={C.textPrimary} />
            </Pressable>
          </View>
        </View>

        <View style={styles.routePoints}>
          <Text style={styles.sectionTitle}>Notes for the driver (optional)</Text>
          <TextInput multiline maxLength={1000} value={note} onChangeText={setNote}
            accessibilityLabel="Notes for the driver" placeholder="Pickup instructions or special requests"
            placeholderTextColor={C.textMuted} style={{ minHeight: 100, color: C.textPrimary, textAlignVertical: 'top', paddingVertical: 12 }} />
          <Text style={styles.caption}>{note.length}/1000</Text>
        </View>
        <View style={styles.fareTotal}>
          <Text style={styles.fareTotalLabel}>Estimated total</Text>
          <Text style={styles.fareTotalValue}>{estimatedFare}</Text>
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, SP.md) }]}>
        <View style={styles.bottomBarContent}>
          <Pressable
            onPress={handleConfirmBooking}
            disabled={isBooking}
            accessibilityRole="button"
            accessibilityLabel={isBooking ? 'Submitting booking request' : `Request ${seatLabel}`}
            accessibilityState={{ disabled: isBooking, busy: isBooking }}
            style={({ pressed }) => [
              styles.bookBtn,
              isBooking ? styles.bookBtnDisabled : pressed && styles.bookBtnPressed,
            ]}
          >
            {isBooking && <ActivityIndicator size="small" color={C.textSecondary} />}
            <Text style={[styles.bookBtnText, isBooking && styles.bookBtnDisabledText]}>
              {isBooking ? 'Submitting request' : `Request ${seatLabel}`}
            </Text>
            {!isBooking && <Ionicons name="arrow-forward" size={18} color={C.surface} />}
          </Pressable>
          <Text style={styles.reviewNote}>The driver reviews your request before confirming.</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const bookingStyles = {
  container: { flex: 1, backgroundColor: C.surface },
  topBar: {
    width: '100%', maxWidth: MAX_W, alignSelf: 'center', minHeight: 56, flexDirection: 'row', gap: SP.md,
    alignItems: 'center', paddingHorizontal: SP.lg, paddingVertical: SP.xs,
  },
  backButton: {
    width: 44, height: 44, borderRadius: R.sm, backgroundColor: C.secondary,
    alignItems: 'center', justifyContent: 'center',
  },
  topBarTitle: { flex: 1, color: C.textPrimary, fontSize: 22, fontWeight: '800' },
  scroll: { flex: 1 },
  scrollContent: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', padding: SP.lg, gap: SP.lg },
  grow: { flex: 1, minWidth: 0 },
  caption: { color: C.textSecondary, fontSize: 14, fontWeight: '600' },
  journeyHeader: {
    backgroundColor: C.surface, padding: SP.md, borderRadius: R.md,
    flexDirection: 'row', alignItems: 'center', gap: SP.md,
  },
  date: { color: C.textPrimary, fontSize: 22, fontWeight: '800', marginVertical: 2 },
  routePoints: { paddingHorizontal: SP.md },
  point: { flexDirection: 'row', gap: SP.md },
  rail: { width: 24, alignItems: 'center', paddingTop: 2 },
  railLine: { position: 'absolute', top: 18, bottom: -6, width: 2, backgroundColor: C.line },
  pointMarker: {
    width: 24, height: 24, borderRadius: 12, backgroundColor: C.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  destinationMarker: { backgroundColor: freshMobility.accent },
  pointCopy: { flex: 1, minWidth: 0, paddingBottom: SP.sm },
  pointName: { color: C.textPrimary, fontSize: 18, fontWeight: '700', marginTop: 2 },
  travelDetails: { borderRadius: R.md, padding: SP.md, gap: SP.sm },
  transferStep: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: SP.md, rowGap: SP.xs },
  stepLabel: { flexDirection: 'row', alignItems: 'center', gap: SP.sm, flexShrink: 1 },
  travelIcon: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: withAlpha(C.primary, 0.12),
    alignItems: 'center', justifyContent: 'center',
  },
  accentTravelIcon: { backgroundColor: withAlpha(freshMobility.accent, 0.32) },
  stepTitle: { fontSize: 15, fontWeight: '600', color: C.textPrimary, flexShrink: 1 },
  stepDetail: { fontSize: 14, color: C.textSecondary, flexShrink: 1 },
  sectionTitle: { fontSize: 21, fontWeight: '800', color: C.textPrimary },
  stepperRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.md, alignItems: 'center', paddingHorizontal: SP.md },
  seatDetails: { flexGrow: 1, flexBasis: 130, gap: SP.xs },
  seatPrice: {
    alignSelf: 'flex-start', maxWidth: '100%', backgroundColor: freshMobility.warningSurface,
    color: freshMobility.warningForeground, fontSize: 15, fontWeight: '700',
    paddingHorizontal: SP.sm, paddingVertical: SP.xs, borderRadius: R.sm,
  },
  stepperControls: { flexDirection: 'row', alignItems: 'center', gap: SP.xs },
  stepBtn: {
    width: 44, height: 44, backgroundColor: C.secondary, borderRadius: R.sm,
    alignItems: 'center', justifyContent: 'center',
  },
  stepBtnDisabled: { opacity: 0.50 },
  seatCount: { minWidth: 36, textAlign: 'center', fontSize: 19, fontWeight: '800', color: C.textPrimary },
  fareTotal: {
    backgroundColor: freshMobility.accent, borderRadius: R.md,
    paddingHorizontal: SP.lg, paddingVertical: SP.md,
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: SP.sm,
  },
  fareTotalLabel: { color: C.textPrimary, fontSize: 15, fontWeight: '700', flexShrink: 1 },
  fareTotalValue: { color: C.textPrimary, fontSize: 23, fontWeight: '800', flexShrink: 1 },
  bottomBar: { backgroundColor: C.surface },
  bottomBarContent: {
    width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: SP.lg,
    paddingTop: SP.md, gap: SP.sm,
  },
  bookBtn: {
    backgroundColor: C.primaryDark, minHeight: 48, flexDirection: 'row',
    gap: SP.sm, borderRadius: R.sm, paddingHorizontal: SP.md, paddingVertical: SP.sm,
    alignItems: 'center', justifyContent: 'center',
  },
  bookBtnPressed: { opacity: 0.85 },
  bookBtnDisabled: { backgroundColor: C.secondary },
  bookBtnText: { color: C.surface, fontSize: 17, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
  bookBtnDisabledText: { color: C.textSecondary },
  reviewNote: { color: C.textSecondary, fontSize: 14, textAlign: 'center' },
};

const systemStyles = StyleSheet.create(bookingStyles);
const outfitStyles = StyleSheet.create(withFont(bookingStyles));
