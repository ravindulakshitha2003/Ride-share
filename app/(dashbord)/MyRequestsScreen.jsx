import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';

import PassengerBookingCard from '../../components/booking/PassengerBookingCard';
import RequestListCard from '../../components/booking/RequestListCard';
import CancelBookingModal from '../../components/booking/CancelBookingModal';
import { MAX_W, SP, SkelBox, withAlpha } from '../../components/ui';
import { BackgroundCircles, useAppFonts, withFont } from '../../components/ride/rideDesign';
import useCancelBooking from '../../hooks/useCancelBooking';
import useAuth from '../../hooks/useAuth';
import { getAllPassengerRequests, getIncomingRequests } from '../../api/bookingApi';
import { isActive, normalizeBookingList } from '../../utils/passengerBooking';
import { dashboardColors as C, freshMobility } from '../../theme/colors';

const POLL_INTERVAL_MS = 15000;
const REQUEST_STATUSES = ['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED'];
const INITIAL_SECTION = { items: [], loaded: false, loading: true, refreshing: false, error: null };

// Normalize the authenticated role before exposing the driver inbox.
function normalizeRole(role) {
  if (typeof role !== 'string') return null;

  const value = role.trim().toLowerCase();

  return value === 'driver' || value === 'passenger'
    ? value
    : null;
}

// Pending received requests are the ones that still need a driver response.
const isPendingRequest = (request) =>
  String(request.status || '').toUpperCase() === 'PENDING';

// Accept each response shape returned by the incoming-request endpoint.
function normalizeDriverRequestList(result) {
  if (Array.isArray(result)) return result;

  if (Array.isArray(result?.requests)) {
    return result.requests;
  }

  if (Array.isArray(result?.bookings)) {
    return result.bookings;
  }

  if (Array.isArray(result?.data)) {
    return result.data;
  }

  return [];
}

// Resolve the booking identifier used by both details routes.
function getBookingId(item) {
  return (
    item?.bookingId ||
    item?.booking_id ||
    item?.id ||
    null
  );
}

// Read the passenger name across supported response shapes.
function getPassengerName(request) {
  return (
    request.passengerName ||
    request.passenger?.name ||
    request.passenger?.fullName ||
    request.passenger_name ||
    'Passenger'
  );
}

// Resolve a location name from either a string or a location object.
function getLocationName(location, fallback) {
  if (typeof location === 'string') return location;

  return (
    location?.name ||
    location?.address ||
    location?.locationName ||
    fallback
  );
}

// Resolve the actual passenger pickup using the available journey fields.
function getPickup(request) {
  return (
    getLocationName(
      request.pickup,
      null
    ) ||
    getLocationName(
      request.passengerJourney?.pickup,
      null
    ) ||
    getLocationName(
      request.passengerJourney?.pickupLocation,
      null
    ) ||
    getLocationName(
      request.matchedJourney?.pickup,
      null
    ) ||
    'Pickup location'
  );
}

// Resolve the actual passenger drop-off using the available journey fields.
function getDropoff(request) {
  return (
    getLocationName(
      request.dropoff,
      null
    ) ||
    getLocationName(
      request.passengerJourney?.dropoff,
      null
    ) ||
    getLocationName(
      request.passengerJourney?.dropoffLocation,
      null
    ) ||
    getLocationName(
      request.matchedJourney?.dropoff,
      null
    ) ||
    'Drop-off location'
  );
}

// Show a readable relative time with a fallback for invalid timestamps.
function timeAgo(dateString) {
  if (!dateString) return '';

  const diffSec = Math.floor(
    (Date.now() - new Date(dateString).getTime()) / 1000
  );

  if (!Number.isFinite(diffSec) || diffSec < 0) return '';

  if (diffSec < 60) return 'Just now';

  const diffMin = Math.floor(diffSec / 60);

  if (diffMin < 60) return `${diffMin}m ago`;

  const diffH = Math.floor(diffMin / 60);

  if (diffH < 24) return `${diffH}h ago`;

  const diffD = Math.floor(diffH / 24);

  if (diffD < 7) return `${diffD}d ago`;

  return new Date(dateString).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
}

