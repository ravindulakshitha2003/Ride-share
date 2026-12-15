import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';

import PlaceInput from '../../components/map/PlaceInput';
import { setMapPickerSelectionHandler } from '../../context/mapNavigation';
import { searchAvailableRides } from '../../api/rideService';
import { colors as C } from '../../thema/newcolros';
import { useToast } from '../../context/ToastContext';

const R = { sm: 12, md: 16, lg: 24, xl: 28, pill: 999 };
const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const MAX_W = 560;

const DEFAULT_MAP_CENTER = {
  latitude: 6.9271,
  longitude: 79.8612,
};

const SHADOW = Platform.select({
  ios: {
    shadowColor: C.shadow,
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  android: { elevation: 2, shadowColor: C.shadow },
  default: {},
});

/* =======================================================
   ANIMATION WRAPPER
======================================================= */
function PressScale({
  onPress,
  disabled,
  style,
  children,
  label,
  role = 'button',
  state,
  pressedStyle,
}) {
  const scale = useRef(new Animated.Value(1)).current;

  function animateTo(value) {
    Animated.spring(scale, {
      toValue: value,
      useNativeDriver: true,
      speed: 40,
      bounciness: 4,
    }).start();
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => animateTo(0.97)}
      onPressOut={() => animateTo(1)}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ ...state, disabled: Boolean(disabled) }}
    >
      {({ pressed }) => (
        <Animated.View style={[style, pressed && pressedStyle, { transform: [{ scale }] }]}>
          {children}
        </Animated.View>
      )}
    </Pressable>
  );
}

/* =======================================================
   PRE-SEARCH WELCOME SECTION
======================================================= */
function PreSearchWelcome() {
  return (
    <View style={welcomeStyles.container}>
      <View style={welcomeStyles.heroCard}>
        <Image
          source={require('../../assets/routemate-hero.png')}
          style={welcomeStyles.heroImage}
          resizeMode="cover"
        />
        <View style={welcomeStyles.heroBody}>
          <View style={welcomeStyles.heroBadge}>
            <Icon name="compass-outline" size={14} color={C.primaryStrong} />
            <Text style={welcomeStyles.heroBadgeText}>YOUR JOURNEY STARTS HERE</Text>
          </View>
          <View style={welcomeStyles.heroCopy}>
            <Text style={welcomeStyles.heroTitle}>Where would you like to go?</Text>
            <Text style={welcomeStyles.heroSubtitle}>
              Find a ride, share the journey, and make every trip easier.
            </Text>
          </View>
          <View style={welcomeStyles.routeDecoration}>
            <View style={welcomeStyles.routePoint}>
              <Icon name="map-marker" size={17} color={C.onSuccess} />
            </View>
            <View style={welcomeStyles.routeLine} />
            <View style={welcomeStyles.routePointEnd}>
              <Icon name="flag-checkered" size={15} color={C.primaryStrong} />
            </View>
            <View style={welcomeStyles.routeCar}>
              <Icon name="car-side" size={25} color={C.onPrimary} />
            </View>
          </View>
        </View>
      </View>

      <View style={welcomeStyles.introRow}>
        <View style={welcomeStyles.introIcon}>
          <Icon name="map-search-outline" size={22} color={C.primaryStrong} />
        </View>
        <View style={welcomeStyles.introCopy}>
          <Text style={welcomeStyles.introTitle}>Plan your next ride</Text>
          <Text style={welcomeStyles.introText}>
            Enter your starting point and destination in the search form above.
          </Text>
        </View>
      </View>

      <View style={welcomeStyles.featureGrid}>
        <View style={welcomeStyles.featureCard}>
          <View style={[welcomeStyles.featureIcon, { backgroundColor: C.primaryLight }]}>
            <Icon name="wallet-outline" size={21} color={C.primaryStrong} />
          </View>
          <Text style={welcomeStyles.featureTitle}>Save money</Text>
          <Text style={welcomeStyles.featureText}>Share travel costs with others.</Text>
        </View>

        <View style={welcomeStyles.featureCard}>
          <View style={[welcomeStyles.featureIcon, { backgroundColor: C.successLight }]}>
            <Icon name="shield-check-outline" size={21} color={C.success} />
          </View>
          <Text style={welcomeStyles.featureTitle}>Travel safely</Text>
          <Text style={welcomeStyles.featureText}>Review ride and driver details.</Text>
        </View>

        <View style={welcomeStyles.featureCard}>
          <View style={[welcomeStyles.featureIcon, { backgroundColor: C.accentLight }]}>
            <Icon name="leaf-outline" size={21} color={C.primaryStrong} />
          </View>
          <Text style={welcomeStyles.featureTitle}>Go greener</Text>
          <Text style={welcomeStyles.featureText}>Make better use of every seat.</Text>
        </View>
      </View>

      <View style={welcomeStyles.searchHint}>
        <Icon name="arrow-up-circle-outline" size={20} color={C.primaryStrong} />
        <Text style={welcomeStyles.searchHintText}>
          Start by choosing your origin and destination above.
        </Text>
      </View>
    </View>
  );
}

/* =======================================================
   HELPERS & FORMATTERS
======================================================= */
const VEHICLE_ICONS = {
  Car: 'car',
  Van: 'van-utility',
  SUV: 'car-estate',
  Other: 'dots-horizontal-circle-outline',
};

function getRideVehicleType(ride) {
  const type = ride?.vehicleType || ride?.driver?.vehicleType;
  return VEHICLE_ICONS[type] ? type : null;
}

function getRideHasAC(ride) {
  const value = ride?.hasAC ?? ride?.driver?.hasAC;
  return value === null || value === undefined ? null : Boolean(value);
}

