import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { bookRideSeat } from '../api/bookingApi';
import { MAX_W, R, SP } from '../components/ui';
import { dashboardColors as C } from '../theme/colors';
import { useToast } from '../context/ToastContext';

function formatCurrency(amount, currency = 'Rs') {
  if (amount == null || Number.isNaN(Number(amount))) return `${currency} 0`;
  return `${currency} ${String(Math.round(Number(amount))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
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

function extractCoords(source) {
  if (!source) return null;
  if (source.coordinates && Array.isArray(source.coordinates)) {
    return { longitude: Number(source.coordinates[0]), latitude: Number(source.coordinates[1]) };
  }
  if (source.latitude !== undefined && source.longitude !== undefined) {
    return { latitude: Number(source.latitude), longitude: Number(source.longitude) };
  }
  if (source.lat !== undefined && source.lng !== undefined) {
    return { latitude: Number(source.lat), longitude: Number(source.lng) };
  }
  return null;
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

function JourneyPoint({ label, place, destination }) {
  return (
    <View style={styles.point}>
      <View style={styles.rail} importantForAccessibility="no">
        {!destination && <View style={styles.railLine} />}
        <Ionicons name={destination ? 'location' : 'radio-button-on'} size={21} color={C.primary} />
      </View>
      <View style={styles.pointCopy}>
        <Text style={styles.caption}>{label}</Text>
        <Text style={styles.pointName}>{place}</Text>
      </View>
    </View>
  );
}

function TransferStep({ icon, title, detail }) {
  return (
    <View style={styles.transferStep}>
      <View style={styles.stepIcon}>
        <Ionicons name={icon} size={19} color={C.primary} />
      </View>
      <View style={styles.grow}>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={styles.caption}>{detail}</Text>
      </View>
    </View>
  );
}

/* =======================================================
   BOOKING CONFIRMATION SCREEN (P2)
======================================================= */
export default function BookingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const { showToast } = useToast();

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

  const maxAvailableSeats = Number(ride.available_seats ?? ride.availableSeats ?? ride.seatsFree ?? 1);
  const [selectedSeats, setSelectedSeats] = useState(1);
  const [isBooking, setIsBooking] = useState(false);

  const driver = ride.driver ;
  const pricePerSeat = Number(ride.price_per_seat ?? ride.pricePerSeat ?? 0);
  const totalPrice = pricePerSeat * selectedSeats;
  const currency = ride.currency || 'Rs';

  const originName = ride.origin_name || ride.from || 'Origin';
  const destinationName = ride.destination_name || ride.to || 'Destination';
  const departureDate = ride.departure_at || ride.departureAt || ride.date || 'Upcoming Trip';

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

  const handleConfirmBooking = useCallback(async () => {
    if (isBooking) return; // Prevent double submission
    const routeId = ride.route_id || ride.id;
    console.log()
    if (!routeId) {
      showToast({
        type: 'error',
        title: 'Invalid Route',
        message: 'Invalid route selection. Please go back and try again.',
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
            setIsBooking(true);
            try {
              const pickupCoords =
                extractCoords(ride.suggested_pickup) ||
                extractCoords(ride.suggestedPickup) ||
                extractCoords(ride.searchPickup) ||
                extractCoords(ride.origin) ||
                { latitude: 0, longitude: 0 };

              const dropoffCoords =
                extractCoords(ride.suggested_dropoff) ||
                extractCoords(ride.suggestedDropoff) ||
                extractCoords(ride.searchDropoff) ||
                extractCoords(ride.destination) ||
                { latitude: 0, longitude: 0 };

              const originCoords =
                extractCoords(ride.searchPickup) ||
                extractCoords(ride.origin) ||
                pickupCoords;

              const destCoords =
                extractCoords(ride.searchDropoff) ||
                extractCoords(ride.destination) ||
                dropoffCoords;

         console.log("before "+driver);

              await bookRideSeat({
                routeId,
                seats: selectedSeats,
                driver,

                passengerOrigin: {
                  name: originName,
                  latitude: originCoords.latitude,
                  longitude: originCoords.longitude,
                },
                passengerDestination: {
                  name: destinationName,
                  latitude: destCoords.latitude,
                  longitude: destCoords.longitude,
                },
                pickupPoint: {
                  name: originName,
                  latitude: pickupCoords.latitude,
                  longitude: pickupCoords.longitude,
                },
                dropoffPoint: {
                  name: destinationName,
                  latitude: dropoffCoords.latitude,
                  longitude: dropoffCoords.longitude,
                },
                pickupWalkDistanceM: ride.pickup_distance_meters ?? ride.pickupDistanceMeters ?? 0,
                dropoffWalkDistanceM: ride.dropoff_distance_meters ?? ride.dropoffDistanceMeters ?? 0,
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
              showToast({
                type: 'error',
                title: 'Booking Request Failed',
                message: err.message || 'Could not complete your request.',
              });
              Alert.alert('Booking Request Failed', err.message || 'Could not complete your request.');
            } finally {
              setIsBooking(false);
            }
          },
        },
      ]
    );
  }, [ride, selectedSeats, totalPrice, currency, originName, destinationName, router, isBooking, showToast]);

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
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.backButton}
          accessibilityRole="button" accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={22} color={C.primary} />
        </Pressable>
        <Text style={styles.topBarTitle} accessibilityRole="header">Confirm booking</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.journeyCard}>
          <View style={styles.journeyHeader}>
            <View style={styles.iconTile}>
              <Ionicons name="calendar-outline" size={20} color={C.primary} />
            </View>
            <View style={styles.grow}>
              <Text style={styles.caption}>Departure</Text>
              <Text style={styles.date}>{formatBookingDate(departureDate)}</Text>
              {ride.durationMin ? <Text style={styles.caption}>{ride.durationMin} min travel time</Text> : null}
            </View>
          </View>
          <JourneyPoint label="Origin" place={originName} />
          <JourneyPoint label="Destination" place={destinationName} destination />
        </View>

        <View style={styles.card}>
          <View style={styles.stepperRow}>
            <View style={styles.seatDetails}>
              <Text style={styles.sectionTitle} accessibilityRole="header">Seats to request</Text>
              <Text style={styles.caption}>
                {Number.isFinite(maxAvailableSeats)
                  ? `${maxAvailableSeats} ${maxAvailableSeats === 1 ? 'seat' : 'seats'} available`
                  : 'Seat availability unknown'}
              </Text>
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
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle} accessibilityRole="header">Meeting and arrival points</Text>
          <TransferStep icon="walk-outline" title="Walk to pickup"
            detail={pickup ? `${pickup} · ${estimateWalkTime(pickupDistance)}` : 'Near your requested origin'}
          />
          <TransferStep icon="car-outline" title="Ride in vehicle"
            detail={journey ? `${journey} along the route` : 'Main driving route'}
          />
          <TransferStep icon="location-outline" title="Walk to destination"
            detail={dropoff ? `${dropoff} walk to your destination` : 'Near your requested destination'}
          />
        </View>

        <View style={styles.fareCard}>
          <Text style={styles.sectionTitle} accessibilityRole="header">Fare summary</Text>
          <View style={styles.fareRow}>
            <Text style={styles.fareLabel}>Price per seat</Text>
            <Text style={styles.fareValue}>{formatCurrency(pricePerSeat, currency)}</Text>
          </View>
          <View style={styles.fareRow}>
            <Text style={styles.fareLabel}>Seats requested</Text>
            <Text style={styles.fareValue}>{selectedSeats}</Text>
          </View>
          <View style={[styles.fareRow, styles.fareTotal]}>
            <Text style={styles.totalLabel}>Estimated total</Text>
            <Text style={styles.totalValue}>{estimatedFare}</Text>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, SP.md) }]}>
        <View style={styles.bottomBarContent}>
          <View style={styles.bottomPrice}>
            <Text style={styles.caption}>Total fare</Text>
            <Text style={styles.bottomPriceValue}>{estimatedFare}</Text>
          </View>
          <Pressable
            onPress={handleConfirmBooking}
            disabled={isBooking}
            accessibilityRole="button"
            accessibilityLabel={isBooking ? 'Submitting booking request' : `Confirm ${seatLabel}`}
            accessibilityState={{ disabled: isBooking, busy: isBooking }}
            style={({ pressed }) => [styles.bookBtn, (pressed || isBooking) && styles.bookBtnDisabled]}
          >
            {isBooking && <ActivityIndicator size="small" color={C.textSecondary} />}
            <Text style={[styles.bookBtnText, isBooking && { color: C.textSecondary }]}>{isBooking ? 'Submitting…' : `Confirm ${seatLabel}`}</Text>
            {!isBooking && <Ionicons name="arrow-forward" size={18} color={C.surface} />}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.surface },
  topBar: {
    width: '100%', maxWidth: MAX_W, alignSelf: 'center', minHeight: 56, flexDirection: 'row', gap: SP.md,
    alignItems: 'center', paddingHorizontal: SP.lg, paddingVertical: SP.xs,
  },
  backButton: {
    width: 44, height: 44, borderRadius: R.sm, backgroundColor: C.secondary,
    alignItems: 'center', justifyContent: 'center',
  },
  topBarTitle: { flex: 1, color: C.textPrimary, fontSize: 24, fontWeight: '800' },
  scroll: { flex: 1 },
  scrollContent: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', padding: SP.lg, gap: SP.md },
  grow: { flex: 1, minWidth: 0 },
  caption: { color: C.textSecondary, fontSize: 13 },
  journeyCard: { padding: SP.lg, borderRadius: R.md, borderWidth: 1, borderColor: C.border },
  journeyHeader: {
    backgroundColor: C.subtleSurface, borderRadius: R.sm, padding: SP.md,
    flexDirection: 'row', alignItems: 'center', gap: SP.sm, marginBottom: SP.md,
  },
  iconTile: {
    width: 36, height: 36, borderRadius: R.sm, backgroundColor: C.secondary,
    alignItems: 'center', justifyContent: 'center',
  },
  date: { color: C.textPrimary, fontSize: 15, fontWeight: '700', marginVertical: SP.xs },
  point: { flexDirection: 'row', gap: SP.sm },
  rail: { width: 24, alignItems: 'center', paddingTop: SP.xs },
  railLine: { position: 'absolute', top: 16, bottom: -8, width: 2, backgroundColor: C.border },
  pointCopy: { flex: 1, paddingBottom: SP.sm },
  pointName: { color: C.textPrimary, fontSize: 16, fontWeight: '700' },
  card: { backgroundColor: C.surface, borderRadius: R.md, padding: SP.lg, borderWidth: 1, borderColor: C.border },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: C.textPrimary },
  stepperRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.md, alignItems: 'center' },
  seatDetails: { flexGrow: 1, flexBasis: 130, gap: SP.xs },
  stepperControls: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1,
    borderColor: C.border, borderRadius: R.sm, padding: SP.xs,
  },
  stepBtn: {
    width: 44, height: 44, backgroundColor: C.secondary, borderRadius: R.sm,
    alignItems: 'center', justifyContent: 'center',
  },
  stepBtnDisabled: { backgroundColor: C.disabled },
  seatCount: { minWidth: 36, textAlign: 'center', fontSize: 16, fontWeight: '800', color: C.textPrimary },
  transferStep: { flexDirection: 'row', alignItems: 'center', gap: SP.md, marginTop: SP.md },
  stepIcon: {
    width: 32, height: 32, borderRadius: R.sm, backgroundColor: C.secondary,
    alignItems: 'center', justifyContent: 'center',
  },
  stepTitle: { fontSize: 14, fontWeight: '700', color: C.textPrimary, marginBottom: 2 },
  fareCard: { backgroundColor: C.subtleSurface, borderRadius: R.md, padding: SP.lg, gap: SP.sm },
  fareRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: SP.sm },
  fareLabel: { color: C.textSecondary, fontSize: 14, flexShrink: 1 },
  fareValue: { color: C.textPrimary, fontSize: 14, fontWeight: '600' },
  fareTotal: { borderTopWidth: 1, borderTopColor: C.border, paddingTop: SP.sm, marginTop: SP.xs },
  totalLabel: { color: C.textPrimary, fontSize: 15, fontWeight: '700', flexShrink: 1 },
  totalValue: { color: C.textPrimary, fontSize: 17, fontWeight: '800' },
  bottomBar: { backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.border },
  bottomBarContent: {
    width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: SP.lg,
    paddingTop: SP.md, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SP.md,
  },
  bottomPrice: { flexGrow: 1, flexBasis: 105 },
  bottomPriceValue: { color: C.textPrimary, fontSize: 20, fontWeight: '800' },
  bookBtn: {
    backgroundColor: C.success, minHeight: 48, flexGrow: 1, flexBasis: 154, flexDirection: 'row',
    gap: SP.sm, borderRadius: R.sm, paddingHorizontal: SP.md, paddingVertical: SP.sm,
    alignItems: 'center', justifyContent: 'center',
  },
  bookBtnDisabled: { backgroundColor: C.disabled },
  bookBtnText: { color: C.surface, fontSize: 15, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
});