// Translate a driver inbox request to the shared card without changing the details payload.
function DriverRequestCard({ request, onPress, fontsReady }) {
  const status = String(request.status || '').toUpperCase();
  const seats = Number(request.requestedSeats ?? request.requested_seats);
  return (
    <RequestListCard
      title={getPassengerName(request)}
      timestamp={timeAgo(request.createdAt || request.created_at) || 'Time unavailable'}
      status={status}
      statusLabel={status === 'CONFIRMED' ? 'Accepted' : undefined}
      pickup={getPickup(request)}
      dropoff={getDropoff(request)}
      facts={[{
        icon: 'seat-passenger',
        label: seats > 0 ? `${seats} seat${seats === 1 ? '' : 's'}` : 'Seats unavailable',
      }]}
      note={request.note || request.passengerNote || request.passenger_note}
      reason={status === 'REJECTED' ? request.rejectReason || request.reject_reason
        : status === 'CANCELLED' ? request.cancelReason || request.cancel_reason : undefined}
      actionLabel={isPendingRequest(request) ? 'Review request' : 'View details'}
      onPress={onPress}
      fontsReady={fontsReady}
    />
  );
}

// Show the shape of a request card while initial data is loading.
function RequestCardSkeleton({ styles }) {
  return (
    <View style={styles.skeleton} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.skeletonHeader}>
        <SkelBox width={40} height={40} color={C.subtleSurface} radius={12} />
        <View style={styles.skeletonCopy}>
          <SkelBox width="55%" height={14} color={C.subtleSurface} />
          <SkelBox width="38%" height={12} color={C.subtleSurface} style={{ marginTop: SP.xs }} />
        </View>
        <SkelBox width={72} height={26} color={C.subtleSurface} />
      </View>
      <View style={styles.skeletonRoute}>
        <SkelBox width="72%" height={16} color={C.subtleSurface} />
        <SkelBox width="90%" height={16} color={C.subtleSurface} style={{ marginTop: SP.xl }} />
      </View>
      <SkelBox width="32%" height={28} color={C.subtleSurface} style={{ marginTop: SP.md }} />
      <SkelBox width="100%" height={48} color={C.subtleSurface} radius={12} style={{ marginTop: SP.lg }} />
    </View>
  );
}

// Serve as both the request summary and the filter control, keeping counts data-driven.
function RequestFilter({ label, count, selected, accent, onPress, styles }) {
  const foreground = selected ? (accent ? C.textPrimary : C.surface) : C.textPrimary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={`${label}, ${count === null ? 'count unavailable' : count + ' requests'}`}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.filter, selected && (accent ? styles.filterAccentSelected : styles.filterSelected), pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.filterCount, { color: foreground }]}>{count ?? '—'}</Text>
      <Text style={[styles.filterLabel, { color: foreground }]}>{label}</Text>
    </Pressable>
  );
}

// Display a section-specific empty or failure message and its available recovery action.
function ListState({ icon, title, message, error = false, actionLabel, onAction, styles }) {
  return (
    <View style={styles.state}>
      <View style={[styles.stateIcon, error && { backgroundColor: C.dangerSurface }]}>
        <Icon name={icon} size={32} color={error ? C.dangerForeground : C.primary} />
      </View>
      <Text accessibilityRole="header" style={[styles.stateTitle, error && styles.stateErrorText]}>{title}</Text>
      <Text style={[styles.stateMessage, error && styles.stateErrorText]}>{message}</Text>
      {onAction && (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => [styles.stateButton, pressed && styles.pressed]}
        >
          <Text style={styles.stateButtonText}>{actionLabel}</Text>
          <Icon name="arrow-right" size={18} color={C.surface} />
        </Pressable>
      )}
    </View>
  );
}

