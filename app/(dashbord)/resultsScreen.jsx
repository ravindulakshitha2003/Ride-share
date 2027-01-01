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
import { useFocusEffect, useRouter, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';

import PlaceInput from '../../components/map/PlaceInput';
import { MAX_W, PressScale, R, SP, ShimmerCard, SkelBox } from '../../components/ui';
import { setMapPickerSelectionHandler } from '../../context/mapNavigation';
import { searchAvailableRides } from '../../api/rideApi';
import {
  C, withFont, useAppFonts, BackgroundCircles, HeaderBand, Road, SwapButton, RideCard,
} from '../../components/ride/rideDesign';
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
    suggestedPickup: row.suggested_pickup || row.suggestedPickup || null,
    suggestedDropoff: row.suggested_dropoff || row.suggestedDropoff || null,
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

const MemoRouteCard = memo(RideCard);

function RideCardSkeleton() {
  return (
    <ShimmerCard style={styles.skeleton} highlightColor={C.primary}>
      <View style={styles.cardTop}>
        <SkelBox width={110} height={42} color={C.subtleSurface} />
        <SkelBox width={86} height={42} color={C.secondary} />
      </View>
      <View style={styles.routeBox}>
        <SkelBox width="68%" height={30} color={C.surface} />
        <SkelBox width="76%" height={30} color={C.surface} style={styles.skeletonGap} />
      </View>
      <SkelBox width="60%" height={34} color={C.subtleSurface} style={styles.skeletonGap} />
      <SkelBox width="52%" height={32} color={C.subtleSurface} style={styles.skeletonGap} />
      <SkelBox width="100%" height={42} color={C.subtleSurface} style={styles.skeletonGap} />
      <SkelBox width="100%" height={48} color={C.secondary} style={styles.skeletonGap} />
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

function SearchNotice({ icon, title, message, action, onAction, error = false, badge }) {
  return (
    <View style={styles.notice}>
      {badge ? (
        <View style={styles.noticeBadge}>
          <Text style={styles.noticeBadgeText}>{badge}</Text>
        </View>
      ) : (
        <View style={[styles.noticeIcon, error && styles.errorIcon]}>
          <Icon name={icon} size={29} color={error ? C.dangerForeground : C.primary} />
        </View>
      )}
      <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
      <Text style={styles.noticeMessage}>{message}</Text>
      {action && (
        <PressScale label={action} onPress={onAction} style={[styles.action, styles.noticeAction]}>
          <Text style={styles.actionText}>{action}</Text>
          <Icon name={error ? 'refresh' : 'arrow-right'} size={18} color={C.surface} />
        </PressScale>
      )}
    </View>
  );
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDisplayDate(value) {
  const d = parseLocalDate(value);
  if (!d) return value;
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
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

// Match the icon color to the filter selection state.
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
      <Icon name={icon} size={16} color={selected ? C.primary : C.textSecondary} />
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

// Search and filter rides, then open the selected ride details.
export default function ResultsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showToast } = useToast();
  const params = useLocalSearchParams();
  const fontsReady = useAppFonts();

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

      setRides(rows.map((row) => ({
        ...mapBackendRide(row, cleanDate),
        requestedJourney: {
          origin: { ...fromCoords, name: from },
          destination: { ...toCoords, name: to },
          travel: { date: cleanDate, time: null, timezone: 'Asia/Colombo' },
          seats: passengers,
        },
      })));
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
  }, [fromCoords, toCoords, from, to, date, passengers, showToast]);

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
            suggested_pickup: item.suggestedPickup || raw.suggested_pickup || null,
            suggested_dropoff: item.suggestedDropoff || raw.suggested_dropoff || null,
            matched_route_segment:
              item.matchedRouteSegment || raw.matched_route_segment || raw.geometry,

            // Search coordinates passed as fallback
            searchPickup: item.requestedJourney?.origin,
            searchDropoff: item.requestedJourney?.destination,
            requestedTravel: item.requestedJourney?.travel,
            requestedSeats: item.requestedJourney?.seats,
            currency: item.currency || raw.currency,
          };

          requestAnimationFrame(() => {
            try {
              router.push({
                pathname: '/ride-details',
                params: {
                  ride: JSON.stringify(rideDetails),
                  passengers: String(item.requestedJourney?.seats ?? 1),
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
    [router, navigatingRideId, showToast]
  );

  function locationProps(type, value, coords, setValue, setCoords) {
    return {
      appearance: 'freshMobility',
      label: type === 'origin' ? 'Origin' : 'Destination',
      color: type === 'origin' ? C.primary : C.accent,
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
      {searchOpen ? (
        <>
          <HeaderBand title="Find your ride" subtitle="Where are you heading?"
            right={
              <Pressable accessibilityRole="button" accessibilityLabel="Close search"
                onPress={() => setSearchOpen(false)} style={styles.closeControl}
              >
                <Icon name="chevron-up" size={23} color={C.primary} />
              </Pressable>
            }
          >
            <Road />
          </HeaderBand>

          <View style={styles.searchPanel}>
            <View style={styles.locationStack}>
              <View style={[styles.fieldAccent, { zIndex: 2, borderColor: C.primary }]}>
                <PlaceInput {...locationProps('origin', from, fromCoords, setFrom, setFromCoords)} />
              </View>
              <SwapButton onPress={swapLocations} />
              <View style={[styles.fieldAccent, { zIndex: 1, borderColor: C.accent }]}>
                <PlaceInput {...locationProps('destination', to, toCoords, setTo, setToCoords)} />
              </View>
            </View>

            <View style={styles.tripControls}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Select travel date, ${date}`}
                onPress={() => setShowDatePicker(true)} style={styles.dateControl}
              >
                <Text style={styles.dateLabel}>Travel date</Text>
                <Text style={styles.dateValue}>{formatDisplayDate(date)}</Text>
              </Pressable>
              <View style={styles.passengerControl}>
                <Text style={styles.caption}>Passengers</Text>
                <View style={styles.passengerRow}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Remove one passenger"
                    accessibilityState={{ disabled: passengers <= 1 }} disabled={passengers <= 1}
                    onPress={() => setPassengers((count) => Math.max(1, count - 1))}
                    style={[styles.step, passengers <= 1 && styles.stepDisabled]}
                  >
                    <Icon name="minus" size={20} color={passengers <= 1 ? C.textSecondary : C.primary} />
                  </Pressable>
                  <Text style={styles.passengerCount} accessibilityLiveRegion="polite">{passengers}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel="Add one passenger"
                    accessibilityState={{ disabled: passengers >= 12 }} disabled={passengers >= 12}
                    onPress={() => setPassengers((count) => Math.min(12, count + 1))}
                    style={[styles.step, passengers >= 12 && styles.stepDisabled]}
                  >
                    <Icon name="plus" size={20} color={passengers >= 12 ? C.textSecondary : C.primary} />
                  </Pressable>
                </View>
              </View>
            </View>

            {showDatePicker && (
              <DateTimePicker value={selectedCalendarDate} mode="date" display="default"
                minimumDate={minimumDate} onChange={handleDateChange}
              />
            )}
            {searchError ? (
              <View style={styles.validation} accessibilityLiveRegion="polite">
                <Icon name="alert-circle-outline" size={20} color={C.dangerForeground} />
                <Text style={[styles.body, styles.grow]}>{searchError}</Text>
              </View>
            ) : null}
            <PressScale label="Search available rides" onPress={handleSearch} disabled={loading}
              state={{ busy: loading }} style={[styles.action, loading && styles.actionDisabled]}
            >
              {loading ? (
                <ActivityIndicator color={C.textPrimary} />
              ) : (
                <Icon name="magnify" size={21} color={C.surface} />
              )}
              <Text style={[styles.actionText, loading && { color: C.textSecondary }]}>Search rides</Text>
            </PressScale>
          </View>
        </>
      ) : hasSearched ? (
        <View style={styles.editSearchRow}>
          {/* Reopen the existing search with all entered values available. */}
          <PressScale label="Edit search" onPress={() => setSearchOpen(true)}
            state={{ expanded: false }} style={styles.editSearchButton}
          >
            <Icon name="pencil-outline" size={18} color={C.primary} />
            <Text style={styles.editSearchText}>Edit search</Text>
          </PressScale>
        </View>
      ) : (
        <View style={styles.summaryCard}>
          <Text style={styles.collapsedTitle} accessibilityRole="header">Explore</Text>
          <PressScale label="Search rides" onPress={() => setSearchOpen(true)}
            state={{ expanded: false }} style={styles.action}
          >
            <Icon name="magnify" size={20} color={C.surface} />
            <Text style={styles.actionText}>Search rides</Text>
          </PressScale>
        </View>
      )}

      {hasSearched && !loading && !apiError && (
        <>
          <HeaderBand title="Available rides"
            subtitle={activeFilterCount > 0
              ? `${visibleRides.length} of ${rides.length} rides`
              : `${rides.length} ride${rides.length === 1 ? '' : 's'} found`}
            right={
              <Pressable accessibilityRole="button"
                accessibilityLabel={activeFilterCount ? `Filters, ${activeFilterCount} active` : 'Filters'}
                accessibilityState={{ expanded: filtersOpen }}
                onPress={() => setFiltersOpen((open) => !open)}
                style={styles.filtersButton}
              >
                <Icon name="tune-variant" size={19} color={activeFilterCount > 0 ? C.primary : C.textSecondary} />
                <Text style={styles.filtersText}>Filters</Text>
                {activeFilterCount > 0 && <Text style={styles.filterCount}>{activeFilterCount}</Text>}
              </Pressable>
            }
          />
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
  ) : !hasSearched ? null : (
    <SearchNotice
      icon="filter-off-outline"
      badge={filteredOut ? null : '0 rides'}
      title={filteredOut ? 'No rides match your filters' : 'No rides found'}
      message={filteredOut ? 'Clear your filters to see more rides.' : 'Try a different date or location to find your next ride.'}
      action={filteredOut ? 'Clear filters' : 'Change search'}
      onAction={filteredOut ? clearFilters : () => setSearchOpen(true)}
    />
  );

  if (!fontsReady) return <View style={styles.screen} />;

  return (
    <View style={styles.screen}>
      <BackgroundCircles />
      <FlatList
        style={styles.list}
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
    </View>
  );
}

const styles = StyleSheet.create(withFont({
  screen: { flex: 1, backgroundColor: C.background },
  content: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: SP.lg, paddingTop: SP.lg },
  sectionTitle: { color: C.textPrimary, fontSize: 21, fontWeight: '700' },
  body: { color: C.textSecondary, fontSize: 14, lineHeight: 20 },
  caption: { color: C.textSecondary, fontSize: 12 },
  grow: { flex: 1, minWidth: 0 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm },
  searchPanel: {
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 18, padding: SP.md, marginBottom: SP.lg,
  },
  closeControl: {
    width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
    borderRadius: R.sm, backgroundColor: C.secondary,
  },
  locationStack: { zIndex: 2 },
  tripControls: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm, marginTop: SP.md },
  dateControl: {
    flexGrow: 1, flexBasis: 136, minHeight: 64, backgroundColor: C.secondary,
    justifyContent: 'center', gap: 2, padding: SP.md, borderRadius: R.md,
  },
  dateLabel: { color: C.primary, fontSize: 12, fontWeight: '600' },
  dateValue: { color: C.textPrimary, fontSize: 15, fontWeight: '800' },
  passengerControl: {
    flexGrow: 1, flexBasis: 170, minHeight: 64, backgroundColor: C.surface,
    justifyContent: 'center', gap: 2, paddingVertical: SP.sm, paddingHorizontal: SP.md, borderRadius: R.md,
  },
  passengerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fieldTitle: { color: C.textPrimary, fontSize: 14, fontWeight: '700' },
  passengerCount: { color: C.textPrimary, fontSize: 17, fontWeight: '800', minWidth: 28, textAlign: 'center' },
  step: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: R.pill, backgroundColor: C.secondary },
  stepDisabled: { backgroundColor: C.disabled },
  validation: {
    flexDirection: 'row', alignItems: 'center', gap: SP.sm, padding: SP.md, backgroundColor: C.dangerSurface,
    borderRadius: R.sm, marginTop: SP.md,
  },
  summaryCard: {
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 18, padding: SP.md, marginBottom: SP.lg, gap: SP.xs,
  },
  collapsedTitle: { color: C.textPrimary, fontSize: 28, fontWeight: '800' },
  editSearchRow: { alignItems: 'flex-end', marginBottom: SP.md },
  editSearchButton: {
    minHeight: 44, paddingHorizontal: SP.md, paddingVertical: SP.sm, gap: SP.xs,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderRadius: R.pill, backgroundColor: C.surface,
  },
  editSearchText: { color: C.primary, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  action: {
    minHeight: 48, marginTop: SP.md, paddingVertical: SP.sm, paddingHorizontal: SP.md, backgroundColor: C.primary,
    flexDirection: 'row', gap: SP.sm, alignItems: 'center', justifyContent: 'center', borderRadius: R.md,
  },
  actionText: { color: C.surface, fontSize: 15, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  actionDisabled: { backgroundColor: C.disabled },
  filtersButton: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: SP.xs,
    paddingHorizontal: SP.md, backgroundColor: C.surface, borderRadius: R.md,
  },
  filtersText: { color: C.textPrimary, fontSize: 14, fontWeight: '700' },
  filterCount: {
    backgroundColor: C.accent, color: C.textPrimary, fontSize: 12, fontWeight: '700',
    textAlign: 'center', minWidth: 22, paddingHorizontal: SP.xs, paddingVertical: SP.xs, borderRadius: R.pill,
    overflow: 'hidden',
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
  noticeBadge: {
    paddingVertical: SP.md, paddingHorizontal: SP.xl, borderRadius: R.md,
    backgroundColor: C.secondary, marginBottom: SP.xs,
  },
  noticeBadgeText: { color: C.primary, fontSize: 18, fontWeight: '700' },
  cardTop: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: SP.sm },
  routeBox: { marginTop: SP.md, padding: SP.md, backgroundColor: C.secondary, borderRadius: R.sm },
  skeleton: { borderWidth: 0, borderRadius: 20, elevation: 0, shadowOpacity: 0 },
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
  noticeAction: { alignSelf: 'stretch' },
  list: { flex: 1 },
  fieldAccent: { borderLeftWidth: 5, borderRadius: 14, paddingLeft: 6 },
}));
