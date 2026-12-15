import React, { memo, useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';

import PlaceInput from '../../components/map/PlaceInput';
import { MAX_W, PressScale, R, SP, ShimmerCard, SkelBox } from '../../components/ui';
import { setMapPickerSelectionHandler } from '../../context/mapNavigation';
import { searchAvailableRides } from '../../api/rideService';
import { freshMobility as C } from '../../theme/colors';
import { useToast } from '../../context/ToastContext';

const DEFAULT_MAP_CENTER = {
  latitude: 6.9271,
  longitude: 79.8612,
};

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
  primary: { bg: C.secondary, fg: C.primary, labelColor: C.textPrimary },
  green: { bg: C.successSurface, fg: C.success, labelColor: C.textPrimary },
  grey: { bg: C.subtleSurface, fg: C.textSecondary },
  amber: { bg: C.warningSurface, fg: C.warningForeground, labelColor: C.textPrimary },
};

/* Ride rules shown as small icons (keeps the card short and easy to scan) */
const PREF_ICONS = [
  { key: 'food', label: 'Food', on: 'food-outline', off: 'food-off-outline' },
  { key: 'pets', label: 'Pets', on: 'paw', off: 'paw-off' },
  { key: 'music', label: 'Music', on: 'music-note', off: 'music-off' },
  { key: 'smoking', label: 'Smoking', on: 'smoking', off: 'smoking-off' },
  { key: 'luggage', label: 'Luggage', on: 'bag-suitcase-outline', off: 'bag-suitcase-outline' },
];