// Control both request lists, their independent loading states and the existing booking flows.
export default function MyRequestsScreen() {
  const router = useRouter();
  const fontsReady = useAppFonts();
  const styles = fontsReady ? outfitStyles : systemStyles;
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const isDriver = normalizeRole(user?.role) === 'driver';
  const [section, setSection] = useState('received');
  const [filter, setFilter] = useState('all');
  const [sections, setSections] = useState({ received: INITIAL_SECTION, mine: INITIAL_SECTION });
  const fetching = useRef({ received: false, mine: false });
  const queuedReload = useRef({ received: false, mine: false });
  const currentKey = isDriver && section === 'received' ? 'received' : 'mine';
  const showReceived = currentKey === 'received';
  const { items, loaded, loading, refreshing, error } = sections[currentKey];

  // Merge only the requested section so a background refresh cannot replace the other section's state.
  const updateSection = useCallback((key, values) => {
    setSections((previous) => ({ ...previous, [key]: { ...previous[key], ...values } }));
  }, []);

  // Fetch the active section using the original APIs and keep existing results during silent refresh.
  const loadSection = useCallback(async (key, { silent = false, refresh = false, afterCurrent = false } = {}) => {
    if (refresh) updateSection(key, { refreshing: true });
    if (fetching.current[key]) {
      if (afterCurrent) queuedReload.current[key] = true;
      return;
    }
    fetching.current[key] = true;
    if (!silent) updateSection(key, { loading: true });

    try {
      let nextItems;
      if (key === 'received') {
        const results = await Promise.all(REQUEST_STATUSES.map((status) => getIncomingRequests({ status })));
        const requests = results.flatMap(normalizeDriverRequestList);
        nextItems = Array.from(new Map(requests.map((request) => [String(getBookingId(request)), request])).values());
      } else {
        nextItems = normalizeBookingList(await getAllPassengerRequests());
      }
      if (!queuedReload.current[key]) updateSection(key, { items: nextItems, loaded: true, error: null });
    } catch (err) {
      if (!queuedReload.current[key]) updateSection(key, { error: err.message || 'Unable to load requests.' });
    } finally {
      fetching.current[key] = false;
      updateSection(key, { loading: false, refreshing: false });
      if (queuedReload.current[key]) {
        queuedReload.current[key] = false;
        await loadSection(key, { silent: true });
      }
    }
  }, [updateSection]);

  // Refresh immediately on focus or section change, then poll the visible section only.
  useFocusEffect(useCallback(() => {
    loadSection(currentKey);
    const interval = setInterval(() => loadSection(currentKey, { silent: true }), POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [currentKey, loadSection]));

  // Use the same guarded fetch for pull-to-refresh and the header refresh control.
  const handleRefresh = useCallback(() => {
    loadSection(currentKey, { silent: true, refresh: true });
  }, [currentKey, loadSection]);

  // Refresh passenger bookings after the shared cancellation flow completes.
  const cancel = useCancelBooking({ onDone: () => loadSection('mine', { silent: true, afterCurrent: true }) });

  // Keep the existing passenger details route and booking parameter.
  const openDetails = useCallback((bookingId) => {
    if (!bookingId) return;
    router.push({ pathname: '/MyRequestDetailsScreen', params: { bookingId: String(bookingId) } });
  }, [router]);

  // Open the driver review/details screen with the original request payload.
  const openDriverRequest = useCallback((request) => {
    const bookingId = getBookingId(request);
    if (!bookingId) return;
    router.push({
      pathname: '/(booking)/RequestDetailsScreen',
      params: { bookingId: String(bookingId), request: JSON.stringify(request) },
    });
  }, [router]);

  // Switch the driver's inbox and outgoing request list with a reset filter.
  const switchSection = (next) => {
    if (section === next) return;
    setSection(next);
    setFilter('all');
  };

  const receivedCount = sections.received.items.filter(isPendingRequest).length;
  const activeCount = sections.mine.items.filter(isActive).length;
  const openCount = showReceived ? receivedCount : activeCount;
  const displayed = useMemo(() => {
    const isOpen = showReceived ? isPendingRequest : isActive;
    if (filter === 'active') return items.filter(isOpen);
    if (filter === 'past') return items.filter((item) => !isOpen(item));
    return items;
  }, [items, showReceived, filter]);

  const filters = [
    { key: 'all', label: 'All', count: items.length },
    { key: 'active', label: showReceived ? 'Pending' : 'Active', count: openCount },
    { key: 'past', label: showReceived ? 'Responded' : 'Past', count: items.length - openCount },
  ];

  // Keep the role switch and filter summary visible for all list states.
  const renderHeader = () => (
    <View>
      <LinearGradient
        colors={[withAlpha(C.primary, 0.15), C.surface, withAlpha(freshMobility.accent, 0.18)]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={styles.heading}
      >
        <View style={styles.headingCopy}>
          <Text style={styles.title} accessibilityRole="header">{showReceived ? 'Ride requests' : 'My requests'}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh requests"
          accessibilityState={{ busy: refreshing || loading, disabled: refreshing || loading }}
          disabled={refreshing || loading}
          onPress={handleRefresh}
          style={({ pressed }) => [styles.refreshButton, pressed && styles.pressed]}
        >
          {refreshing || loading
            ? <ActivityIndicator color={C.primary} size="small" />
            : <Icon name="refresh" color={C.primary} size={23} />}
        </Pressable>
      </LinearGradient>

      {isDriver && (
        <View style={styles.switcher}>
          {[
            { key: 'received', label: 'Received', icon: 'inbox-arrow-down-outline', count: receivedCount },
            { key: 'mine', label: 'My requests', icon: 'ticket-outline', count: activeCount },
          ].map((tab) => {
            const selected = currentKey === tab.key;
            const accent = tab.key === 'mine';
            const foreground = selected ? (accent ? C.textPrimary : C.surface) : C.textSecondary;
            return (
              <Pressable
                key={tab.key}
                onPress={() => switchSection(tab.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                style={({ pressed }) => [styles.switchButton, selected && (accent ? styles.switchAccentSelected : styles.switchSelected), pressed && styles.pressed]}
              >
                <Icon name={tab.icon} size={19} color={foreground} />
                <Text style={[styles.switchLabel, { color: foreground }]}>{tab.label}</Text>
                {sections[tab.key].loaded && (
                  <View style={[styles.switchCount]}>
                    <Text style={styles.switchCountText}>{tab.count}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      )}

      <View style={styles.filters}>
        {filters.map((tab) => (
          <RequestFilter
            key={tab.key}
            label={tab.label}
            count={loaded ? tab.count : null}
            selected={filter === tab.key}
            accent={tab.key === 'active'}
            styles={styles}
            onPress={() => setFilter(tab.key)}
          />
        ))}
      </View>

      {error && items.length > 0 && (
        <View style={styles.refreshError} accessibilityLiveRegion="polite">
          <Icon name="alert-outline" size={20} color={C.dangerForeground} />
          <Text style={styles.refreshErrorText}>Could not refresh. Showing previous results.</Text>
          <Pressable accessibilityRole="button" onPress={handleRefresh} style={styles.refreshErrorRetry}>
            <Text style={styles.refreshErrorText}>Retry</Text>
          </Pressable>
        </View>
      )}

    </View>
  );

  // Present the initial loading, retry, or filter-specific empty state inside the same list shell.
  const renderEmpty = () => {
    if (loading && !items.length) {
      return (
        <View>
          <Text style={styles.loadingText} accessibilityLiveRegion="polite">Loading requests...</Text>
          {[0, 1, 2].map((key) => <RequestCardSkeleton key={key} styles={styles} />)}
        </View>
      );
    }
    if (error && !items.length) {
      return <ListState error icon="wifi-alert" title="Couldn't load requests" message={error} actionLabel="Try again" onAction={() => loadSection(currentKey)} styles={styles} />;
    }
    let message;
    if (showReceived) {
      message = filter === 'active' ? 'No passengers are waiting for your response.'
        : filter === 'past' ? 'Requests you have responded to will appear here.'
        : 'Passenger requests for your rides will appear here.';
    } else {
      message = filter === 'active' ? 'You have no active requests right now.'
        : filter === 'past' ? 'Completed, rejected and cancelled requests will appear here.'
        : 'Your ride requests will appear here when you request a ride.';
    }
    return (
      <ListState
        icon={filter === 'active' ? 'clipboard-check-outline' : 'ticket-outline'}
        title={filter === 'active' ? (showReceived ? 'No pending requests' : 'No active requests') : 'No requests'}
        message={message}
        actionLabel={filter !== 'all' && items.length > 0 ? 'Show all requests' : undefined}
        onAction={filter !== 'all' && items.length > 0 ? () => setFilter('all') : undefined}
        styles={styles}
      />
    );
  };

  // Render each request with the correct role-specific navigation and cancellation handlers.
  const renderItem = ({ item }) => showReceived
    ? <DriverRequestCard request={item} onPress={() => openDriverRequest(item)} fontsReady={fontsReady} />
    : (
      <PassengerBookingCard
        booking={item}
        onPress={() => openDetails(getBookingId(item))}
        onCancel={() => cancel.open(getBookingId(item))}
        cancelDisabled={cancel.cancelling}
        fontsReady={fontsReady}
      />
    );

  return (
    <SafeAreaView style={styles.shell} edges={['top', 'left', 'right']}>
      <BackgroundCircles />
      <FlatList
        key={currentKey}
        data={displayed}
        keyExtractor={(item, index) => String(getBookingId(item) || index)}
        renderItem={renderItem}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]}
        ListHeaderComponent={renderHeader()}
        ListEmptyComponent={renderEmpty}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[C.primary]} tintColor={C.primary} />}
        showsVerticalScrollIndicator={false}
      />
      <CancelBookingModal cancel={cancel} appearance="freshMobility" />
    </SafeAreaView>
  );
}

const requestStyles = {
  shell: { flex: 1, backgroundColor: C.surface },
  content: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: SP.lg, paddingTop: SP.lg, flexGrow: 1 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: SP.md, marginBottom: SP.md, padding: SP.md, borderRadius: 16, backgroundColor: C.surface },
  headingCopy: { flex: 1, minWidth: 0 },
  title: { fontSize: 28, fontWeight: '800', color: C.textPrimary },
  refreshButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  switcher: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm, backgroundColor: C.surface, marginBottom: SP.md },
  switchButton: { flexGrow: 1, flexBasis: 130, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SP.xs, minHeight: 44, padding: SP.sm, borderRadius: 12, flexWrap: 'wrap', backgroundColor: C.secondary },
  switchSelected: { backgroundColor: C.primary },
  switchAccentSelected: { backgroundColor: freshMobility.accent },
  switchLabel: { fontSize: 16, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  switchCount: { backgroundColor: C.surface, borderRadius: 8, paddingHorizontal: SP.xs, minWidth: 21, alignItems: 'center' },
  switchCountText: { fontSize: 12, color: C.primary, fontWeight: '700' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm, marginBottom: SP.lg },
  filter: { flexGrow: 1, flexBasis: 86, minHeight: 48, alignItems: 'center', justifyContent: 'center', padding: SP.sm, backgroundColor: C.secondary, borderRadius: 12, gap: 2 },
  filterSelected: { backgroundColor: C.primary },
  filterAccentSelected: { backgroundColor: freshMobility.accent },
  filterCount: { fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  filterLabel: { fontSize: 14, fontWeight: '600', flexShrink: 1, textAlign: 'center' },
  refreshError: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SP.sm, padding: SP.md, backgroundColor: C.surface, borderRadius: 12, marginBottom: SP.md },
  refreshErrorText: { fontSize: 15, color: C.dangerForeground, flexShrink: 1, fontWeight: '800' },
  refreshErrorRetry: { marginLeft: 'auto', minHeight: 44, justifyContent: 'center', paddingHorizontal: SP.md, borderRadius: 10, borderWidth: 1, borderColor: C.dangerForeground },
  state: { backgroundColor: C.surface, borderRadius: 16, alignItems: 'center', padding: SP.xxl, gap: SP.sm },
  stateIcon: { width: 58, height: 58, borderRadius: 29, backgroundColor: C.subtleSurface, alignItems: 'center', justifyContent: 'center', marginBottom: SP.xs },
  stateTitle: { fontSize: 19, fontWeight: '700', color: C.textPrimary, textAlign: 'center' },
  stateMessage: { fontSize: 14, color: C.textSecondary, textAlign: 'center' },
  stateErrorText: { color: C.dangerForeground, fontWeight: '800' },
  stateButton: { minHeight: 48, paddingHorizontal: SP.lg, paddingVertical: SP.md, borderRadius: 12, backgroundColor: C.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SP.sm, marginTop: SP.sm },
  stateButtonText: { fontSize: 14, color: C.surface, fontWeight: '700', flexShrink: 1 },
  loadingText: { fontSize: 13, color: C.textSecondary, marginBottom: SP.md },
  skeleton: { borderRadius: 20, backgroundColor: C.surface, padding: SP.md, marginBottom: SP.md },
  skeletonHeader: { flexDirection: 'row', alignItems: 'center', gap: SP.sm },
  skeletonCopy: { flex: 1 },
  skeletonRoute: { backgroundColor: C.secondary, borderRadius: 14, padding: SP.md, marginTop: SP.md },
  pressed: { transform: [{ scale: 0.98 }] },
};

const systemStyles = StyleSheet.create(requestStyles);
const outfitStyles = StyleSheet.create(withFont(requestStyles));
