
import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  StatusBar,
  StyleSheet,
  Modal,
  Pressable,
  PanResponder,
  useWindowDimensions,
} from 'react-native';

import { useLocalSearchParams, useRouter } from 'expo-router';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import {
  Ban, CalendarDays, Cigarette, CigaretteOff, CircleQuestionMark, Clock3,
  Luggage, Music2, PawPrint, UsersRound, Utensils,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { getDriverVehicleDetails } from '../api/vehicleApi';
import { colors as baseColors, dashboardColors as colors, freshMobility } from '../theme/colors';
import { withAlpha } from '../components/ui';
import styles from '../theme/ride-details.styles';
import { BackgroundCircles, useAppFonts, withFont } from '../components/ride/rideDesign';
import { useToast } from '../context/ToastContext';
import DetailSkeleton from '../components/common/DetailSkeleton';
import useProfile from '../hooks/useProfile';

/* =====================================================
   FORMATTERS & HELPERS
===================================================== */

const formatDistance = (meters) => {
  const value = Number(meters);

  if (meters == null || meters === '' || !Number.isFinite(value) || value < 0) {
    return 'Not available';
  }

  return value >= 1000
    ? `${(value / 1000).toFixed(1)} km`
    : `${Math.round(value)} m`;
};

const formatDuration = (seconds) => {
  const value = Number(seconds);

  if (!Number.isFinite(value) || value <= 0) {
    return 'Not available';
  }

  const hours = Math.floor(value / 3600);
  const minutes = Math.round((value % 3600) / 60);

  if (hours === 0) return `${minutes} min`;

  return `${hours} hr ${minutes} min`;
};

const formatDeparture = (date) => {
  if (!date) return 'Not available';

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return String(date);
  }

  return parsedDate.toLocaleString([], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatDateOfBirth = (date) => {
  if (!date) return 'Not available';

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return String(date);
  }

  return parsedDate.toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

// Accept the existing coordinate shapes and avoid rendering a false zero point for missing data.
const getGeoJsonCoordinate = (point) => {
  if (!point) return null;

  const candidates = [
    [point.latitude, point.longitude],
    [point.lat, point.lng],
    [point.coordinates?.[1], point.coordinates?.[0]],
  ];
  for (const [latitude, longitude] of candidates) {
    if (latitude == null || longitude == null || latitude === '' || longitude === '') continue;
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180) {
      return { latitude: lat, longitude: lng };
    }
  }

  return null;
};

const getRouteCoordinates = (segment) => {
  if (!segment) return [];

  let list = null;

  if (Array.isArray(segment)) {
    list = segment;
  } else if (Array.isArray(segment.coordinates)) {
    list = segment.coordinates;
  } else if (Array.isArray(segment.geometry?.coordinates)) {
    list = segment.geometry.coordinates;
  }

  if (!Array.isArray(list)) return [];

  return list
    .map((item) => {
      if (!item) return null;

      if (Array.isArray(item) && item.length >= 2) {
        return {
          latitude: Number(item[1]),
          longitude: Number(item[0]),
        };
      }

      if (
        Number.isFinite(item.latitude) &&
        Number.isFinite(item.longitude)
      ) {
        return {
          latitude: item.latitude,
          longitude: item.longitude,
        };
      }

      return null;
    })
    .filter(Boolean);
};

/* =====================================================
   REUSABLE SUBCOMPONENTS
===================================================== */

const DetailRow = ({ label, value, icon }) => (
  <View style={styles.detailRow}>
    <View style={styles.detailLeft}>
      {icon ? (
        <Ionicons
          name={icon}
          size={17}
          color={colors.primary}
        />
      ) : null}

      <Text style={styles.detailLabel}>{label}</Text>
    </View>

    <Text style={styles.detailValue}>
      {value !== undefined && value !== null && value !== ''
        ? String(value)
        : 'Not available'}
    </Text>
  </View>
);

// Give each section a compact icon and a readable heading.
const SectionTitle = ({ title, subtitle, icon }) => (
  <View style={styles.sectionHeader}>
    <View style={styles.sectionIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Ionicons name={icon} size={18} color={freshMobility.warningForeground} />
    </View>

    <View style={styles.sectionHeadingText}>
      <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>

      {subtitle ? (
        <Text style={styles.sectionSubtitle}>{subtitle}</Text>
      ) : null}
    </View>
  </View>
);

// Reveal secondary information without adding large cards to the initial view.
function DisclosureRow({ label, icon, expanded, onPress }) {
  return (
    <TouchableOpacity
      style={styles.disclosure}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      onPress={onPress}
    >
      <Ionicons name={icon} size={20} color={colors.primaryDark} />
      <Text style={styles.disclosureLabel}>{label}</Text>
      <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.primaryDark} />
    </TouchableOpacity>
  );
}

const LoadingSection = () => <DetailSkeleton />;

const RULE_TONES = {
  allowed: colors.successForeground,
  conditional: freshMobility.warningForeground,
  restricted: colors.dangerForeground,
  neutral: colors.textSecondary,
};

const RULE_OPTIONS = {
  allowed: ['Allowed', 'allowed'],
  not_allowed: ['Not allowed', 'restricted'],
  ask_first: ['Ask first', 'conditional'],
  any: ['Anyone', 'neutral'],
  women_only: ['Women only', 'restricted'],
  men_only: ['Men only', 'restricted'],
  quiet: ['Quiet ride', 'restricted'],
  standard: ['Standard', 'neutral'],
  small_only: ['Small bags only', 'restricted'],
  large_allowed: ['Large bags allowed', 'allowed'],
};

// Translate the supplied ride rules into readable values and semantic outline icons.
function buildRideRules(preferences, waitingMinutes) {
  const fields = [
    ['pets', 'Pets', PawPrint],
    ['gender', 'Passenger gender', UsersRound],
    ['smoking', 'Smoking', Cigarette],
    ['food', 'Food & drinks', Utensils],
    ['music', 'Music', Music2],
    ['luggage', 'Luggage', Luggage],
  ];

  const rules = fields.map(([key, label, icon]) => {
    const option = Object.hasOwn(RULE_OPTIONS, preferences[key]) ? RULE_OPTIONS[preferences[key]] : null;
    const [value, tone] = option ?? ['Not specified', 'neutral'];
    return {
      key, label, value, tone,
      icon: key === 'smoking' && tone === 'restricted' ? CigaretteOff : icon,
      specified: Boolean(option),
    };
  });

  const min = preferences.minAge ?? preferences.min_age;
  const max = preferences.maxAge ?? preferences.max_age;
  const age = min && max ? `${min}–${max} years` : min ? `Min ${min} years` : max ? `Max ${max} years` : 'No age limit specified';
  return [
    ...rules,
    { key: 'age', label: 'Age restriction', icon: CalendarDays, value: age, tone: 'restricted', specified: Boolean(min || max) },
    {
      key: 'wait', label: 'Max pickup wait', icon: Clock3,
      value: `${waitingMinutes} min`, tone: 'neutral', specified: Number.isFinite(waitingMinutes),
    },
  ].filter(({ specified }) => specified);
}

// Pair the icon and its semantic marker with the actual ride rule.
function RuleItem({ icon: Glyph, label, value, tone, singleColumn }) {
  const color = RULE_TONES[tone];
  const StatusGlyph = tone === 'conditional' ? CircleQuestionMark
    : tone === 'restricted' && Glyph !== CigaretteOff ? Ban : null;

  return (
    <View style={[localStyles.ruleItem, singleColumn && localStyles.ruleSingleColumn]}>
      <View style={[localStyles.ruleIconRing, { borderColor: color }]}
        accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      >
        <Glyph size={17} color={color} strokeWidth={1.75} />
        {StatusGlyph && (
          <View style={localStyles.ruleIconStatus}>
            <StatusGlyph size={11} color={color} strokeWidth={2} />
          </View>
        )}
      </View>
      <View style={localStyles.ruleCopy}>
        <Text style={localStyles.ruleLabel}>{label}</Text>
        <Text style={[localStyles.ruleValue, { color }]}>{value}</Text>
      </View>
    </View>
  );
}

// Read a meeting-point name from the same payload variants used for its coordinates.
function meetingPointName(...points) {
  for (const point of points) {
    const name = typeof point === 'string' ? point
      : point?.name || point?.placeName || point?.address || point?.properties?.name;
    if (typeof name === 'string' && name.trim()) return name.trim();
  }
  return 'Location name unavailable';
}

/* =====================================================
   PROFILE IMAGE COMPONENT
===================================================== */

const ProfileImage = ({
  uri,
  size = 60,
  placeholderSize = 28,
  onPress,
}) => {
  const imageStyle = {
    width: size,
    height: size,
    borderRadius: size / 2,
  };

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={!uri}
      onPress={onPress}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={[
            imageStyle,
            { backgroundColor: colors.subtleSurface },
          ]}
        />
      ) : (
        <View
          style={[
            imageStyle,
            localStyles.profilePlaceholder,
          ]}
        >
          <Ionicons
            name="person"
            size={placeholderSize}
            color={colors.primary}
          />
        </View>
      )}
    </TouchableOpacity>
  );
};