const PREF_TONES = {
  allowed: { ...TONES.green, text: 'allowed' },
  ask_first: { ...TONES.amber, text: 'ask first' },
  not_allowed: { bg: C.dangerSurface, fg: C.danger, labelColor: C.textPrimary, text: 'not allowed' },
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

function Pill({ icon, label, tone = TONES.primary }) {
  return (
    <View style={[styles.pill, { backgroundColor: tone.bg }]}>
      <Icon name={icon} size={16} color={tone.fg} />
      <Text style={styles.pillText}>{label}</Text>
    </View>
  );
}

function RouteStop({ label, place, destination = false }) {
  return (
    <View style={styles.routeStop}>
      <View style={styles.routeRail}>
        {!destination && <View style={styles.routeLine} />}
        <View style={[styles.routeMarker, destination && styles.destinationMarker]}>
          <Icon
            name={destination ? 'map-marker' : 'circle-medium'}
            size={destination ? 17 : 21}
            color={destination ? C.surface : C.primary}
          />
        </View>
      </View>
      <View style={styles.routeCopy}>
        <Text style={styles.caption}>{label}</Text>
        <Text style={styles.place}>{place}</Text>
      </View>
    </View>
  );
}

function BookingStat({ icon, count, noun }) {
  return (
    <View style={styles.bookingStat}>
      <Icon name={icon} size={17} color={C.primary} />
      <Text style={styles.bookingLabel}>
        <Text style={styles.strong}>{count}</Text> {noun}{count === 1 ? '' : 's'}
      </Text>
    </View>
  );
}

function RouteCard({ ride, onPress, isNavigating, navigationPending }) {
  const seats = Number(ride.seatsFree);
  const pickup = formatDistance(ride.pickupDistanceMeters);
  const distance = formatDistance(ride.rideDistanceMeters);
  const driver = ride.driverName || 'Driver';
  const price = formatPrice(ride.pricePerSeat, ride.currency);
  const stops = ride.intermediateStops.length;
  const routeType = stops === 0 ? 'Direct' : `${stops} stop${stops === 1 ? '' : 's'}`;
  const preferences = getPreferenceIcons(ride.ridePreferences);
  const seatsLabel = Number.isFinite(seats)
    ? (seats <= 0 ? 'Full' : `${seats} seat${seats === 1 ? '' : 's'} left`)
    : null;

  const spokenDetails = [
    `${ride.from} to ${ride.to}`, `Departs ${ride.departureTime}`,
    `${price} per seat`, distance, `Driver: ${driver}`, seatsLabel,
    pickup && `Pickup ${pickup}`, routeType, ...preferences.map(({ label }) => label),
    `${ride.requestCount} ${ride.requestCount === 1 ? 'request' : 'requests'}`,
    `${ride.bookingCount} ${ride.bookingCount === 1 ? 'booking' : 'bookings'}`,
  ].filter(Boolean).join(', ');

  return (
    <PressScale
      label={spokenDetails}
      accessibilityHint="Opens ride details"
      disabled={navigationPending}
      state={{ busy: isNavigating }}
      onPress={onPress}
      style={styles.rideCard}
    >
      <View style={styles.cardTop}>
        <View style={styles.departure}>
          <View style={styles.iconTile}>
            <Icon name="clock-outline" size={20} color={C.primary} />
          </View>
          <View style={styles.grow}>
            <Text style={styles.caption}>Departs</Text>
            <Text style={styles.departureValue}>{ride.departureTime}</Text>
          </View>
        </View>
        <View style={styles.fare}>
          <Text style={styles.fareValue}>{price}</Text>
          <Text style={styles.caption}>per seat</Text>
        </View>
      </View>

      <View style={styles.routeBox}>
        <RouteStop label="Origin" place={ride.from} />
        <RouteStop label="Destination" place={ride.to} destination />
        {distance ? (
          <View style={styles.routeDistance}>
            <Icon name="map-marker-distance" size={15} color={C.primary} />
            <Text style={styles.caption}>{distance}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.driverRow}>
        <View style={styles.driver}>
          <View style={styles.avatar}>
            {ride.driverName ? (
              <Text style={styles.avatarLetter}>{ride.driverName.charAt(0).toUpperCase()}</Text>
            ) : (
              <Icon name="account-outline" size={21} color={C.primary} />
            )}
          </View>
          <View style={styles.grow}>
            <Text style={styles.driverName}>{driver}</Text>
            {ride.driverName ? <Text style={styles.caption}>Driver</Text> : null}
          </View>
        </View>
        {seatsLabel ? (
          <Pill icon="seat-passenger" label={seatsLabel} tone={seats <= 2 ? TONES.amber : TONES.primary} />
        ) : null}
      </View>

      <View style={styles.wrapRow}>
        {pickup ? <Pill icon="walk" label={`Pickup ${pickup}`} tone={TONES.grey} /> : null}
        <Pill
          icon={stops === 0 ? 'ray-start-end' : 'map-marker-path'}
          label={routeType}
          tone={stops === 0 ? TONES.green : TONES.primary}
        />
      </View>

      {preferences.length > 0 && (
        <View style={styles.preferenceRow}>
          <Text style={styles.caption}>Ride preferences</Text>
          <View style={styles.wrapRow}>
            {preferences.map(({ key, icon, label, tone }) => (
              <View key={key} accessible accessibilityLabel={label} style={[styles.preference, { backgroundColor: tone.bg }]}>
                <Icon name={icon} size={18} color={tone.fg} />
              </View>
            ))}
          </View>
        </View>
      )}

      <View style={styles.bookingStats}>
        <BookingStat icon="account-clock-outline" count={ride.requestCount} noun="request" />
        <View style={styles.statsDivider} />
        <BookingStat icon="ticket-confirmation-outline" count={ride.bookingCount} noun="booking" />
      </View>

      <View style={[styles.action, navigationPending && styles.actionDisabled]}>
        <Text style={styles.actionText}>{isNavigating ? 'Opening ride details…' : 'View details'}</Text>
        {isNavigating ? (
          <ActivityIndicator size="small" color={C.textPrimary} />
        ) : (
          <Icon name="chevron-right" size={20} color={C.textPrimary} />
        )}
      </View>
    </PressScale>
  );
}

const MemoRouteCard = memo(RouteCard);

function RideCardSkeleton() {
  return (
    <ShimmerCard style={styles.skeleton} highlightColor={C.primary}>
      <View style={styles.cardTop}>
        <SkelBox width={110} height={42} color={C.subtleSurface} />
        <SkelBox width={86} height={42} color={C.warningSurface} />
      </View>
      <View style={styles.routeBox}>
        <SkelBox width="68%" height={30} color={C.surface} />
        <SkelBox width="76%" height={30} color={C.surface} style={styles.skeletonGap} />
      </View>
      <SkelBox width="60%" height={34} color={C.subtleSurface} style={styles.skeletonGap} />
      <SkelBox width="52%" height={32} color={C.subtleSurface} style={styles.skeletonGap} />
      <SkelBox width="100%" height={42} color={C.subtleSurface} style={styles.skeletonGap} />
      <SkelBox width="100%" height={48} color={C.warningSurface} style={styles.skeletonGap} />
    </ShimmerCard>
  );
}

function ResultsLoading() {
  return (
    <View>
      <Text style={[styles.sectionTitle, styles.loadingTitle]} accessibilityLiveRegion="polite">Finding rides…</Text>
      <RideCardSkeleton />
      <RideCardSkeleton />
      <RideCardSkeleton />
    </View>
  );
}

function SearchNotice({ icon, title, message, action, onAction, error = false }) {
  return (
    <View style={styles.notice}>
      <View style={[styles.noticeIcon, error && styles.errorIcon]}>
        <Icon name={icon} size={29} color={error ? C.danger : C.primary} />
      </View>
      <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
      <Text style={styles.noticeMessage}>{message}</Text>
      {action && (
        <PressScale label={action} onPress={onAction} style={[styles.action, styles.noticeAction]}>
          <Text style={styles.actionText}>{action}</Text>
          <Icon name={error ? 'refresh' : 'arrow-right'} size={18} color={C.textPrimary} />
        </PressScale>
      )}
    </View>
  );
}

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

function FilterChoice({ label, icon, selected, disabled, onPress, radio }) {
  return (
    <Pressable
      accessibilityRole={radio ? 'radio' : 'button'}
      accessibilityLabel={label}
      accessibilityState={radio ? { checked: selected, disabled } : { selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.filterChoice, selected && styles.filterSelected, disabled && styles.filterDisabled]}
    >
      <Icon name={icon} size={16} color={C.primary} />
      <Text style={styles.filterText}>{label}</Text>
    </Pressable>
  );
}

function FilterPanel({ open, filters, onChange, onClear, acFilterAvailable, vehicleFiltersAvailable }) {
  if (!open) return null;

  function toggleType(type) {
    onChange({
      ...filters,
      types: filters.types.includes(type)
        ? filters.types.filter((item) => item !== type)
        : [...filters.types, type],
    });
  }

  return (
    <View style={styles.filterPanel}>
      <Text style={styles.fieldTitle}>Air conditioning</Text>
      <View style={styles.wrapRow} accessibilityRole="radiogroup">
        {AC_OPTIONS.map(({ value, label, icon }) => (
          <FilterChoice key={value} label={label} icon={icon} radio selected={filters.ac === value}
            disabled={value !== 'any' && !acFilterAvailable}
            onPress={() => onChange({ ...filters, ac: value })}
          />
        ))}
      </View>
      <Text style={styles.fieldTitle}>Vehicle type</Text>
      <View style={styles.wrapRow}>
        {VEHICLE_TYPES.map(type => (
          <FilterChoice key={type} label={type} icon={VEHICLE_ICONS[type]} selected={filters.types.includes(type)}
            disabled={!vehicleFiltersAvailable} onPress={() => toggleType(type)}
          />
        ))}
      </View>
      {(!acFilterAvailable || !vehicleFiltersAvailable) && (
        <Text style={styles.caption}>Vehicle and air-conditioning filters depend on the details available for these rides.</Text>
      )}
      {(filters.ac !== 'any' || filters.types.length > 0) && (
        <Pressable accessibilityRole="button" onPress={onClear} style={styles.clearFilters}>
          <Text style={styles.fieldTitle}>Clear all filters</Text>
        </Pressable>
      )}
    </View>
  );
}

function JourneySummary({ journey, onEdit }) {
  return (
    <PressScale label={journey
      ? `Edit search, ${journey.from} to ${journey.to}, ${journey.date}, ${journey.passengers} ${journey.passengers === 1 ? 'passenger' : 'passengers'}`
      : 'Search for rides'} onPress={onEdit} style={styles.summary}>
      <View style={styles.iconTile}>
        <Icon name={journey ? 'map-marker-path' : 'magnify'} size={21} color={C.primary} />
      </View>
      <View style={styles.summaryCopy}>
        <Text style={styles.onTealStrong}>{journey ? `${journey.from} → ${journey.to}` : 'Find your ride'}</Text>
        {journey && (
          <Text style={styles.onTealCaption}>
            {journey.date} · {journey.passengers} {journey.passengers === 1 ? 'passenger' : 'passengers'}
          </Text>
        )}
      </View>
      <View style={styles.summaryEdit}>
        <Icon name={journey ? 'pencil-outline' : 'chevron-down'} size={19} color={C.primary} />
        <Text style={styles.fieldTitle}>{journey ? 'Edit search' : 'Open search'}</Text>
      </View>
    </PressScale>
  );
}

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
  const [submittedJourney, setSubmittedJourney] = useState(null);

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
    setSubmittedJourney({ from, to, date: cleanDate, passengers });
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
  }, [from, to, fromCoords, toCoords, date, passengers, showToast]);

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

  function locationProps(type, value, coords, setValue, setCoords) {
    return {
      appearance: 'freshMobility',
      label: type === 'origin' ? 'Origin' : 'Destination',
      color: type === 'origin' ? C.primary : C.warningForeground,
      value,
      hasCoords: Boolean(coords),
      onChangeText: (text) => {
        setValue(text);
        setCoords(null);
      },
      onSelect: ({ name, latitude, longitude }) => {
        setValue(name);
        setCoords({ latitude, longitude });
      },
      onPickMap: () => openMapPicker(type),
    };
  }

  const header = (
    <SafeAreaView edges={['top']}>
      <View style={styles.pageHeading}>
        <Text style={styles.pageTitle} accessibilityRole="header">Explore</Text>
        <Text style={styles.body}>Search for a ride</Text>
      </View>

      {searchOpen ? (
        <View style={styles.searchPanel}>
          <View style={styles.panelHeading}>
            <View style={styles.iconTile}>
              <Icon name="map-search-outline" size={21} color={C.primary} />
            </View>
            <View style={styles.grow}>
              <Text style={styles.onTealStrong} accessibilityRole="header">Find your ride</Text>
              <Text style={styles.onTealCaption}>Search for places or pick them on the map</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close search"
              onPress={() => setSearchOpen(false)} style={styles.tealControl}
            >
              <Icon name="chevron-up" size={23} color={C.surface} />
            </Pressable>
          </View>

          <View style={styles.locationStack}>
            <PlaceInput {...locationProps('origin', from, fromCoords, setFrom, setFromCoords)} />
            <Pressable accessibilityRole="button" accessibilityLabel="Swap origin and destination"
              onPress={swapLocations} style={styles.swap}
            >
              <Icon name="swap-vertical" size={21} color={C.primary} />
            </Pressable>
            <PlaceInput {...locationProps('destination', to, toCoords, setTo, setToCoords)} />
          </View>

          <View style={styles.tripControls}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Select travel date, ${date}`}
              onPress={() => setShowDatePicker(true)} style={styles.dateControl}
            >
              <Icon name="calendar-month-outline" size={21} color={C.primary} />
              <View style={styles.grow}>
                <Text style={styles.caption}>Travel date</Text>
                <Text style={styles.fieldTitle}>{date}</Text>
              </View>
              <Icon name="chevron-down" size={18} color={C.primary} />
            </Pressable>
            <View style={styles.passengerControl}>
              <View style={styles.grow}>
                <Text style={styles.fieldTitle}>Passengers</Text>
                <Text style={styles.caption}>Seats needed</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Remove one passenger"
                accessibilityState={{ disabled: passengers <= 1 }} disabled={passengers <= 1}
                onPress={() => setPassengers((count) => Math.max(1, count - 1))}
                style={[styles.step, passengers <= 1 && styles.stepDisabled]}
              >
                <Icon name="minus" size={20} color={C.primary} />
              </Pressable>
              <Text style={styles.passengerCount} accessibilityLiveRegion="polite">{passengers}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Add one passenger"
                accessibilityState={{ disabled: passengers >= 12 }} disabled={passengers >= 12}
                onPress={() => setPassengers((count) => Math.min(12, count + 1))}
                style={[styles.step, passengers >= 12 && styles.stepDisabled]}
              >
                <Icon name="plus" size={20} color={C.primary} />
              </Pressable>
            </View>
          </View>

          {showDatePicker && (
            <DateTimePicker value={selectedCalendarDate} mode="date" display="default"
              minimumDate={minimumDate} onChange={handleDateChange}
            />
          )}
          {searchError ? (
            <View style={styles.validation} accessibilityLiveRegion="polite">
              <Icon name="alert-circle-outline" size={20} color={C.danger} />
              <Text style={[styles.body, styles.grow]}>{searchError}</Text>
            </View>
          ) : null}
          <PressScale label="Search available rides" onPress={handleSearch} disabled={loading}
            state={{ busy: loading }} style={[styles.action, loading && styles.actionDisabled]}
          >
            {loading ? (
              <ActivityIndicator color={C.textPrimary} />
            ) : (
              <Icon name="magnify" size={21} color={C.textPrimary} />
            )}
            <Text style={styles.actionText}>Search rides</Text>
          </PressScale>
        </View>
      ) : (
        <JourneySummary journey={submittedJourney} onEdit={() => setSearchOpen(true)} />
      )}

      {hasSearched && !loading && !apiError && (
        <>
          <View style={styles.resultsHeader}>
            <View style={styles.grow}>
              <Text style={styles.sectionTitle} accessibilityRole="header">Available rides</Text>
              <Text style={styles.body} accessibilityLiveRegion="polite">
                {activeFilterCount > 0
                  ? `${visibleRides.length} of ${rides.length} rides`
                  : `${rides.length} ride${rides.length === 1 ? '' : 's'} found`}
              </Text>
            </View>
            <Pressable accessibilityRole="button"
              accessibilityLabel={activeFilterCount ? `Filters, ${activeFilterCount} active` : 'Filters'}
              accessibilityState={{ expanded: filtersOpen }} onPress={() => setFiltersOpen((open) => !open)}
              style={[styles.filtersButton, (filtersOpen || activeFilterCount > 0) && styles.filterSelected]}
            >
              <Icon name="tune-variant" size={19} color={C.primary} />
              <Text style={styles.fieldTitle}>Filters</Text>
              {activeFilterCount > 0 && <Text style={styles.filterCount}>{activeFilterCount}</Text>}
            </Pressable>
          </View>
          <FilterPanel open={filtersOpen} filters={filters} onChange={setFilters} onClear={clearFilters}
            acFilterAvailable={acFilterAvailable} vehicleFiltersAvailable={vehicleFiltersAvailable}
          />
        </>
      )}
    </SafeAreaView>
  );

  const filteredOut = rides.length > 0 && visibleRides.length === 0;
  const emptyComponent = loading ? (
    <ResultsLoading />
  ) : apiError ? (
    <SearchNotice icon="wifi-off" title="Couldn't search rides" message={apiError}
      action="Try again" onAction={handleSearch} error
    />
  ) : !hasSearched ? (
    <SearchNotice icon="map-marker-path" title="Plan your next ride"
      message="Choose an origin, destination, and date to find a ride."
    />
  ) : (
    <SearchNotice
      icon={filteredOut ? 'filter-off-outline' : 'car-off'}
      title={filteredOut ? 'No rides match your filters' : 'No rides found'}
      message={filteredOut ? 'Clear your filters to see more rides.' : 'Try a different travel date or change your pickup or destination.'}
      action={filteredOut ? 'Clear filters' : 'Change search'}
      onAction={filteredOut ? clearFilters : () => setSearchOpen(true)}
    />
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]}
      data={hasSearched && !apiError ? visibleRides : []}
      keyExtractor={(item, index) => String(item.id ?? item._id ?? `ride-${index}`)}
      ListHeaderComponent={header}
      ListEmptyComponent={emptyComponent}
      accessibilityState={{ busy: loading }}
      renderItem={renderItem}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.background },
  content: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: SP.lg, paddingTop: SP.lg },
  pageHeading: { marginBottom: SP.lg },
  pageTitle: { color: C.textPrimary, fontSize: 28, fontWeight: '800', marginBottom: SP.xs },
  sectionTitle: { color: C.textPrimary, fontSize: 21, fontWeight: '700' },
  body: { color: C.textSecondary, fontSize: 14 },
  caption: { color: C.textSecondary, fontSize: 12 },
  strong: { color: C.textPrimary, fontWeight: '800' },
  grow: { flex: 1, minWidth: 0 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm },
  iconTile: {
    width: 40, height: 40, borderRadius: R.sm, backgroundColor: C.secondary,
    alignItems: 'center', justifyContent: 'center',
  },
  searchPanel: { backgroundColor: C.primary, borderRadius: 20, padding: SP.lg, marginBottom: SP.lg },
  panelHeading: { flexDirection: 'row', alignItems: 'center', gap: SP.md, marginBottom: SP.md },
  onTealStrong: { color: C.surface, fontSize: 17, fontWeight: '700' },
  onTealCaption: { color: C.surface, fontSize: 12, marginTop: SP.xs },
  tealControl: {
    width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: C.border, borderRadius: R.sm,
  },
  locationStack: { zIndex: 2 },
  swap: {
    width: 44, height: 44, marginVertical: SP.xs, alignSelf: 'center',
    alignItems: 'center', justifyContent: 'center', borderRadius: R.pill, backgroundColor: C.secondary,
  },
  tripControls: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm, marginTop: SP.md },
  dateControl: {
    flexGrow: 1, flexBasis: 136, minHeight: 52, backgroundColor: C.surface,
    flexDirection: 'row', alignItems: 'center', gap: SP.sm, padding: SP.sm, borderRadius: R.sm,
  },
  passengerControl: {
    flexGrow: 1, flexBasis: 195, minHeight: 52, backgroundColor: C.surface,
    flexDirection: 'row', alignItems: 'center', gap: SP.xs, padding: SP.xs, paddingLeft: SP.sm, borderRadius: R.sm,
  },
  fieldTitle: { color: C.textPrimary, fontSize: 14, fontWeight: '700' },
  passengerCount: { color: C.textPrimary, fontSize: 15, fontWeight: '700', minWidth: 24, textAlign: 'center' },
  step: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: R.sm, backgroundColor: C.secondary },
  stepDisabled: { backgroundColor: C.disabled },
  validation: {
    flexDirection: 'row', alignItems: 'center', gap: SP.sm, padding: SP.md, backgroundColor: C.dangerSurface,
    borderRadius: R.sm, marginTop: SP.md,
  },
  action: {
    minHeight: 48, marginTop: SP.md, paddingVertical: SP.sm, paddingHorizontal: SP.md, backgroundColor: C.accent,
    flexDirection: 'row', gap: SP.sm, alignItems: 'center', justifyContent: 'center', borderRadius: R.sm,
  },
  actionText: { color: C.textPrimary, fontSize: 15, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  actionDisabled: { backgroundColor: C.disabled },
  summary: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SP.sm,
    padding: SP.md, borderRadius: R.md, backgroundColor: C.primary, marginBottom: SP.lg,
  },
  summaryCopy: { flexGrow: 1, flexShrink: 1, flexBasis: 135 },
  summaryEdit: {
    minHeight: 44, backgroundColor: C.secondary, borderRadius: R.sm, paddingHorizontal: SP.sm,
    flexDirection: 'row', alignItems: 'center', gap: SP.xs,
  },
  resultsHeader: { flexDirection: 'row', alignItems: 'center', gap: SP.sm, marginBottom: SP.md },
  filtersButton: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: SP.xs,
    paddingHorizontal: SP.md, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: R.sm,
  },
  filterCount: {
    backgroundColor: C.primary, color: C.surface, fontSize: 12, fontWeight: '700',
    textAlign: 'center', minWidth: 22, paddingHorizontal: SP.xs, paddingVertical: SP.xs, borderRadius: R.pill,
  },
  filterPanel: {
    gap: SP.md, padding: SP.lg, borderWidth: 1, borderColor: C.border,
    borderRadius: R.md, backgroundColor: C.surface, marginBottom: SP.md,
  },
  filterChoice: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: SP.xs, paddingHorizontal: SP.sm,
    borderRadius: R.sm, backgroundColor: C.background, borderWidth: 1, borderColor: C.border,
  },
  filterSelected: { backgroundColor: C.secondary, borderColor: C.primary },
  filterDisabled: { opacity: 0.55 },
  filterText: { color: C.textPrimary, fontSize: 13, fontWeight: '600' },
  clearFilters: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  rideCard: {
    padding: SP.lg, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border,
    borderRadius: 20, marginBottom: SP.lg,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: SP.sm },
  departure: { flexDirection: 'row', alignItems: 'center', flexGrow: 1, flexBasis: 126, gap: SP.sm },
  departureValue: { color: C.textPrimary, fontSize: 18, fontWeight: '800' },
  fare: { paddingVertical: SP.xs, paddingHorizontal: SP.md, backgroundColor: C.warningSurface, borderRadius: R.sm },
  fareValue: { color: C.textPrimary, fontSize: 18, fontWeight: '800' },
  routeBox: { marginTop: SP.md, padding: SP.md, backgroundColor: C.background, borderRadius: R.sm },
  routeStop: { flexDirection: 'row', gap: SP.sm, minHeight: 48 },
  routeRail: { width: 27, alignItems: 'center' },
  routeLine: { position: 'absolute', width: 2, top: 14, bottom: -12, backgroundColor: C.border },
  routeMarker: {
    width: 26, height: 26, marginTop: 2, backgroundColor: C.secondary, borderRadius: R.pill,
    alignItems: 'center', justifyContent: 'center',
  },
  destinationMarker: { backgroundColor: C.primary },
  routeCopy: { flex: 1, paddingBottom: SP.sm },
  place: { color: C.textPrimary, fontSize: 15, fontWeight: '700', marginTop: 2 },
  routeDistance: { flexDirection: 'row', alignItems: 'center', gap: SP.xs, marginLeft: 35 },
  driverRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: SP.sm, marginVertical: SP.md },
  driver: { flexDirection: 'row', alignItems: 'center', gap: SP.sm, flexGrow: 1, flexBasis: 132 },
  avatar: { width: 38, height: 38, borderRadius: R.pill, backgroundColor: C.secondary, alignItems: 'center', justifyContent: 'center' },
  avatarLetter: { color: C.textPrimary, fontSize: 16, fontWeight: '800' },
  driverName: { color: C.textPrimary, fontSize: 15, fontWeight: '700' },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: SP.xs, maxWidth: '100%',
    paddingHorizontal: SP.sm, paddingVertical: SP.xs, minHeight: 30, borderRadius: R.pill,
  },
  pillText: { color: C.textPrimary, fontSize: 12, fontWeight: '600', flexShrink: 1 },
  preferenceRow: { gap: SP.sm, marginTop: SP.md },
  preference: { width: 34, height: 34, borderRadius: R.sm, alignItems: 'center', justifyContent: 'center' },
  bookingStats: {
    flexDirection: 'row', alignItems: 'center', gap: SP.sm, marginTop: SP.md,
    padding: SP.sm, borderRadius: R.sm, backgroundColor: C.subtleSurface,
  },
  bookingStat: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SP.xs },
  bookingLabel: { color: C.textPrimary, flexShrink: 1, fontSize: 13 },
  statsDivider: { width: 1, minHeight: 25, backgroundColor: C.border },
  skeleton: { borderColor: C.border, borderRadius: 20, elevation: 0, shadowOpacity: 0 },
  skeletonGap: { marginTop: SP.md },
  loadingTitle: { marginBottom: SP.md },
  notice: {
    alignItems: 'center', gap: SP.sm, backgroundColor: C.surface, borderRadius: 20,
    borderWidth: 1, borderColor: C.border, padding: SP.xl, marginBottom: SP.lg,
  },
  noticeIcon: {
    width: 60, height: 60, borderRadius: R.pill, backgroundColor: C.secondary,
    alignItems: 'center', justifyContent: 'center', marginBottom: SP.xs,
  },
  errorIcon: { backgroundColor: C.dangerSurface },
  noticeMessage: { color: C.textSecondary, textAlign: 'center', fontSize: 14 },
  noticeAction: { minWidth: 144 },
});