function formatPrice(amount, currency = 'LKR') {
  if (amount === undefined || amount === null || Number.isNaN(Number(amount))) {
    return '-';
  }
  const formatted = String(Math.round(Number(amount))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${currency === 'LKR' ? 'LKR' : currency} ${formatted}`;
}

function formatDuration(minutes) {
  const total = Number(minutes);
  if (!total || total < 1) return '';
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function formatDistance(meters) {
  if (meters === null || meters === undefined || meters === '') return '';
  const m = Number(meters);
  if (!Number.isFinite(m)) return '';
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function formatTime(date) {
  let h = date.getHours();
  const m = date.getMinutes();
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${pad(h)}:${pad(m)} ${suffix}`;
}

function tomorrowISO() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseLocalDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

function isValidDate(value) {
  return parseLocalDate(value) !== null;
}

function getTodayLocalDate() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function isPastDate(value) {
  const selected = parseLocalDate(value);
  if (!selected) return false;
  return selected < getTodayLocalDate();
}

function formatDateForBackend(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}`;
}

/* =======================================================
   BACKEND RESPONSE NORMALIZER
======================================================= */
function mapBackendRide(row, date) {
  const rawDeparture =
    row.departure_at ||
    row.departureAt ||
    (row.departureDate && row.departureTime
      ? `${row.departureDate}T${row.departureTime}`
      : null);
  const departure = rawDeparture ? new Date(rawDeparture) : null;
  const validDeparture = departure && !Number.isNaN(departure.getTime());

  const driverId =
    row.driver_id || row.driverId || row.driverID || row.driver?._id || row.driver?.id || null;
  const vehicleId =
    row.vehicle_id || row.vehicleId || row.vehicalID || row.vehicalId || row.vehicle?._id || row.vehicle?.id || null;

  const fromName =
    row.origin_name ||
    (typeof row.origin === 'string' ? row.origin : row.origin?.placeName || row.origin?.name) ||
    'Origin';
  const toName =
    row.destination_name ||
    (typeof row.destination === 'string' ? row.destination : row.destination?.placeName || row.destination?.name) ||
    'Destination';

  const intermediateStops = Array.isArray(row.intermediate_stops)
    ? row.intermediate_stops
    : Array.isArray(row.intermediateStops)
      ? row.intermediateStops
      : [];
  const ridePreferences = row.ride_preferences || row.ridePreferences || {};
  const maxPassengerWaitingMinutes = Number(
    row.max_passenger_waiting_minutes ?? row.maxPassengerWaitingMinutes ?? 10
  );

  return {
    rawRide: row,
    id: row.route_id || row.id,
    date,
    from: fromName,
    to: toName,
    departureTime: validDeparture ? formatTime(departure) : 'Time unavailable',
    // The backend only supplies the driver's full-route duration. It is not
    // the passenger's matched-segment duration, so do not calculate arrival.
    durationMin: null,
    arrivalTime: null,
    pricePerSeat: Number(row.price_per_seat ?? row.pricePerSeat ?? NaN),
    currency: row.currency || 'LKR',
    seatsFree: Number(row.available_seats ?? row.availableSeats ?? NaN),
    driverId,
    driverName: String(row.driver_name ?? row.driverName ?? row.driver?.name ?? '').trim(),
    vehicleId,
    requestCount: Number(row.no_of_requests ?? row.noOfRequests ?? 0),
    bookingCount: Number(row.no_of_bookings ?? row.noOfBookings ?? 0),
    pickupDistanceMeters: row.pickup_distance_meters == null && row.pickupDistanceMeters == null ? null : Number(row.pickup_distance_meters ?? row.pickupDistanceMeters),
    dropoffDistanceMeters: row.dropoff_distance_meters == null && row.dropoffDistanceMeters == null ? null : Number(row.dropoff_distance_meters ?? row.dropoffDistanceMeters),
    rideDistanceMeters: row.ride_distance_meters == null && row.rideDistanceMeters == null && row.distanceMeters == null ? null : Number(row.ride_distance_meters ?? row.rideDistanceMeters ?? row.distanceMeters),
    fullRouteDistanceMeters: Number(row.full_route_distance_meters ?? 0),
    fullRouteDurationSeconds: Number(row.full_route_duration_seconds ?? 0),
    suggestedPickup: row.suggested_pickup || row.suggestedPickup || row.origin,
    suggestedDropoff: row.suggested_dropoff || row.suggestedDropoff || row.destination,
    matchedRouteSegment: row.matched_route_segment || row.matchedRouteSegment || row.geometry,
    intermediateStops,
    ridePreferences,
    maxPassengerWaitingMinutes,
    // Keep these only when the backend actually supplies them. Never invent
    // vehicle details to populate the existing optional filters.
    vehicleType: row.vehicle_type || row.vehicleType || null,
    hasAC: row.has_ac ?? row.hasAC ?? null,
  };
}

/* =======================================================
   CARD SUBCOMPONENTS
======================================================= */
const TONES = {
  primary: { bg: C.primaryLight, fg: C.primaryStrong },
  green: { bg: C.successLight, fg: C.success },
  grey: { bg: C.completedLight, fg: C.textSecondary },
  amber: { bg: C.warningLight, fg: C.warning, labelColor: C.text },
};

function InfoPill({ icon, label, tone = 'primary' }) {
  const colors = TONES[tone] || TONES.primary;
  return (
    <View style={[cardStyles.pill, { backgroundColor: colors.bg }]}>
      <Icon name={icon} size={15} color={colors.fg} />
      <Text style={[cardStyles.pillText, { color: colors.labelColor ?? colors.fg }]}>
        {label}
      </Text>
    </View>
  );
}

/* Ride rules shown as small icons (keeps the card short and easy to scan) */
const PREF_ICONS = [
  { key: 'food', label: 'Food', on: 'food-outline', off: 'food-off-outline' },
  { key: 'pets', label: 'Pets', on: 'paw', off: 'paw-off' },
  { key: 'music', label: 'Music', on: 'music-note', off: 'music-off' },
  { key: 'smoking', label: 'Smoking', on: 'smoking', off: 'smoking-off' },
  { key: 'luggage', label: 'Luggage', on: 'bag-suitcase-outline', off: 'bag-suitcase-outline' },
];

const PREF_TONES = {
  allowed: { bg: C.successLight, fg: C.success, text: 'allowed' },
  ask_first: { ...TONES.amber, text: 'ask first' },
  not_allowed: { bg: C.errorLight, fg: C.error, labelColor: C.text, text: 'not allowed' },
  neutral: { ...TONES.grey, text: '' },
};

function getPreferenceIcons(preferences) {
  return PREF_ICONS.map((item) => {
    const value = preferences?.[item.key];
    if (value === null || value === undefined || value === '') return null;
    if (item.key === 'luggage') {
      return {
        key: item.key,
        icon: item.on,
        tone: PREF_TONES.neutral,
        label: `${item.label}: ${String(value).replace(/_/g, ' ')}`,
      };
    }
    const tone = PREF_TONES[value];
    if (!tone) return null;
    return {
      key: item.key,
      icon: value === 'not_allowed' ? item.off : item.on,
      tone,
      label: `${item.label} ${tone.text}`,
    };
  }).filter(Boolean);
}

function RouteCard({ ride, onPress, isNavigating, navigationPending }) {
  const seats = Number(ride.seatsFree);
  const pickupAway = formatDistance(ride.pickupDistanceMeters);
  const rideDistance = formatDistance(ride.rideDistanceMeters);
  const driverName = ride.driverName || '';
  const driverInitial = driverName ? driverName.charAt(0).toUpperCase() : '?';
  const prefIcons = getPreferenceIcons(ride.ridePreferences);

  const seatLabel = Number.isFinite(seats)
    ? (seats <= 0 ? 'Full' : `${seats} seat${seats === 1 ? '' : 's'} left`)
    : null;
  const stopCount = ride.intermediateStops.length;
  const stopsLabel = stopCount === 0 ? 'Direct' : `${stopCount} stop${stopCount === 1 ? '' : 's'}`;
  const accessibilityLabel = [
    `${ride.from} to ${ride.to}`,
    `Departs ${ride.departureTime}`,
    `${formatPrice(ride.pricePerSeat, ride.currency)} per seat`,
    rideDistance,
    driverName ? `Driver: ${driverName}` : 'Driver',
    seatLabel,
    pickupAway && `Pickup ${pickupAway}`,
    stopsLabel,
    ...prefIcons.map((preference) => preference.label),
    `${ride.requestCount} requests`,
    `${ride.bookingCount} bookings`,
  ].filter(Boolean).join(', ');

  return (
    <View style={cardStyles.card}>
      <PressScale
        onPress={onPress}
        disabled={navigationPending}
        label={accessibilityLabel}
        style={cardStyles.cardPressArea}
        pressedStyle={cardStyles.cardPressed}
        state={{ busy: isNavigating }}
      >
        {/* Time + price */}
        <View style={cardStyles.topRow}>
          <View style={cardStyles.timeWrap}>
            <View style={cardStyles.timeIcon}>
              <Icon name="clock-outline" size={18} color={C.primaryStrong} />
            </View>
            <View style={cardStyles.timeCopy}>
              <Text style={cardStyles.routeEyebrow}>DEPARTS</Text>
              <Text style={cardStyles.departureTime}>{ride.departureTime}</Text>
            </View>
          </View>
          <View style={cardStyles.priceBox}>
            <Text style={cardStyles.price}>{formatPrice(ride.pricePerSeat, ride.currency)}</Text>
            <Text style={cardStyles.perSeat}>per seat</Text>
          </View>
        </View>

        {/* Origin -> destination */}
        <View style={cardStyles.timeline}>
          <View style={cardStyles.stop}>
            <View style={cardStyles.dotCol}><View style={cardStyles.dotFrom} /></View>
            <Text style={cardStyles.place}>{ride.from}</Text>
          </View>
          <View style={cardStyles.stop}>
            <View style={cardStyles.dotCol}><View style={cardStyles.line} /></View>
            {rideDistance ? (
              <View style={cardStyles.distanceTextWrap}>
                <Text style={cardStyles.distanceText}>{rideDistance}</Text>
              </View>
            ) : null}
          </View>
          <View style={cardStyles.stop}>
            <View style={cardStyles.dotCol}>
              <Icon name="map-marker" size={20} color={C.primaryStrong} />
            </View>
            <Text style={cardStyles.place}>{ride.to}</Text>
          </View>
        </View>

        {/* Driver */}
        <View style={cardStyles.driverRow}>
          <View style={cardStyles.driverAvatar}>
            <Text style={cardStyles.driverInitial}>{driverInitial}</Text>
          </View>
          <View style={cardStyles.driverInfo}>
            <Text style={cardStyles.driverName}>
              {driverName || 'Driver'}
            </Text>
            <Text style={cardStyles.driverRole}>Driver</Text>
          </View>
          <Icon name="account-outline" size={18} color={C.textMuted} />
        </View>

        {/* Key info chips */}
        <View style={cardStyles.pillRow}>
          {seatLabel ? (
            <InfoPill
              icon="seat-passenger"
              label={seatLabel}
              tone={seats <= 2 ? 'amber' : 'primary'}
            />
          ) : null}
          {pickupAway ? <InfoPill icon="walk" label={`Pickup ${pickupAway}`} tone="grey" /> : null}
          {stopCount === 0 ? (
            <InfoPill icon="ray-start-end" label="Direct" tone="grey" />
          ) : (
            <InfoPill icon="map-marker-path" label={stopsLabel} />
          )}
        </View>

        {/* Ride rules as icons */}
        {prefIcons.length > 0 ? (
          <View style={cardStyles.prefRow}>
            <Text style={cardStyles.prefLabel}>RULES</Text>
            {prefIcons.map((p) => (
              <View
                key={p.key}
                style={[cardStyles.prefIcon, { backgroundColor: p.tone.bg }]}
              >
                <Icon name={p.icon} size={16} color={p.tone.fg} />
                <Text style={[cardStyles.pillText, { color: p.tone.labelColor ?? p.tone.fg }]}>
                  {p.label}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Requests / bookings */}
        <View style={cardStyles.activityRow}>
          <View style={cardStyles.activityItem}>
            <Icon name="account-clock-outline" size={17} color={C.primaryStrong} />
            <Text style={cardStyles.activityText}>{ride.requestCount} requests</Text>
          </View>
          <View style={cardStyles.activityDivider} />
          <View style={cardStyles.activityItem}>
            <Icon name="ticket-confirmation-outline" size={17} color={C.success} />
            <Text style={cardStyles.activityText}>{ride.bookingCount} bookings</Text>
          </View>
          <Icon name="chevron-right" size={20} color={C.primaryStrong} />
        </View>

        {isNavigating ? (
          <View style={cardStyles.openingRow}>
            <ActivityIndicator size="small" color={C.primaryStrong} />
            <Text style={cardStyles.openingText}>Opening ride details...</Text>
          </View>
        ) : null}
      </PressScale>
    </View>
  );
}

const MemoRouteCard = memo(RouteCard);

/* =======================================================
   LOADING SKELETON (compact card shape with a sky blue shimmer)
======================================================= */
const SKEL_BASE = C.primaryLight;
const SKEL_STRONG = C.border;

function SkelBox({ width, height, radius = 8, style }) {
  return (
    <View
      style={[
        { width, height, borderRadius: radius, backgroundColor: SKEL_BASE },
        style,
      ]}
    />
  );
}

function RideCardSkeleton() {
  const sweep = useRef(new Animated.Value(0)).current;
  const [cardWidth, setCardWidth] = useState(0);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(sweep, {
        toValue: 1,
        duration: 1300,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [sweep]);

  const bandWidth = Math.max(cardWidth * 0.6, 120);
  const translateX = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-bandWidth, cardWidth + bandWidth],
  });

  return (
    <View
      style={skelStyles.card}
      onLayout={(e) => setCardWidth(e.nativeEvent.layout.width)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={skelStyles.row}>
        <SkelBox width={38} height={38} radius={12} style={{ backgroundColor: SKEL_STRONG }} />
        <View style={{ marginLeft: SP.md, flex: 1 }}>
          <SkelBox width={50} height={9} radius={4} />
          <SkelBox width={96} height={18} radius={6} style={{ marginTop: 6 }} />
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <SkelBox width={92} height={20} radius={7} style={{ backgroundColor: SKEL_STRONG }} />
          <SkelBox width={44} height={10} radius={4} style={{ marginTop: 6 }} />
        </View>
      </View>

      <View style={{ marginTop: SP.xl }}>
        <View style={skelStyles.row}>
          <SkelBox width={14} height={14} radius={7} style={{ backgroundColor: SKEL_STRONG }} />
          <SkelBox width="55%" height={15} radius={6} style={{ marginLeft: SP.md }} />
        </View>
        <View style={skelStyles.skelLine} />
        <View style={skelStyles.row}>
          <SkelBox width={14} height={14} radius={7} style={{ backgroundColor: SKEL_STRONG }} />
          <SkelBox width="68%" height={15} radius={6} style={{ marginLeft: SP.md }} />
        </View>
      </View>

      <View style={[skelStyles.row, { marginTop: SP.lg }]}>
        <SkelBox width={34} height={34} radius={17} style={{ backgroundColor: SKEL_STRONG }} />
        <View style={{ marginLeft: SP.md, flex: 1 }}>
          <SkelBox width="35%" height={13} radius={5} />
          <SkelBox width={40} height={9} radius={4} style={{ marginTop: 5 }} />
        </View>
      </View>

      <View style={[skelStyles.row, { marginTop: SP.lg }]}>
        <SkelBox width={90} height={30} radius={15} style={{ marginRight: SP.sm }} />
        <SkelBox width={84} height={30} radius={15} style={{ marginRight: SP.sm }} />
        <SkelBox width={64} height={30} radius={15} />
      </View>

      <View style={[skelStyles.row, { marginTop: SP.md }]}>
        {[0, 1, 2, 3].map((i) => (
          <SkelBox key={i} width={30} height={30} radius={15} style={{ marginRight: SP.sm }} />
        ))}
      </View>

      <SkelBox width="100%" height={44} radius={R.md} style={{ marginTop: SP.md }} />

      {/* Shimmer sweep */}
      <Animated.View
        pointerEvents="none"
        style={[
          skelStyles.sweep,
          { width: bandWidth, transform: [{ translateX }, { skewX: '-18deg' }] },
        ]}
      >
        <LinearGradient
          colors={[C.transparent, C.primaryLight, C.transparent]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

function ResultsLoading() {
  return (
    <View style={{ width: '100%', paddingTop: SP.sm }}>
      <View style={skelStyles.banner}>
        <ActivityIndicator size="small" color={C.primaryStrong} />
        <Text style={skelStyles.bannerText} accessibilityLiveRegion="polite">Finding rides...</Text>
      </View>
      <RideCardSkeleton />
      <RideCardSkeleton />
      <RideCardSkeleton />
    </View>
  );
}

/* =======================================================
   FILTER CONFIG & PANEL
======================================================= */
const VEHICLE_TYPES = ['Car', 'Van', 'SUV', 'Other'];

const AC_OPTIONS = [
  { value: 'any', label: 'Any', icon: 'tune-variant' },
  { value: 'ac', label: 'AC', icon: 'snowflake' },
  { value: 'noac', label: 'No AC', icon: 'snowflake-off' },
];

const INITIAL_FILTERS = {
  ac: 'any',
  types: [],
};

function FilterPanel({ open, filters, onChange, onClear, acFilterAvailable, vehicleFiltersAvailable }) {
  const anim = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) {
      setMounted(true);
      Animated.timing(anim, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else if (mounted) {
      Animated.timing(anim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }).start(() => setMounted(false));
    }
  }, [open, mounted, anim]);

  if (!mounted) return null;

  function toggleType(type) {
    const has = filters.types.includes(type);
    onChange({
      ...filters,
      types: has
        ? filters.types.filter((item) => item !== type)
        : [...filters.types, type],
    });
  }

  const hasActive = filters.ac !== 'any' || filters.types.length > 0;

  return (
    <Animated.View
      style={[
        styles.filterCard,
        {
          opacity: anim,
          transform: [
            {
              translateY: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [-10, 0],
              }),
            },
          ],
        },
      ]}
    >
      <Text style={styles.filterLabel}>Air conditioning</Text>

      <View style={styles.segWrap} accessibilityRole="radiogroup">
        {AC_OPTIONS.map((option) => {
          const selected = filters.ac === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange({ ...filters, ac: option.value })}
              disabled={option.value !== 'any' && !acFilterAvailable}
              style={[styles.seg, selected && styles.segOn, option.value !== 'any' && !acFilterAvailable && styles.filterDisabled]}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected, disabled: option.value !== 'any' && !acFilterAvailable }}
            >
              <Icon
                name={option.icon}
                size={16}
                color={selected ? C.onPrimary : C.primaryStrong}
              />
              <Text style={[styles.segText, selected && styles.segTextOn]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.filterLabel, styles.filterLabelSpaced]}>
        Vehicle type
      </Text>

      <View style={styles.chipRow}>
        {VEHICLE_TYPES.map((type) => {
          const selected = filters.types.includes(type);
          return (
            <Pressable
              key={type}
              onPress={() => toggleType(type)}
              disabled={!vehicleFiltersAvailable}
              style={[styles.chip, selected && styles.chipOn, !vehicleFiltersAvailable && styles.filterDisabled]}
              accessibilityRole="button"
              accessibilityLabel={`${type} vehicles`}
              accessibilityState={{ selected, disabled: !vehicleFiltersAvailable }}
            >
              <Icon
                name={VEHICLE_ICONS[type]}
                size={18}
                color={selected ? C.primaryStrong : C.textMuted}
              />
              <Text style={[styles.chipText, selected && styles.chipTextOn]}>
                {type}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {(!acFilterAvailable || !vehicleFiltersAvailable) ? (
        <Text style={styles.filterUnavailable}>
          Vehicle type and air-conditioning filters are available only when the search response includes those details.
        </Text>
      ) : null}

      {hasActive ? (
        <Pressable
          onPress={onClear}
          style={styles.clearButton}
          accessibilityRole="button"
          accessibilityLabel="Clear all filters"
        >
          <Icon name="close-circle-outline" size={18} color={C.primaryStrong} />
          <Text style={styles.clearText}>Clear all filters</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

/* =======================================================
   RESULTS SCREEN MAIN COMPONENT
======================================================= */
export default function ResultsScreen({ route }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showToast } = useToast();
  const params = route?.params ?? {};

  // Form input states
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [fromCoords, setFromCoords] = useState(null);
  const [toCoords, setToCoords] = useState(null);
  const [date, setDate] = useState(String(params.date ?? tomorrowISO()));
  const [passengers, setPassengers] = useState(
    Math.max(1, Number(params.passengers) || 1)
  );

  // Calendar
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Search Results & UI states
  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchOpen, setSearchOpen] = useState(true);
  const [searchError, setSearchError] = useState('');
  const [apiError, setApiError] = useState('');
  const [navigatingRideId, setNavigatingRideId] = useState(null);

  useFocusEffect(
    useCallback(() => {
      setNavigatingRideId(null);
    }, [])
  );

  // Filters
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState(INITIAL_FILTERS);

  const minimumDate = useMemo(() => getTodayLocalDate(), []);

  const selectedCalendarDate = useMemo(() => {
    const parsed = parseLocalDate(date);
    if (!parsed || parsed < minimumDate) return minimumDate;
    return parsed;
  }, [date, minimumDate]);

  /* -------------------------------------------------------
     MAP PICKER HANDLERS
  ------------------------------------------------------- */
  function openMapPicker(type) {
    const isOrigin = type === 'origin';
    const setCoords = isOrigin ? setFromCoords : setToCoords;
    const setName = isOrigin ? setFrom : setTo;

    setMapPickerSelectionHandler((location) => {
      setCoords({
        latitude: location.latitude,
        longitude: location.longitude,
      });

      setName(
        location.placeName ||
          `Selected (${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)})`
      );
    });

    const initial =
      (isOrigin ? fromCoords : toCoords) || DEFAULT_MAP_CENTER;

    router.push({
      pathname: '/map-picker',
      params: {
        latitude: String(initial.latitude),
        longitude: String(initial.longitude),
        placeName: isOrigin ? from : to,
      },
    });
  }

  function swapLocations() {
    setFrom(to);
    setTo(from);
    setFromCoords(toCoords);
    setToCoords(fromCoords);
  }

  function handleDateChange(event, selectedDate) {
    setShowDatePicker(false);
    if (event.type === 'set' && selectedDate) {
      const formattedDate = formatDateForBackend(selectedDate);
      setDate(formattedDate);
      setSearchError('');
      setApiError('');
    }
  }

  /* -------------------------------------------------------
     CORE SEARCH EXECUTION
  ------------------------------------------------------- */
  const handleSearch = useCallback(async () => {
    const cleanDate = date.trim();

    if (!fromCoords || !toCoords) {
      setSearchError(
        'Choose a suggestion (or use the pin button) for both origin and destination.'
      );
      return;
    }

    if (
      fromCoords.latitude === toCoords.latitude &&
      fromCoords.longitude === toCoords.longitude
    ) {
      setSearchError('Origin and destination must be different.');
      return;
    }

    if (!isValidDate(cleanDate)) {
      setSearchError('Please select a valid travel date.');
      return;
    }

    if (isPastDate(cleanDate)) {
      setSearchError(
        'Travel date cannot be in the past. Please select today or a future date.'
      );
      return;
    }

    setSearchError('');
    setApiError('');
    setHasSearched(true);
    setSearchOpen(false);
    setLoading(true);
    setRides([]);

    try {
      // Calls centralized service (Axios interceptor injects Bearer token)
      const rows = await searchAvailableRides({
        pickup: fromCoords,
        dropoff: toCoords,
        departureDate: cleanDate,
        seats: passengers,
        maxDistanceMeters: 5000,
      });

      setRides(rows.map((row) => mapBackendRide(row, cleanDate)));
    } catch (err) {
      console.log('Ride search error:', err?.message);
      setApiError(err?.message || 'Something went wrong. Please try again.');
      showToast({
        type: 'error',
        title: 'Search Failed',
        message: err?.message || 'Could not fetch rides. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  }, [fromCoords, toCoords, date, passengers, showToast]);

  /* -------------------------------------------------------
     FILTER CALCULATION
  ------------------------------------------------------- */
  const visibleRides = useMemo(() => {
    return (rides || []).filter((ride) => {
      const hasAC = getRideHasAC(ride);
      if (filters.ac !== 'any' && hasAC === null) return false;
      if (filters.ac === 'ac' && !hasAC) return false;
      if (filters.ac === 'noac' && hasAC) return false;

      if (
        filters.types.length > 0 &&
        (!getRideVehicleType(ride) || !filters.types.includes(getRideVehicleType(ride)))
      ) {
        return false;
      }

      return true;
    });
  }, [rides, filters]);

  const activeFilterCount =
    (filters.ac !== 'any' ? 1 : 0) + filters.types.length;
  const acFilterAvailable = rides.some((ride) => getRideHasAC(ride) !== null);
  const vehicleFiltersAvailable = rides.some((ride) => getRideVehicleType(ride) !== null);

  const clearFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
  }, []);

  const renderItem = useCallback(
    ({ item }) => (
      <MemoRouteCard
        ride={item}
        isNavigating={navigatingRideId === String(item.id ?? item._id ?? 'navigating')}
        navigationPending={!!navigatingRideId}
        onPress={() => {
          if (navigatingRideId) return; // Prevent duplicate rapid taps

          const rideKey = String(item.id ?? item._id ?? 'navigating');
          setNavigatingRideId(rideKey);

          const raw = item.rawRide || {};
          const driverId =
            item.driverId ||
            raw.driver_id ||
            raw.driverID ||
            raw.driverId ||
            item.driver?.id ||
            item.driver?._id;

          const vehicleId =
            item.vehicleId ||
            raw.vehicle_id ||
            raw.vehicalID ||
            raw.vehicleId ||
            raw.vehicalId ||
            item.vehicle?.id ||
            item.vehicle?._id;

          const rideDetails = {
            ...raw,
            ...item,
            // Normalized driver and vehicle IDs
            driver_id: driverId,
            driverID: driverId,
            driverId,
            vehicle_id: vehicleId,
            vehicalID: vehicleId,
            vehicleId,

            // New backend fields
            intermediate_stops: item.intermediateStops || raw.intermediate_stops || [],
            intermediateStops: item.intermediateStops || raw.intermediate_stops || [],
            ride_preferences: item.ridePreferences || raw.ride_preferences || {},
            ridePreferences: item.ridePreferences || raw.ride_preferences || {},
            max_passenger_waiting_minutes: item.maxPassengerWaitingMinutes ?? raw.max_passenger_waiting_minutes ?? 10,
            maxPassengerWaitingMinutes: item.maxPassengerWaitingMinutes ?? raw.max_passenger_waiting_minutes ?? 10,

            // Normalized route endpoints
            origin_name: item.from || raw.origin_name || raw.origin?.name || raw.origin,
            destination_name: item.to || raw.destination_name || raw.destination?.name || raw.destination,
            from: item.from,
            to: item.to,

            // Normalized pricing and seat availability
            price_per_seat: item.pricePerSeat ?? raw.price_per_seat ?? raw.pricePerSeat,
            pricePerSeat: item.pricePerSeat ?? raw.price_per_seat ?? raw.pricePerSeat,
            available_seats: item.seatsFree ?? raw.available_seats ?? raw.availableSeats,
            availableSeats: item.seatsFree ?? raw.available_seats ?? raw.availableSeats,
            seatsFree: item.seatsFree,

            // Normalized departures and timings
            departure_at:
              raw.departure_at ||
              raw.departureAt ||
              (item.date ? `${item.date}T${item.departureTime || '00:00'}` : undefined),
            departureTime: item.departureTime,
            date: item.date,

            // Metrics
            full_route_distance_meters:
              raw.full_route_distance_meters ?? raw.distanceMeters ?? item.rideDistanceMeters,
            full_route_duration_seconds: raw.full_route_duration_seconds ?? raw.durationSeconds,
            ride_distance_meters:
              raw.ride_distance_meters ?? item.rideDistanceMeters ?? raw.distanceMeters,
            pickup_distance_meters: item.pickupDistanceMeters ?? raw.pickup_distance_meters,
            dropoff_distance_meters: item.dropoffDistanceMeters ?? raw.dropoff_distance_meters,

            // Map markers and route geometry
            suggested_pickup: item.suggestedPickup || raw.suggested_pickup || fromCoords,
            suggested_dropoff: item.suggestedDropoff || raw.suggested_dropoff || toCoords,
            matched_route_segment:
              item.matchedRouteSegment || raw.matched_route_segment || raw.geometry,

            // Search coordinates passed as fallback
            searchPickup: fromCoords,
            searchDropoff: toCoords,
          };

          requestAnimationFrame(() => {
            try {
              router.push({
                pathname: '/ride-details',
                params: {
                  ride: JSON.stringify(rideDetails),
                  passengers: String(passengers),
                },
              });
            } catch (err) {
              setNavigatingRideId(null);
              showToast({
                type: 'error',
                title: 'Navigation Error',
                message: 'Could not open ride details. Please try again.',
              });
            }
          });
        }}
      />
    ),
    [router, passengers, fromCoords, toCoords, navigatingRideId, showToast]
  );

  /* -------------------------------------------------------
     HEADER WITH CONTROLS & INPUTS
  ------------------------------------------------------- */
  const header = (
    <SafeAreaView edges={['top']}>
      <View style={styles.headerWrap}>
        <PressScale
          onPress={() => setSearchOpen((open) => !open)}
          label={searchOpen ? 'Hide ride search' : 'Search for rides'}
          state={{ expanded: searchOpen }}
          style={styles.searchToggleButton}
          pressedStyle={styles.secondaryPressed}
        >
          <Icon
            name={searchOpen ? 'close' : 'magnify'}
            size={20}
            color={C.primaryStrong}
          />
          <Text style={styles.searchToggleText}>
            {searchOpen ? 'Close search' : 'Search rides'}
          </Text>
          <Icon
            name={searchOpen ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={C.primaryStrong}
          />
        </PressScale>

        {searchOpen && (
          <View style={styles.searchCard}>
            <View style={styles.searchHeadingRow}>
              <View style={styles.searchHeadingIcon}>
                <Icon
                  name="map-search-outline"
                  size={21}
                  color={C.primaryStrong}
                />
              </View>
              <View style={styles.searchHeadingText}>
                <Text style={styles.searchHeading} accessibilityRole="header">Find your ride</Text>
                <Text style={styles.searchSubheading}>
                  Search places or pick them on the map
                </Text>
              </View>
            </View>

            {/* ORIGIN & DESTINATION INPUTS */}
            <View style={styles.inputsWrap}>
              <PlaceInput
                appearance="skyMobility"
                label="Origin"
                color={C.success}
                value={from}
                hasCoords={!!fromCoords}
                onChangeText={(t) => {
                  setFrom(t);
                  setFromCoords(null);
                }}
                onSelect={(p) => {
                  setFrom(p.name);
                  setFromCoords({
                    latitude: p.latitude,
                    longitude: p.longitude,
                  });
                }}
                onPickMap={() => openMapPicker('origin')}
              />

              <Pressable
                style={styles.swapBtn}
                onPress={swapLocations}
                accessibilityRole="button"
                accessibilityLabel="Swap origin and destination"
              >
                <Icon name="swap-vertical" size={20} color={C.primaryStrong} />
              </Pressable>

              <PlaceInput
                appearance="skyMobility"
                label="Destination"
                color={C.error}
                value={to}
                hasCoords={!!toCoords}
                onChangeText={(t) => {
                  setTo(t);
                  setToCoords(null);
                }}
                onSelect={(p) => {
                  setTo(p.name);
                  setToCoords({
                    latitude: p.latitude,
                    longitude: p.longitude,
                  });
                }}
                onPickMap={() => openMapPicker('destination')}
              />
            </View>

            {/* TRAVEL DATE CALENDAR */}
            <View style={[styles.inputGroup, styles.dateGroup]}>
              <Text style={styles.inputLabel}>TRAVEL DATE</Text>
              <Pressable
                style={styles.inputShell}
                onPress={() => setShowDatePicker(true)}
                accessibilityRole="button"
                accessibilityLabel={`Select travel date, ${date}`}
              >
                <Icon
                  name="calendar-month-outline"
                  size={20}
                  color={C.primaryStrong}
                />
                <View style={styles.dateTextContainer}>
                  <Text style={styles.dateValue}>{date}</Text>
                  <Text style={styles.dateHint}>
                    Tap to choose your travel date
                  </Text>
                </View>
                <Icon name="chevron-down" size={20} color={C.textMuted} />
              </Pressable>

              {showDatePicker && (
                <DateTimePicker
                  value={selectedCalendarDate}
                  mode="date"
                  display="default"
                  minimumDate={minimumDate}
                  onChange={handleDateChange}
                />
              )}
            </View>

            {/* PASSENGERS STEPPER */}
            <View style={styles.passengerRow}>
              <View style={styles.passengerInfo}>
                <View style={styles.passengerIcon}>
                  <Icon
                    name="account-multiple-outline"
                    size={20}
                    color={C.primaryStrong}
                  />
                </View>
                <View style={styles.passengerCopy}>
                  <Text style={styles.passengerTitle}>Passengers</Text>
                  <Text style={styles.passengerHint}>
                    How many seats do you need?
                  </Text>
                </View>
              </View>

              <View style={styles.stepper}>
                <Pressable
                  onPress={() =>
                    setPassengers((count) => Math.max(1, count - 1))
                  }
                  style={[styles.stepperButton, passengers <= 1 && styles.stepperButtonDisabled]}
                  accessibilityRole="button"
                  accessibilityLabel="Remove one passenger"
                  accessibilityState={{ disabled: passengers <= 1 }}
                  disabled={passengers <= 1}
                >
                  <Icon
                    name="minus"
                    size={18}
                    color={passengers <= 1 ? C.disabledText : C.primaryStrong}
                  />
                </Pressable>

                <Text style={styles.passengerCount}>{passengers}</Text>

                <Pressable
                  onPress={() =>
                    setPassengers((count) => Math.min(12, count + 1))
                  }
                  style={[styles.stepperButton, passengers >= 12 && styles.stepperButtonDisabled]}
                  accessibilityRole="button"
                  accessibilityLabel="Add one passenger"
                  accessibilityState={{ disabled: passengers >= 12 }}
                  disabled={passengers >= 12}
                >
                  <Icon
                    name="plus"
                    size={18}
                    color={passengers >= 12 ? C.disabledText : C.primaryStrong}
                  />
                </Pressable>
              </View>
            </View>

            {/* VALIDATION ERROR */}
            {searchError ? (
              <View style={styles.searchError} accessibilityLiveRegion="polite">
                <Icon
                  name="alert-circle-outline"
                  size={18}
                  color={C.error}
                />
                <Text style={styles.searchErrorText}>{searchError}</Text>
              </View>
            ) : null}

            {/* SEARCH BUTTON */}
            <PressScale
              onPress={handleSearch}
              disabled={loading}
              label="Search available rides"
              state={{ busy: loading }}
              pressedStyle={styles.primaryPressed}
              style={[
                styles.searchButton,
                loading && styles.searchButtonDisabled,
              ]}
            >
              {loading ? (
                <ActivityIndicator color={C.textSecondary} />
              ) : (
                <>
                  <Icon name="magnify" size={20} color={C.onPrimary} />
                  <Text style={styles.searchButtonText}>Search rides</Text>
                </>
              )}
            </PressScale>
          </View>
        )}

        {/* RESULTS HEADER & FILTER BUTTON */}
        {hasSearched && !loading && !apiError ? (
          <>
            <View style={styles.titleRow}>
              <View style={styles.titleText}>
                <Text style={styles.resultsTitle} accessibilityRole="header">
                  Available rides
                </Text>
                <Text style={styles.resultsCount} accessibilityLiveRegion="polite">
                  {activeFilterCount > 0
                    ? `${visibleRides.length} of ${rides.length} rides`
                    : `${rides.length} ${
                        rides.length === 1 ? 'ride' : 'rides'
                      } found`}
                </Text>
              </View>

              <PressScale
                onPress={() => setFiltersOpen((prev) => !prev)}
                label={
                  activeFilterCount > 0
                    ? `Filters, ${activeFilterCount} active`
                    : 'Filters'
                }
                state={{ expanded: filtersOpen }}
                pressedStyle={styles.secondaryPressed}
                style={[
                  styles.filterButton,
                  (filtersOpen || activeFilterCount > 0) &&
                    styles.filterButtonOn,
                ]}
              >
                <Icon name="tune-variant" size={18} color={C.primaryStrong} />
                <Text style={styles.filterButtonText}>Filters</Text>
                {activeFilterCount > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{activeFilterCount}</Text>
                  </View>
                )}
              </PressScale>
            </View>

            <FilterPanel
              open={filtersOpen}
              filters={filters}
              onChange={setFilters}
              onClear={clearFilters}
              acFilterAvailable={acFilterAvailable}
              vehicleFiltersAvailable={vehicleFiltersAvailable}
            />
          </>
        ) : null}
      </View>
    </SafeAreaView>
  );

  /* -------------------------------------------------------
     EMPTY & ERROR STATES
  ------------------------------------------------------- */
  const filteredOut = rides.length > 0 && visibleRides.length === 0;

  const emptyComponent = loading ? (
    <ResultsLoading />
  ) : apiError ? (
    <View style={styles.empty}>
      <View
        style={[
          styles.emptyIcon,
          { backgroundColor: C.errorLight },
        ]}
      >
        <Icon name="wifi-off" size={44} color={C.error} />
      </View>
      <Text style={styles.emptyTitle}>Couldn't search rides</Text>
      <Text style={styles.emptyText}>{apiError}</Text>
      <PressScale
        onPress={handleSearch}
        label="Try again"
        style={styles.button}
        pressedStyle={styles.primaryPressed}
      >
        <Text style={styles.buttonText}>Try again</Text>
      </PressScale>
    </View>
  ) : !hasSearched ? (
    <PreSearchWelcome />
  ) : (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon
          name={filteredOut ? 'filter-off-outline' : 'car-off'}
          size={44}
          color={C.primaryStrong}
        />
      </View>
      <Text style={styles.emptyTitle}>
        {filteredOut ? 'No rides match your filters' : 'No rides found'}
      </Text>
      <Text style={styles.emptyText}>
        {filteredOut
          ? 'Try turning off a filter to see more rides.'
          : 'There are no rides for these places on this date. Try another date or location.'}
      </Text>
      <PressScale
        onPress={filteredOut ? clearFilters : () => setSearchOpen(true)}
        label={filteredOut ? 'Clear filters' : 'Change search'}
        style={styles.button}
        pressedStyle={styles.primaryPressed}
      >
        <Text style={styles.buttonText}>
          {filteredOut ? 'Clear filters' : 'Change search'}
        </Text>
      </PressScale>
    </View>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 120 },
        ]}
        data={hasSearched && !apiError ? visibleRides : []}
        keyExtractor={(item, index) =>
          String(item.id ?? item._id ?? `ride-${index}`)
        }
        ListHeaderComponent={header}
        ListEmptyComponent={emptyComponent}
        accessibilityState={{ busy: loading }}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      />
    </View>
  );
}

/* =======================================================
   STYLES
======================================================= */
const welcomeStyles = StyleSheet.create({
  container: {
    paddingBottom: SP.xl,
  },
  heroCard: {
    borderRadius: R.md,
    overflow: 'hidden',
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  heroImage: {
    width: '100%',
    height: 156,
  },
  heroBody: {
    padding: SP.lg,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    paddingHorizontal: SP.md,
    paddingVertical: SP.xs,
    borderRadius: R.pill,
    backgroundColor: C.primaryLight,
  },
  heroBadgeText: {
    color: C.primaryStrong,
    fontSize: 12,
    fontWeight: '700',
    marginLeft: SP.xs,
    flexShrink: 1,
  },
  heroCopy: {
    marginTop: SP.md,
  },
  heroTitle: {
    color: C.text,
    fontSize: 28,
    fontWeight: '700',
  },
  heroSubtitle: {
    color: C.textSecondary,
    fontSize: 14,
    marginTop: SP.sm,
  },
  routeDecoration: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SP.md,
    width: 170,
  },
  routePoint: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeLine: {
    flex: 1,
    height: 2,
    backgroundColor: C.border,
  },
  routePointEnd: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeCar: {
    position: 'absolute',
    left: 69,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.primary,
    borderWidth: 2,
    borderColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  introRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderRadius: R.md,
    padding: SP.lg,
    marginTop: SP.lg,
    borderWidth: 1,
    borderColor: C.border,
  },
  introIcon: {
    width: 46,
    height: 46,
    borderRadius: R.md,
    backgroundColor: C.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SP.md,
  },
  introCopy: {
    flex: 1,
  },
  introTitle: {
    color: C.text,
    fontSize: 15,
    fontWeight: '800',
  },
  introText: {
    color: C.textMuted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  featureGrid: {
    flexDirection: 'row',
    marginTop: SP.md,
    flexWrap: 'wrap',
    gap: SP.sm,
  },
  featureCard: {
    flexGrow: 1,
    flexBasis: 136,
    backgroundColor: C.surface,
    borderRadius: R.md,
    padding: SP.md,
    borderWidth: 1,
    borderColor: C.border,
  },
  featureIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SP.sm,
  },
  featureTitle: {
    color: C.text,
    fontSize: 12,
    fontWeight: '800',
  },
  featureText: {
    color: C.textMuted,
    fontSize: 13,
    marginTop: SP.xs,
  },
  searchHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SP.lg,
    paddingHorizontal: SP.sm,
  },
  searchHintText: {
    color: C.primaryStrong,
    fontSize: 12,
    fontWeight: '700',
    marginLeft: SP.sm,
    flexShrink: 1,
    textAlign: 'center',
  },
});

const cardStyles = StyleSheet.create({
  card: {
    backgroundColor: C.surface,
    borderRadius: R.md,
    marginBottom: SP.lg,
    borderWidth: 1,
    borderColor: C.border,
    ...SHADOW,
  },
  cardPressArea: { padding: SP.lg, borderRadius: R.md },
  cardPressed: { backgroundColor: C.primaryLight },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: SP.md,
  },
  timeWrap: { flexGrow: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center' },
  timeCopy: { flexShrink: 1 },
  timeIcon: {
    width: 38,
    height: 38,
    borderRadius: R.sm,
    backgroundColor: C.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SP.md,
  },
  routeEyebrow: {
    color: C.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  departureTime: {
    color: C.text,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 1,
  },
  priceBox: {
    flexShrink: 1,
    backgroundColor: C.primaryLight,
    paddingVertical: SP.xs,
    paddingHorizontal: SP.md,
    borderRadius: R.sm,
  },
  price: { fontSize: 20, fontWeight: '700', color: C.text },
  perSeat: { fontSize: 12, color: C.textMuted, marginTop: 1 },
  timeline: { marginTop: SP.lg },
  stop: { flexDirection: 'row', alignItems: 'center', minHeight: 26 },
  dotCol: { width: 24, alignItems: 'center', justifyContent: 'center' },
  dotFrom: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: C.primaryStrong,
    backgroundColor: C.surface,
  },
  line: { width: 2, height: 22, backgroundColor: C.divider },
  place: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: C.text,
    marginLeft: SP.sm,
  },
  distanceTextWrap: { marginLeft: SP.sm, minHeight: 22, justifyContent: 'center' },
  distanceText: { color: C.textMuted, fontSize: 12, fontWeight: '600' },
  driverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: C.border,
    marginTop: SP.md,
    paddingTop: SP.md,
  },
  driverAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SP.md,
  },
  driverInitial: { color: C.primaryStrong, fontSize: 15, fontWeight: '800' },
  driverInfo: { flex: 1, paddingRight: SP.sm },
  driverName: { color: C.text, fontSize: 14, fontWeight: '800' },
  driverRole: { color: C.textMuted, fontSize: 11, fontWeight: '600', marginTop: 1 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: SP.md },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SP.md,
    minHeight: 32,
    paddingVertical: SP.xs,
    borderRadius: R.pill,
    marginRight: SP.sm,
    marginBottom: SP.sm,
    maxWidth: '100%',
  },
  pillText: { fontSize: 13, fontWeight: '700', marginLeft: 5, flexShrink: 1 },
  prefRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SP.sm, marginBottom: SP.md },
  prefLabel: {
    color: C.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginRight: SP.sm,
  },
  prefIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    minHeight: 30,
    paddingHorizontal: SP.sm,
    paddingVertical: SP.xs,
    borderRadius: R.sm,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.background,
    borderRadius: R.md,
    paddingVertical: SP.md,
    paddingLeft: SP.md,
    paddingRight: SP.sm,
  },
  activityItem: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  activityText: { color: C.textSecondary, fontSize: 13, fontWeight: '600', marginLeft: SP.xs, flexShrink: 1 },
  activityDivider: { width: 1, height: 22, backgroundColor: C.border, marginHorizontal: SP.sm },
  openingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: SP.md,
    marginTop: SP.md,
    borderTopWidth: 1,
    borderTopColor: C.divider,
  },
  openingText: {
    color: C.primaryStrong,
    fontSize: 13,
    fontWeight: '700',
    marginLeft: SP.sm,
  },
});

const skelStyles = StyleSheet.create({
  card: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    padding: SP.lg,
    marginBottom: SP.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: C.border,
    ...SHADOW,
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  skelLine: {
    width: 2,
    height: 18,
    backgroundColor: SKEL_BASE,
    marginLeft: 6,
    marginVertical: 4,
  },
  sweep: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.primaryLight,
    borderRadius: R.pill,
    paddingVertical: SP.sm,
    paddingHorizontal: SP.lg,
    alignSelf: 'center',
    marginBottom: SP.lg,
  },
  bannerText: {
    color: C.primaryStrong,
    fontSize: 13,
    fontWeight: '800',
    marginLeft: SP.sm,
  },
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  screen: {
    flex: 1,
    backgroundColor: C.background,
  },
  content: {
    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    paddingHorizontal: SP.xl,
    paddingTop: SP.lg,
    flexGrow: 1,
  },
  headerWrap: {
    zIndex: 10,
  },
  loadingText: {
    fontSize: 15,
    color: C.textMuted,
    marginTop: SP.md,
  },
  searchToggleButton: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.primaryLight,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    paddingHorizontal: SP.lg,
    marginBottom: SP.md,
  },
  secondaryPressed: {
    backgroundColor: C.primaryLight,
    borderColor: C.primaryStrong,
  },
  searchToggleText: {
    color: C.primaryStrong,
    fontSize: 15,
    fontWeight: '800',
    marginHorizontal: SP.sm,
    flex: 1,
    textAlign: 'center',
  },
  searchCard: {
    backgroundColor: C.surface,
    borderRadius: R.md,
    padding: SP.lg,
    marginBottom: SP.xl,
    zIndex: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  searchHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SP.xl,
  },
  searchHeadingIcon: {
    width: 44,
    height: 44,
    borderRadius: R.md,
    backgroundColor: C.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SP.md,
  },
  searchHeadingText: {
    flex: 1,
  },
  searchHeading: {
    fontSize: 26,
    fontWeight: '700',
    color: C.text,
  },
  searchSubheading: {
    fontSize: 13,
    color: C.textMuted,
    marginTop: 2,
  },
  inputsWrap: {
    zIndex: 20,
  },
  swapBtn: {
    alignSelf: 'flex-end',
    width: 48,
    height: 48,
    borderRadius: R.md,
    backgroundColor: C.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SP.md,
    marginVertical: SP.xs,
    zIndex: 2,
    borderWidth: 1,
    borderColor: C.border,
  },
  inputGroup: {
    marginBottom: SP.md,
  },
  dateGroup: {
    marginTop: SP.lg,
    zIndex: 1,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: C.textMuted,
    marginBottom: SP.xs,
  },
  inputShell: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.borderStrong,
    borderRadius: R.sm,
    backgroundColor: C.surface,
    paddingHorizontal: SP.md,
  },
  dateTextContainer: {
    flex: 1,
    marginLeft: SP.sm,
  },
  dateValue: {
    color: C.text,
    fontSize: 15,
    fontWeight: '700',
  },
  dateHint: {
    color: C.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  passengerRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: C.divider,
    marginTop: SP.xs,
    paddingTop: SP.md,
    flexWrap: 'wrap',
    gap: SP.sm,
    zIndex: 1,
  },
  passengerInfo: {
    flexGrow: 1,
    flexBasis: 144,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: SP.sm,
  },
  passengerCopy: { flexShrink: 1 },
  passengerIcon: {
    width: 40,
    height: 40,
    borderRadius: R.md,
    backgroundColor: C.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SP.sm,
  },
  passengerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: C.text,
  },
  passengerHint: {
    fontSize: 11,
    color: C.textMuted,
    marginTop: 2,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.pill,
    padding: 3,
  },
  stepperButton: {
    width: 48,
    height: 48,
    borderRadius: R.pill,
    backgroundColor: C.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperButtonDisabled: {
    backgroundColor: C.disabled,
  },
  passengerCount: {
    minWidth: 34,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '800',
    color: C.text,
  },
  searchError: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.errorLight,
    borderRadius: R.md,
    padding: SP.md,
    marginTop: SP.md,
  },
  searchErrorText: {
    flex: 1,
    color: C.text,
    fontSize: 12,
    fontWeight: '600',
    marginLeft: SP.sm,
  },
  searchButton: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.primary,
    borderRadius: R.sm,
    marginTop: SP.lg,
    paddingHorizontal: SP.md,
    paddingVertical: SP.sm,
  },
  primaryPressed: {
    backgroundColor: C.primaryPressed,
  },
  searchButtonDisabled: {
    backgroundColor: C.disabled,
  },
  searchButtonText: {
    color: C.onPrimary,
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '800',
    marginLeft: SP.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SP.md,
  },
  titleText: {
    flex: 1,
    paddingRight: SP.md,
  },
  resultsTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
    color: C.text,
    letterSpacing: -0.3,
  },
  resultsCount: {
    fontSize: 13,
    color: C.textMuted,
    marginTop: 2,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: SP.lg,
    borderRadius: R.pill,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  filterButtonOn: {
    backgroundColor: C.primaryLight,
    borderColor: C.primaryStrong,
  },
  filterButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: C.primaryStrong,
    marginLeft: SP.sm,
  },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: C.primaryStrong,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    marginLeft: SP.sm,
  },
  badgeText: {
    color: C.surface,
    fontSize: 12,
    fontWeight: '800',
  },
  filterCard: {
    backgroundColor: C.surface,
    borderRadius: R.md,
    padding: SP.lg,
    marginBottom: SP.lg,
    borderWidth: 1,
    borderColor: C.border,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: C.text,
    marginBottom: SP.sm,
  },
  filterLabelSpaced: {
    marginTop: SP.xl,
  },
  filterUnavailable: {
    color: C.textMuted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: SP.sm,
  },
  filterDisabled: {
    opacity: 0.45,
  },
  segWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: C.primaryLight,
    borderRadius: R.md,
    padding: SP.xs,
    gap: SP.xs,
  },
  seg: {
    flexGrow: 1,
    flexBasis: 68,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: R.pill,
  },
  segOn: {
    backgroundColor: C.primary,
  },
  segText: {
    fontSize: 14,
    fontWeight: '700',
    color: C.primaryStrong,
    marginLeft: 6,
  },
  segTextOn: {
    color: C.onPrimary,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: SP.lg,
    borderRadius: R.pill,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    marginRight: SP.sm,
    marginBottom: SP.sm,
  },
  chipOn: {
    backgroundColor: C.primaryLight,
    borderColor: C.primaryStrong,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '500',
    color: C.text,
    marginLeft: 6,
  },
  chipTextOn: {
    color: C.primaryStrong,
    fontWeight: '700',
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    minHeight: 48,
    marginTop: SP.xs,
  },
  clearText: {
    color: C.primaryStrong,
    fontSize: 15,
    fontWeight: '700',
    marginLeft: 6,
  },
  empty: {
    alignItems: 'center',
    marginTop: SP.xxxl,
    paddingHorizontal: SP.md,
  },
  emptyIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: C.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: C.text,
    marginTop: SP.xl,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 15,
    lineHeight: 22,
    color: C.textMuted,
    marginTop: SP.sm,
    textAlign: 'center',
  },
  button: {
    minHeight: 52,
    borderRadius: R.sm,
    backgroundColor: C.primary,
    paddingVertical: SP.sm,
    paddingHorizontal: SP.xxxl,
    marginTop: SP.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: C.onPrimary,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
  },
});