/* =====================================================
   MAIN SCREEN
===================================================== */

// Present the selected ride and keep the existing booking and details workflows available.
export default function RideDetailsScreen() {
  const router = useRouter();
  const fontsReady = useAppFonts();
  const { showToast } = useToast();
  const params = useLocalSearchParams();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sheetInsets = {
    height: Math.min(height * 0.75, height - insets.top - 12),
    paddingBottom: Math.max(insets.bottom, 16),
    paddingLeft: Math.max(insets.left, 20),
    paddingRight: Math.max(insets.right, 20),
  };
  const photoCloseInsets = { top: insets.top + 8, right: insets.right + 8 };
  const useSingleRuleColumn = width / fontScale < 330;

  const fullRouteMapRef = useRef(null);

  const [selectedLocation, setSelectedLocation] = useState('pickup');
  const [showMeetingMap, setShowMeetingMap] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [showStops, setShowStops] = useState(false);

  const [vehicle, setVehicle] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(true);
  const [detailsError, setDetailsError] = useState('');

  const [isNavigatingToBooking, setIsNavigatingToBooking] = useState(false);

  // Driver and passenger detail panels.
  const [showDriverDetails, setShowDriverDetails] = useState(false);
  const [selectedPassenger, setSelectedPassenger] = useState(null);

  // Full-screen profile images.
  const [showDriverPhoto, setShowDriverPhoto] = useState(false);
  const [showPassengerPhoto, setShowPassengerPhoto] = useState(false);
  const sheetDrag = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => dy > 8 && dy > Math.abs(dx),
    onPanResponderRelease: (_, { dy, vy }) => {
      if (dy > 64 || (dy > 24 && vy > 0.8)) setShowDriverDetails(false);
    },
  }), []);

  /* =====================================================
     1. PARSE RIDE
  ===================================================== */

  const ride = useMemo(() => {
    try {
      if (!params.ride) return null;

      const raw = Array.isArray(params.ride)
        ? params.ride[0]
        : params.ride;

      return typeof raw === 'string'
        ? JSON.parse(raw)
        : raw;
    } catch (error) {
      console.error('Ride parsing error:', error);
      return null;
    }
  }, [params.ride]);

  /* =====================================================
     2. EXTRACT IDENTIFIERS
  ===================================================== */

  const driverID = useMemo(() => (
    ride?.driverID ||
    ride?.driver_id ||
    ride?.driverId ||
    ride?.rawRide?.driverID ||
    ride?.rawRide?.driver_id ||
    ride?.driver?._id ||
    ride?.driver?.id ||
    null
  ), [ride]);

  const vehicleID = useMemo(() => (
    ride?.vehicalID ||
    ride?.vehicle_id ||
    ride?.vehicleId ||
    ride?.vehicalId ||
    ride?.rawRide?.vehicalID ||
    ride?.rawRide?.vehicle_id ||
    ride?.vehicle?._id ||
    ride?.vehicle?.id ||
    null
  ), [ride]);

  const rideID = useMemo(() => (
    ride?.ride_id ||
    ride?.rideId ||
    ride?.route_id ||
    ride?.routeId ||
    ride?.id ||
    ride?._id ||
    ride?.rawRide?.ride_id ||
    ride?.rawRide?.route_id ||
    ride?.rawRide?._id ||
    null
  ), [ride]);

  /* =====================================================
     3. DRIVER AND PASSENGER DATA
  ===================================================== */

  const {
    driverSummary,
    passengers: bookedPassengers,
    loading: peopleLoading,
    error: peopleError,
  } = useProfile(driverID, rideID);

  // The backend already returns the complete driver profile.
  // driverSummary contains the driver's name, photo, mobile, email,
  // gender and date of birth, so the modal can use it directly.
  const driverDetails = driverSummary;

  const driverPhoto =
    driverDetails?.profilePhotoUrl ||
    ride?.driver?.profilePhotoUrl ||
    null;

  const passengerPhoto =
    selectedPassenger?.profilePhotoUrl || null;

  const handleOpenDriverDetails = () => {
    setShowDriverDetails(true);
  };

  /* =====================================================
     4. INTERMEDIATE STOPS AND PREFERENCES
  ===================================================== */

  const intermediateStops = useMemo(() => {
    const list =
      ride?.intermediate_stops ||
      ride?.intermediateStops ||
      ride?.rawRide?.intermediate_stops ||
      ride?.rawRide?.intermediateStops ||
      [];

    return Array.isArray(list) ? list : [];
  }, [ride]);

  const preferences = useMemo(() => (
    ride?.ride_preferences ||
    ride?.ridePreferences ||
    ride?.rawRide?.ride_preferences ||
    ride?.rawRide?.ridePreferences ||
    {}
  ), [ride]);

  const maxWaitingMinutes = Number(
    ride?.max_passenger_waiting_minutes ??
    ride?.maxPassengerWaitingMinutes ??
    ride?.rawRide?.max_passenger_waiting_minutes ??
    NaN
  );

  /* =====================================================
     5. COORDINATES
  ===================================================== */

  const pickupCoordinate = useMemo(() => (
    getGeoJsonCoordinate(ride?.suggested_pickup) ||
    getGeoJsonCoordinate(ride?.suggestedPickup) ||
    getGeoJsonCoordinate(ride?.searchPickup) ||
    getGeoJsonCoordinate(ride?.origin)
  ), [ride]);

  const dropoffCoordinate = useMemo(() => (
    getGeoJsonCoordinate(ride?.suggested_dropoff) ||
    getGeoJsonCoordinate(ride?.suggestedDropoff) ||
    getGeoJsonCoordinate(ride?.searchDropoff) ||
    getGeoJsonCoordinate(ride?.destination)
  ), [ride]);

  const { coordinates: fullRouteCoordinates, subtitle: routeMapSubtitle } = useMemo(() => {
    const segment =
      ride?.matched_route_segment ||
      ride?.matchedRouteSegment ||
      ride?.geometry ||
      ride?.route_geometry ||
      ride?.rawRide?.geometry;

    const coords = getRouteCoordinates(segment);

    if (coords.length >= 2) {
      return {
        coordinates: coords,
        subtitle: ride?.matched_route_segment || ride?.matchedRouteSegment
          ? 'Matched portion of the ride'
          : 'Route supplied for this ride',
      };
    }

    if (pickupCoordinate && dropoffCoordinate) {
      return {
        coordinates: [pickupCoordinate, dropoffCoordinate],
        subtitle: 'Straight line between pickup and drop-off',
      };
    }

    return { coordinates: [], subtitle: undefined };
  }, [ride, pickupCoordinate, dropoffCoordinate]);

  const activeCoordinate = selectedLocation === 'pickup'
    ? pickupCoordinate
    : dropoffCoordinate;

  /* =====================================================
     6. LOAD VEHICLE INFORMATION
  ===================================================== */

  useEffect(() => {
    let isMounted = true;

    const loadVehicle = async () => {
      if (!vehicleID) {
        setDetailsError('Vehicle identifier is not available.');
        setDetailsLoading(false);
        return;
      }

      try {
        setDetailsLoading(true);
        setDetailsError('');

        const data = await getDriverVehicleDetails(
          driverID,
          vehicleID
        );

        if (!isMounted) return;

        setVehicle(data?.vehicle || null);
      } catch (error) {
        if (!isMounted) return;

        setDetailsError(
          error.message || 'Could not load vehicle details.'
        );
      } finally {
        if (isMounted) {
          setDetailsLoading(false);
        }
      }
    };

    loadVehicle();

    return () => {
      isMounted = false;
    };
  }, [driverID, vehicleID]);

  /* =====================================================
     7. FIT ROUTE ON MAP
  ===================================================== */

  useEffect(() => {
    if (!showMore || fullRouteCoordinates.length < 2) {
      return undefined;
    }

    const timer = setTimeout(() => {
      fullRouteMapRef.current?.fitToCoordinates(
        fullRouteCoordinates,
        {
          edgePadding: {
            top: 60,
            right: 50,
            bottom: 60,
            left: 50,
          },
          animated: true,
        }
      );
    }, 400);

    return () => clearTimeout(timer);
  }, [showMore, fullRouteCoordinates]);

  /* =====================================================
     8. INVALID RIDE
  ===================================================== */

  if (!ride) {
    return (
      <SafeAreaView style={styles.errorScreen}>
        <BackgroundCircles />
        <View style={styles.errorContent}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.danger} />

          <Text style={styles.errorTitle} accessibilityRole="header">
            Ride details unavailable
          </Text>

          <Text style={styles.errorMessage}>
            We could not find the selected ride information.
          </Text>

          <TouchableOpacity
            style={styles.backButton}
            accessibilityRole="button"
            onPress={() => router.back()}
          >
            <Text style={styles.backButtonText}>Go back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  /* =====================================================
     9. DISPLAY VALUES
  ===================================================== */

  const currency = ride.currency || 'Rs';

  const perSeat = ride.price_per_seat ?? ride.pricePerSeat;
  const price = perSeat == null || perSeat === '' ? NaN : Number(perSeat);
  const fare = Number.isFinite(price) ? `${currency} ${price.toLocaleString()}` : 'Not available';

  const rawSeats = ride.available_seats ?? ride.availableSeats ?? ride.seatsFree;
  const availableSeats = rawSeats == null || rawSeats === '' ? NaN : Number(rawSeats);
  const hasSeatCount = Number.isFinite(availableSeats);
  const isFull = hasSeatCount && availableSeats <= 0;
  const seatLabel = isFull ? 'No seats available'
    : hasSeatCount ? `${availableSeats} ${availableSeats === 1 ? 'seat' : 'seats'} available` : 'Seat count unavailable';
  const seatTone = isFull ? colors.dangerForeground
    : hasSeatCount ? colors.successForeground : colors.textSecondary;

  const originName =
    ride.origin_name ||
    ride.from ||
    'Origin';

  const destinationName =
    ride.destination_name ||
    ride.to ||
    'Destination';

  const departureDateString = formatDeparture(
    ride.departure_at ||
    ride.departureAt ||
    (
      ride.date && ride.departureTime
        ? `${ride.date}T${ride.departureTime}`
        : null
    )
  );

  const fullRouteDistance =
    ride.full_route_distance_meters ??
    ride.distanceMeters;

  const fullRouteDuration =
    ride.full_route_duration_seconds ??
    ride.durationSeconds;

  const yourRideDistance =
    ride.ride_distance_meters ?? ride.rideDistanceMeters;
  const matchedDistanceLabel = formatDistance(yourRideDistance);
  const fullDistanceLabel = formatDistance(fullRouteDistance);
  const showFullDistanceInSummary = matchedDistanceLabel === 'Not available' && fullDistanceLabel !== 'Not available';

  const pickupDistance =
    ride.pickup_distance_meters ?? ride.pickupDistanceMeters;

  const dropoffDistance =
    ride.dropoff_distance_meters ?? ride.dropoffDistanceMeters;

  const driverName =
    driverDetails?.name ||
    ride.driver?.name ||
    'Driver';

  const driverVerification = String(
    driverDetails?.verificationStatus || ride.driver?.verificationStatus ||
    (ride.driver?.verified === true ? 'verified' : 'Status unavailable')
  ).toLowerCase();
  const isPendingVerification = driverVerification === 'pending';
  const driverStatusLabel = driverVerification.charAt(0).toUpperCase() + driverVerification.slice(1);
  const verificationColor = driverVerification === 'verified' ? colors.successForeground
    : driverVerification === 'rejected' ? colors.dangerForeground
    : isPendingVerification ? freshMobility.warningForeground : colors.textSecondary;
  const pickupName = meetingPointName(ride.suggested_pickup, ride.suggestedPickup, ride.searchPickup, ride.origin, ride.origin_name);
  const dropoffName = meetingPointName(ride.suggested_dropoff, ride.suggestedDropoff, ride.searchDropoff, ride.destination, ride.destination_name);

  const vehicleName = [
    vehicle?.brand,
    vehicle?.model,
  ].filter(Boolean).join(' ') || 'Vehicle';

  const airConditioning = typeof vehicle?.airConditioning === 'boolean'
    ? (vehicle.airConditioning ? 'AC available' : 'No AC')
    : 'AC not specified';

  /* =====================================================
     10. PREFERENCE LABELS
  ===================================================== */

  const rules = buildRideRules(preferences, maxWaitingMinutes);
  // Keep restrictions and pickup waiting limits visible before booking.
  const importantRules = rules.filter(({ key, tone }) =>
    key === 'wait' || tone === 'restricted' || tone === 'conditional');
  const visibleRules = showPreferences ? rules : importantRules;
  const hasMorePreferences = importantRules.length < rules.length;

  // Open and select the requested meeting point in the map.
  const handleMeetingPoint = (id) => {
    setSelectedLocation(id);
    setShowMeetingMap(true);
  };

  // Expand map, stop and secondary information only when requested.
  const toggleMeetingMap = () => setShowMeetingMap((open) => !open);
  const toggleStops = () => setShowStops((open) => !open);
  const togglePreferences = () => setShowPreferences((open) => !open);
  const toggleMore = () => setShowMore((open) => !open);

  /* =====================================================
     11. BOOKING NAVIGATION
  ===================================================== */

  // Open the existing confirmation route after validating that this ride can be selected.
  const handleBookRide = () => {
    if (isNavigatingToBooking) return;

    if (isFull) {
      showToast({
        type: 'warning',
        title: 'Ride Full',
        message: 'No available seats remain on this ride.',
      });

      return;
    }

    if (!driverID) {
      showToast({
        type: 'error',
        title: 'Driver unavailable',
        message: 'Driver information is missing.',
      });

      return;
    }

    setIsNavigatingToBooking(true);

    try {
      const bookingRide = {
        ...ride,
        driver: driverID,
      };

      router.push({
        pathname: '/booking',
        params: {
          ride: JSON.stringify(bookingRide),
        },
      });

      setTimeout(() => {
        setIsNavigatingToBooking(false);
      }, 1000);
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Navigation Error',
        message: 'Could not open booking screen. Please try again.',
      });

      setIsNavigatingToBooking(false);
    }
  };

  /* =====================================================
     MAIN UI
  ===================================================== */

  return (
    <SafeAreaView
      style={styles.screen}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <BackgroundCircles />
      <StatusBar
        barStyle="dark-content"
        backgroundColor={colors.background}
      />

      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
        >
          <Ionicons
            name="arrow-back"
            size={23}
            color={colors.textPrimary}
          />
        </TouchableOpacity>

        <Text style={styles.headerTitle} accessibilityRole="header">
          Ride Details
        </Text>

        <View style={styles.headerPlaceholder} />
      </View>

      {!fontsReady ? <LoadingSection /> : (
        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.heroCard}>
            <LinearGradient
              colors={[withAlpha(colors.primary, 0.16), colors.surface]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.summaryBand}
            >
              <Ionicons name="calendar-outline" size={20} color={colors.primaryDark} />
              <View style={styles.sectionHeadingText}>
                <Text style={styles.departureLabel}>Departure</Text>
                <Text style={styles.departureText}>{departureDateString}</Text>
              </View>
            </LinearGradient>

            <View style={styles.journeyContainer}>
              <View style={styles.journeyStop}>
                <View style={styles.journeyIconColumn} importantForAccessibility="no-hide-descendants">
                  <View style={styles.journeyLine} />
                  <View style={styles.originDot} />
                </View>
                <View style={styles.journeyTextColumn}>
                  <Text style={styles.locationLabel}>Driver origin</Text>
                  <Text style={styles.locationName}>{originName}</Text>
                </View>
              </View>
              <View style={styles.journeyStop}>
                <View style={styles.journeyIconColumn} importantForAccessibility="no-hide-descendants">
                  <View style={styles.destinationDot}>
                    <Ionicons name="location" size={15} color={colors.textPrimary} />
                  </View>
                </View>
                <View style={styles.journeyTextColumn}>
                  <Text style={styles.locationLabel}>Driver destination</Text>
                  <Text style={styles.locationName}>{destinationName}</Text>
                </View>
              </View>
            </View>

            <View style={styles.distanceSummary}>
              <Ionicons name="navigate-outline" size={18} color={colors.primaryDark} />
              <Text style={styles.distanceLabel}>{showFullDistanceInSummary ? 'Full route distance' : 'Your ride distance'}</Text>
              <Text style={styles.distanceValue}>{showFullDistanceInSummary ? fullDistanceLabel : matchedDistanceLabel}</Text>
            </View>

            <View style={styles.tripPriceRow}>
              <View style={styles.heroFare}>
                <Text style={styles.priceLabel}>Fare per seat</Text>
                <Text style={styles.price}>{fare}</Text>
              </View>
              <View style={styles.seatsBadge}>
                <Ionicons name={isFull ? 'close-circle-outline' : 'people-outline'} size={17} color={seatTone} />
                <Text style={[styles.seatsText, { color: seatTone }]}>{seatLabel}</Text>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <SectionTitle
              title="Route and stops"
              icon="location-outline"
            />

            <LinearGradient
              colors={[withAlpha(freshMobility.accent, 0.19), colors.surface]}
              start={{ x: 1, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.meetingPoints}
            >
              {[
                { id: 'pickup', label: 'Pickup', name: pickupName, meters: pickupDistance, icon: 'location-outline' },
                { id: 'dropoff', label: 'Drop-off', name: dropoffName, meters: dropoffDistance, icon: 'flag-outline' },
              ].map(({ id, label, name, meters, icon }) => {
                const selected = showMeetingMap && selectedLocation === id;
                const distance = formatDistance(meters);

                return (
                  <React.Fragment key={id}>
                    {id === 'dropoff' && (
                      <View style={styles.meetingDivider} pointerEvents="none" importantForAccessibility="no" />
                    )}
                    <TouchableOpacity
                      style={[styles.meetingPoint, selected && styles.selectedMeetingPoint]}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`${label}, ${name}, walking distance ${distance}`}
                      accessibilityHint="Shows this point on the map"
                      onPress={() => handleMeetingPoint(id)}
                    >
                      <View style={[styles.meetingIcon, selected && styles.selectedMeetingIcon]}>
                        <Ionicons name={icon} size={19} color={colors.successForeground} />
                      </View>
                      <View style={styles.sectionHeadingText}>
                        <Text style={styles.meetingLabel}>{label}</Text>
                        <Text style={styles.meetingName}>{name}</Text>
                        <Text style={styles.mapCaption}>{distance === 'Not available' ? 'Walking distance unavailable' : `${distance} walk`}</Text>
                      </View>
                      <Ionicons
                        name={selected ? 'radio-button-on' : 'map-outline'}
                        size={19}
                        color={colors.successForeground}
                      />
                    </TouchableOpacity>
                  </React.Fragment>
                );
              })}
            </LinearGradient>

            <DisclosureRow
              label={showMeetingMap ? 'Hide meeting point map' : 'Show meeting points on map'}
              icon="map-outline"
              expanded={showMeetingMap}
              onPress={toggleMeetingMap}
            />
            {showMeetingMap && <View style={[styles.mapContainer, styles.meetingMap]}>
              {activeCoordinate ? (
                <MapView
                  key={selectedLocation}
                  style={styles.map}
                  userInterfaceStyle="light"
                  initialRegion={{
                    ...activeCoordinate,
                    latitudeDelta: 0.025,
                    longitudeDelta: 0.025,
                  }}
                >
                  <Marker
                    coordinate={activeCoordinate}
                    title={
                      selectedLocation === 'pickup'
                        ? 'Pickup location'
                        : 'Drop-off location'
                    }
                    pinColor={freshMobility.accent}
                  />
                </MapView>
              ) : (
                <View style={styles.mapFallback}>
                  <Ionicons
                    name="location-outline"
                    size={35}
                    color={colors.primary}
                  />

                  <Text style={styles.fallbackText}>
                    Map location is unavailable.
                  </Text>
                </View>
              )}
            </View>}

            {intermediateStops.length ? (
              <DisclosureRow
                label={`${intermediateStops.length} ${intermediateStops.length === 1 ? 'planned stop' : 'planned stops'}`}
                icon="git-branch-outline"
                expanded={showStops}
                onPress={toggleStops}
              />
            ) : (
              <View style={styles.directRide}>
                <Ionicons name="checkmark-circle-outline" size={18} color={colors.successForeground} />
                <Text style={styles.directRideText}>Direct ride · No planned stops</Text>
              </View>
            )}

            {showStops && intermediateStops.length > 0 && (
              <View style={localStyles.stopsList}>
                {intermediateStops.map((stop, index) => {
                  const stopLocation =
                    stop.location || 'Stop location';

                  const stopReason = stop.reason || null;

                  const arrival =
                    stop.arrivalTime || stop.arrival_time;

                  const duration =
                    stop.durationMinutes ?? stop.duration_minutes;

                  const flexible =
                    stop.flexibleTime ?? stop.flexible_time;

                  return (
                    <View
                      key={
                        stop.stopId ||
                        stop.id ||
                        `stop-${index}`
                      }
                      style={localStyles.stopCard}
                    >
                      <View style={localStyles.stopRail}>
                        {index < intermediateStops.length - 1 && <View style={localStyles.stopConnector} />}
                        <View style={localStyles.stopBadge}>
                          <Text style={localStyles.stopBadgeText}>{index + 1}</Text>
                        </View>
                      </View>
                      <View style={localStyles.stopContent}>
                        <Text style={localStyles.stopLocation}>{stopLocation}</Text>
                        {stopReason ? (
                          <Text style={localStyles.stopReason}>{stopReason}</Text>
                        ) : null}
                        {(arrival || duration != null || flexible) && (
                          <View style={localStyles.stopMetaRow}>
                            {arrival ? (
                              <View style={localStyles.stopMetaItem}>
                                <Ionicons name="time-outline" size={14} color={colors.primary} />
                                <Text style={localStyles.stopMetaText}>Arr: {arrival}</Text>
                              </View>
                            ) : null}
                            {duration != null && duration !== '' && (
                              <View style={localStyles.stopMetaItem}>
                                <Ionicons name="hourglass-outline" size={14} color={colors.primary} />
                                <Text style={localStyles.stopMetaText}>{duration} min</Text>
                              </View>
                            )}
                            {flexible ? (
                              <View style={localStyles.flexibleBadge}>
                                <Ionicons name="swap-horizontal-outline" size={12} color={colors.success} />
                                <Text style={localStyles.flexibleText}>Flexible time</Text>
                              </View>
                            ) : null}
                          </View>
                        )}
                        {stop.description ? (
                          <Text style={localStyles.stopDescription}>{stop.description}</Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          <View style={styles.card}>
            <SectionTitle title="Driver and vehicle" icon="car-sport-outline" />

            {peopleLoading ? (
              <LoadingSection />
            ) : (
              <View style={localStyles.profileRow}>
                <ProfileImage
                  uri={driverPhoto}
                  size={48}
                  onPress={() => setShowDriverPhoto(true)}
                />

                <View style={localStyles.profileText}>
                  <Text style={styles.driverName}>{driverName}</Text>

                  <View style={[styles.verificationBadge, { backgroundColor: withAlpha(verificationColor, 0.10) }]}>
                    <Ionicons
                      name={driverVerification === 'verified' ? 'checkmark-circle-outline'
                        : isPendingVerification ? 'time-outline' : 'information-circle-outline'}
                      size={14}
                      color={verificationColor}
                    />
                    <Text style={[styles.driverStatus, { color: verificationColor }]}>{driverStatusLabel}</Text>
                  </View>

                </View>
                <TouchableOpacity
                  style={[localStyles.detailsButton, useSingleRuleColumn && localStyles.detailsButtonWrap]}
                  onPress={handleOpenDriverDetails}
                  accessibilityRole="button"
                  activeOpacity={0.8}
                >
                  <Text style={localStyles.detailsButtonText}>View profile</Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.primaryDark} />
                </TouchableOpacity>
              </View>
            )}

            {peopleError ? (
              <Text style={localStyles.errorText}>
                {peopleError}
              </Text>
            ) : null}
            <View style={styles.vehicleDivider} />

            {detailsLoading ? (
              <LoadingSection />
            ) : vehicle ? (
              <>
                <View style={styles.vehicleSummary}>
                  {vehicle.vehiclePhotoUrl ? (
                    <Image source={{ uri: vehicle.vehiclePhotoUrl }} style={styles.vehicleThumbnail} resizeMode="cover" />
                  ) : (
                    <View style={styles.vehicleThumbnailPlaceholder} accessibilityLabel="Vehicle photo unavailable" accessible>
                      <Ionicons name="car-sport-outline" size={24} color={colors.primary} />
                    </View>
                  )}
                  <View style={styles.sectionHeadingText}>
                    <Text style={styles.vehicleName}>{vehicleName}</Text>
                    <Text style={styles.vehicleTypeText}>{vehicle.vehicleType || 'Vehicle'}</Text>
                    <View style={styles.vehicleQuickInfo}>
                      <Text style={styles.quickInfoText}>
                        {vehicle.passengerSeats == null ? 'Capacity not specified' : `${vehicle.passengerSeats} seats`}
                      </Text>
                      <Text style={[styles.quickInfoText, vehicle.airConditioning === true && { color: colors.successForeground }]}>
                        {airConditioning}
                      </Text>
                    </View>
                  </View>
                </View>
              </>
            ) : (
              <Text style={styles.fallbackText} accessibilityLiveRegion="polite">
                {detailsError || 'Vehicle information is not available.'}
              </Text>
            )}

            {vehicle && detailsError ? (
              <View style={styles.errorNotice} accessibilityLiveRegion="polite">
                <Ionicons name="alert-circle-outline" size={19} color={colors.danger} />
                <Text style={styles.errorNoticeText}>{detailsError}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.card}>
            <SectionTitle
              title="Ride preferences"
              icon="shield-checkmark-outline"
            />

            {rules.length ? (
              <>
                {visibleRules.length > 0 && (
                  <View style={localStyles.rulesGrid}>
                    {visibleRules.map(({ key, ...rule }) => (
                      <RuleItem key={key} {...rule} singleColumn={useSingleRuleColumn} />
                    ))}
                  </View>
                )}
                {hasMorePreferences && (
                  <DisclosureRow
                    label={showPreferences ? 'Show key preferences' : `Show all ${rules.length} preferences`}
                    icon="options-outline"
                    expanded={showPreferences}
                    onPress={togglePreferences}
                  />
                )}
              </>
            ) : (
              <Text style={styles.sectionSubtitle}>No preferences specified.</Text>
            )}
          </View>

          <View style={[styles.card, styles.moreCard]}>
            <DisclosureRow
              label="More ride details"
              icon="information-circle-outline"
              expanded={showMore}
              onPress={toggleMore}
            />
          </View>

          {showMore && (
            <View>
              {/* JOURNEY STATS */}
              <View style={styles.card}>
                <SectionTitle
                  title="Journey information"
                  icon="analytics-outline"
                />

                {!showFullDistanceInSummary && (
                  <DetailRow
                    icon="map-outline"
                    label="Full route distance"
                    value={fullDistanceLabel}
                  />
                )}

                <DetailRow
                  icon="time-outline"
                  label="Full route duration estimate"
                  value={formatDuration(fullRouteDuration)}
                />

              </View>

              {/* FULL DRIVER ROUTE MAP */}
              <View style={styles.card}>
                <SectionTitle
                  title="Route map"
                  subtitle={routeMapSubtitle}
                  icon="map-outline"
                />

                <View style={styles.mapContainer}>
                  {fullRouteCoordinates.length >= 2 ? (
                    <MapView
                      ref={fullRouteMapRef}
                      style={styles.map}
                      userInterfaceStyle="light"
                      initialRegion={{
                        ...fullRouteCoordinates[0],
                        latitudeDelta: 1,
                        longitudeDelta: 1,
                      }}
                    >
                      <Polyline
                        coordinates={fullRouteCoordinates}
                        strokeColor={colors.primary}
                        strokeWidth={5}
                      />

                      <Marker
                        coordinate={fullRouteCoordinates[0]}
                        title="Start of displayed route"
                        pinColor={colors.success}
                      />

                      <Marker
                        coordinate={
                          fullRouteCoordinates[
                            fullRouteCoordinates.length - 1
                          ]
                        }
                        title="Destination"
                        pinColor={freshMobility.accent}
                      />
                    </MapView>
                  ) : (
                    <View style={styles.mapFallback}>
                      <Ionicons
                        name="map-outline"
                        size={35}
                        color={colors.primary}
                      />

                      <Text style={styles.fallbackText}>
                        Route geometry is unavailable.
                      </Text>
                    </View>
                  )}
                </View>
              </View>
              <View style={styles.card}>
                <SectionTitle
                  title={`Booked passengers (${bookedPassengers.length})`}
                  icon="people-outline"
                />

                {peopleLoading ? (
                  <ActivityIndicator
                    color={colors.primary}
                    size="large"
                    style={localStyles.passengerLoading}
                  />
                ) : peopleError ? (
                  <Text style={localStyles.errorText}>
                    {peopleError}
                  </Text>
                ) : bookedPassengers.length === 0 ? (
                  <Text style={localStyles.emptyPassengerText}>
                    No confirmed bookings yet.
                  </Text>
                ) : (
                  bookedPassengers.map((passenger, index) => (
                    <TouchableOpacity
                      key={
                        passenger._id ||
                        passenger.id ||
                        index
                      }
                      style={localStyles.passengerRow}
                      activeOpacity={0.8}
                      onPress={() => setSelectedPassenger(passenger)}
                    >
                      <ProfileImage
                        uri={passenger.profilePhotoUrl}
                        size={48}
                        placeholderSize={21}
                      />

                      <View style={localStyles.passengerNameContainer}>
                        <Text style={localStyles.passengerName}>
                          {passenger.name || 'Passenger'}
                        </Text>

                        <Text style={localStyles.passengerHint}>
                          View passenger details
                        </Text>
                      </View>

                      <Ionicons
                        name="chevron-forward"
                        size={20}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>
                  ))
                )}
              </View>
            </View>
          )}
        </ScrollView>
      )}

      {/* =============================================
          DRIVER DETAILS BOTTOM SHEET
      ============================================= */}

      <Modal
        visible={showDriverDetails}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setShowDriverDetails(false)}
      >
        <View style={localStyles.modalOverlay}>
          <Pressable
            style={localStyles.modalDismiss}
            onPress={() => setShowDriverDetails(false)}
          />

          <View style={[localStyles.detailsSheet, sheetInsets]} accessibilityViewIsModal>
            <View style={localStyles.sheetHandleArea} {...sheetDrag.panHandlers}>
              <View style={localStyles.sheetHandle} />
            </View>

            <View style={localStyles.sheetHeader}>
              <Text style={localStyles.sheetTitle} accessibilityRole="header">
                Driver details
              </Text>

              <TouchableOpacity
                style={localStyles.sheetClose}
                accessibilityRole="button"
                accessibilityLabel="Close driver details"
                onPress={() => setShowDriverDetails(false)}
              >
                <Ionicons
                  name="close"
                  size={23}
                  color={colors.primary}
                />
              </TouchableOpacity>
            </View>

            {peopleLoading ? (
              <ActivityIndicator
                size="large"
                color={colors.primary}
                style={localStyles.modalLoading}
              />
            ) : peopleError ? (
              <View style={localStyles.modalMessage}>
                <Text style={localStyles.errorText}>
                  {peopleError}
                </Text>
              </View>
            ) : driverDetails ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
              >
                <View style={localStyles.driverSheetProfile}>
                  <ProfileImage
                    uri={driverDetails.profilePhotoUrl}
                    size={64}
                    placeholderSize={27}
                    onPress={() => {
                      if (driverDetails.profilePhotoUrl) {
                        setShowDriverPhoto(true);
                      }
                    }}
                  />

                  <Text style={localStyles.driverSheetName}>
                    {driverDetails.name || 'Driver'}
                  </Text>
                </View>

                <DetailRow
                  icon="call-outline"
                  label="Mobile"
                  value={driverDetails.mobile}
                />

                <DetailRow
                  icon="mail-outline"
                  label="Email"
                  value={driverDetails.email}
                />

                <DetailRow
                  icon="person-outline"
                  label="Gender"
                  value={driverDetails.gender}
                />

                <DetailRow
                  icon="calendar-outline"
                  label="Date of birth"
                  value={formatDateOfBirth(
                    driverDetails.dateOfBirth
                  )}
                />
              </ScrollView>
            ) : (
              <Text style={localStyles.emptyPassengerText}>
                Driver information is unavailable.
              </Text>
            )}
          </View>
        </View>
      </Modal>

      {/* =============================================
          PASSENGER DETAILS BOTTOM SHEET
      ============================================= */}

      <Modal
        visible={!!selectedPassenger}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setSelectedPassenger(null)}
      >
        <View style={localStyles.modalOverlay}>
          <Pressable
            style={localStyles.modalDismiss}
            onPress={() => setSelectedPassenger(null)}
          />

          <View style={[localStyles.detailsSheet, sheetInsets]} accessibilityViewIsModal>
            <View style={localStyles.sheetHandleArea} {...sheetDrag.panHandlers}>
              <View style={localStyles.sheetHandle} />
            </View>

            <View style={localStyles.sheetHeader}>
              <Text style={localStyles.sheetTitle}>
                Passenger details
              </Text>

              <TouchableOpacity
                onPress={() => setSelectedPassenger(null)}
              >
                <Ionicons
                  name="close"
                  size={23}
                  color={colors.primary}
                />
              </TouchableOpacity>
            </View>

            {selectedPassenger ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
              >
                <View style={localStyles.modalProfile}>
                  <ProfileImage
                    uri={selectedPassenger.profilePhotoUrl}
                    size={104}
                    placeholderSize={42}
                    onPress={() => {
                      if (selectedPassenger.profilePhotoUrl) {
                        setShowPassengerPhoto(true);
                      }
                    }}
                  />

                  <Text style={localStyles.modalPersonName}>
                    {selectedPassenger.name || 'Passenger'}
                  </Text>
                </View>

                <DetailRow
                  icon="call-outline"
                  label="Mobile"
                  value={selectedPassenger.mobile}
                />

                <DetailRow
                  icon="mail-outline"
                  label="Email"
                  value={selectedPassenger.email}
                />

                <DetailRow
                  icon="person-outline"
                  label="Gender"
                  value={selectedPassenger.gender}
                />

                <DetailRow
                  icon="calendar-outline"
                  label="Date of birth"
                  value={formatDateOfBirth(
                    selectedPassenger.dateOfBirth
                  )}
                />
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* =============================================
          DRIVER FULL-SCREEN PROFILE PHOTO
      ============================================= */}

      <Modal
        visible={showDriverPhoto}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowDriverPhoto(false)}
      >
        <View style={localStyles.photoOverlay}>
          <TouchableOpacity
            style={[localStyles.photoClose, photoCloseInsets]}
            accessibilityRole="button"
            accessibilityLabel="Close driver photo"
            onPress={() => setShowDriverPhoto(false)}
          >
            <Ionicons
              name="close"
              size={30}
              color={colors.surface}
            />
          </TouchableOpacity>

          {driverPhoto ? (
            <Image
              source={{ uri: driverPhoto }}
              style={localStyles.fullScreenPhoto}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>

      {/* =============================================
          PASSENGER FULL-SCREEN PROFILE PHOTO
      ============================================= */}

      <Modal
        visible={showPassengerPhoto}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowPassengerPhoto(false)}
      >
        <View style={localStyles.photoOverlay}>
          <TouchableOpacity
            style={[localStyles.photoClose, photoCloseInsets]}
            accessibilityRole="button"
            accessibilityLabel="Close passenger photo"
            onPress={() => setShowPassengerPhoto(false)}
          >
            <Ionicons
              name="close"
              size={30}
              color={colors.surface}
            />
          </TouchableOpacity>

          {passengerPhoto ? (
            <Image
              source={{ uri: passengerPhoto }}
              style={localStyles.fullScreenPhoto}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>

      {/* =============================================
          BOOKING BUTTON
      ============================================= */}

      {fontsReady && (
        <View style={styles.bookingContainer}>
          <TouchableOpacity
            style={[styles.bookButton, (isFull || isNavigatingToBooking) && styles.disabledBookButton]}
            accessibilityRole="button"
            accessibilityState={{ busy: isNavigatingToBooking, disabled: isFull || isNavigatingToBooking }}
            onPress={handleBookRide}
            activeOpacity={0.85}
            disabled={isFull || isNavigatingToBooking}
          >
            {isNavigatingToBooking && <ActivityIndicator size="small" color={colors.textSecondary} />}
            <Text style={[styles.bookButtonText, (isFull || isNavigatingToBooking) && styles.disabledBookButtonText]}>
              {isNavigatingToBooking ? 'Opening booking...' : isFull ? 'No seats available' : 'Continue to booking'}
            </Text>
            {!isFull && !isNavigatingToBooking && (
              <Ionicons name="arrow-forward" size={19} color={colors.surface} />
            )}
          </TouchableOpacity>
        </View>
      )}

    </SafeAreaView>
  );
}

/* =====================================================
   LOCAL STYLES
===================================================== */

const localStyles = StyleSheet.create(withFont({
  /* STOPS */

  stopsList: {
    marginTop: 12,
  },

  stopCard: {
    flexDirection: 'row',
    gap: 8,
  },

  stopRail: { width: 28, alignItems: 'center' },
  stopConnector: { position: 'absolute', top: 14, bottom: -4, width: 2, backgroundColor: colors.border },
  stopContent: { flex: 1, minWidth: 0, paddingBottom: 16 },

  stopBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: freshMobility.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },

  stopBadgeText: {
    color: colors.textPrimary,
    fontWeight: '800',
    fontSize: 12,
  },

  stopLocation: {
    fontSize: 14,
    fontWeight: '800',
    color: freshMobility.warningForeground,
  },

  stopReason: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },

  stopMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },

  stopMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  stopMetaText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },

  flexibleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.successSurface,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },

  flexibleText: {
    fontSize: 11,
    color: baseColors.successText,
    fontWeight: '700',
  },

  stopDescription: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 8,
    fontStyle: 'italic',
  },



  /* RULES AND PREFERENCES */

  rulesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },

  ruleItem: {
    flexDirection: 'row', alignItems: 'center', flexBasis: '47%',
    flexGrow: 1, minWidth: 0, paddingVertical: 6, gap: 8,
  },
  ruleSingleColumn: { flexBasis: '100%' },
  ruleIconRing: {
    width: 30, height: 30, borderRadius: 15, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  ruleIconStatus: {
    position: 'absolute', bottom: -1, right: -1, borderRadius: 6,
    backgroundColor: colors.surface,
  },
  ruleCopy: { flex: 1, minWidth: 0, gap: 2 },
  ruleLabel: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  ruleValue: {
    fontSize: 16,
    fontWeight: '700',
  },

  /* PROFILE */

  profileRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
  },

  profileText: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 112,
    minWidth: 0,
  },

  profilePlaceholder: {
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  detailsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    flexShrink: 1,
    gap: 4,
  },
  detailsButtonWrap: { flexBasis: '100%', justifyContent: 'flex-end' },

  detailsButtonText: {
    color: colors.primaryDark,
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },

  /* PASSENGERS */

  passengerLoading: {
    paddingVertical: 20,
  },

  passengerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 12,
  },

  passengerNameContainer: {
    flex: 1,
  },

  passengerName: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },

  passengerHint: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 3,
  },

  emptyPassengerText: {
    color: colors.textSecondary,
    fontSize: 13,
    paddingVertical: 15,
  },

  errorText: {
    color: colors.danger,
    fontSize: 13,
    paddingVertical: 10,
  },

  /* BOTTOM SHEETS */

  modalOverlay: {
    flex: 1,
    backgroundColor: withAlpha(colors.textPrimary, 0.55),
    justifyContent: 'flex-end',
  },

  modalDismiss: {
    flex: 1,
  },

  detailsSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 25,
  },

  sheetHandle: {
    width: 42,
    height: 5,
    borderRadius: 5,
    backgroundColor: colors.disabled,
    alignSelf: 'center',
    marginBottom: 18,
  },

  sheetHandleArea: { minHeight: 28, justifyContent: 'center' },
  sheetClose: {
    width: 44, height: 44, borderRadius: 12, backgroundColor: colors.secondary,
    justifyContent: 'center', alignItems: 'center',
  },
  driverSheetProfile: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.subtleSurface,
    padding: 12, borderRadius: 16, marginBottom: 8,
  },
  driverSheetName: { flex: 1, color: colors.textPrimary, fontSize: 18, fontWeight: '700' },

  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },

  sheetTitle: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },

  modalLoading: {
    marginTop: 35,
  },

  modalMessage: {
    padding: 20,
  },

  modalProfile: {
    alignItems: 'center',
    marginVertical: 15,
  },

  modalPersonName: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: 12,
  },

  /* FULL-SCREEN PHOTOS */

  photoOverlay: {
    flex: 1,
    backgroundColor: baseColors.black,
    justifyContent: 'center',
    alignItems: 'center',
  },

  photoClose: {
    position: 'absolute',
    zIndex: 2,
    width: 48, height: 48,
    alignItems: 'center', justifyContent: 'center',
  },

  fullScreenPhoto: {
    width: '100%',
    height: '80%',
  },
}));
