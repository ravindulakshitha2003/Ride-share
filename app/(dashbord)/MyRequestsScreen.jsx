
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import PassengerBookingCard from '../../components/booking/PassengerBookingCard';
import CancelBookingModal from '../../components/booking/CancelBookingModal';

import {
  MAX_W,
  PressScale,
  R,
  RequestCardSkeleton,
  SHADOW,
  SP,
  withAlpha,
} from '../../components/booking/bookingUi';

import useCancelBooking from '../../hooks/useCancelBooking';
import useAuth from '../../hooks/useAuth';

import {
  getAllPassengerRequests,
  getIncomingRequests,
} from '../../api/bookingApi';

import {
  isActive,
  normalizeBookingList,
} from '../../utils/passengerBooking';

import { colors as C } from '../../theme/colors';

const POLL_INTERVAL_MS = 15000;

/* =======================================================
   ROLE
======================================================= */

function normalizeRole(role) {
  if (typeof role !== 'string') return null;

  const value = role.trim().toLowerCase();

  return value === 'driver' || value === 'passenger'
    ? value
    : null;
}

/* =======================================================
   HELPERS
======================================================= */

const isPendingRequest = (request) =>
  String(request.status || '').toUpperCase() === 'PENDING';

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

function getBookingId(item) {
  return (
    item?.bookingId ||
    item?.booking_id ||
    item?.id ||
    null
  );
}

function getPassengerName(request) {
  return (
    request.passengerName ||
    request.passenger?.name ||
    request.passenger?.fullName ||
    request.passenger_name ||
    'Passenger'
  );
}

function getLocationName(location, fallback) {
  if (typeof location === 'string') return location;

  return (
    location?.name ||
    location?.address ||
    location?.locationName ||
    fallback
  );
}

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

function getStatusMeta(status) {
  switch (String(status || '').toUpperCase()) {
    case 'PENDING':
      return {
        label: 'Pending',
        bg: C.warningSoft,
        fg: C.amber,
      };

    case 'CONFIRMED':
      return {
        label: 'Accepted',
        bg: C.successSoft,
        fg: C.success,
      };

    case 'COMPLETED':
      return {
        label: 'Completed',
        bg: C.successSoft,
        fg: C.success,
      };

    case 'REJECTED':
      return {
        label: 'Rejected',
        bg: C.dangerSoft,
        fg: C.danger,
      };

    case 'CANCELLED':
      return {
        label: 'Cancelled',
        bg: C.dangerSoft,
        fg: C.danger,
      };

    default:
      return {
        label: 'Update',
        bg: C.tint,
        fg: C.primary,
      };
  }
}

/* =======================================================
   SCREEN SHELL
======================================================= */

function Shell({ children }) {
  return (
    <LinearGradient
      colors={[C.background, C.gradientEnd]}
      style={styles.flex}
    >
      <View pointerEvents="none" style={styles.glowA} />
      <View pointerEvents="none" style={styles.glowB} />

      <SafeAreaView style={styles.flex} edges={['top']}>
        {children}
      </SafeAreaView>
    </LinearGradient>
  );
}

/* =======================================================
   DRIVER REQUEST CARD
======================================================= */

function DriverRequestCard({ request, onPress }) {
  const status = getStatusMeta(request.status);
  const pending = isPendingRequest(request);

  const passengerName = getPassengerName(request);

  const pickup = getPickup(request);
  const dropoff = getDropoff(request);

  const requestedSeats =
    Number(request.requestedSeats ?? request.requested_seats) || 1;

  const createdAt =
    request.createdAt ||
    request.created_at;

  const note =
    request.note ||
    request.passengerNote ||
    request.passenger_note ||
    null;

  const cardStyle = StyleSheet.flatten([
    styles.card,
    pending && styles.cardPending,
  ]);

  return (
    <PressScale
      onPress={onPress}
      label={`Open request from ${passengerName}`}
      style={cardStyle}
    >
      <View style={styles.cardTop}>
        <View style={styles.avatar}>
          <Icon
            name="account-circle-outline"
            size={26}
            color={C.primary}
          />
        </View>

        <View style={styles.cardTopCopy}>
          <Text style={styles.passengerName} numberOfLines={1}>
            {passengerName}
          </Text>

          <Text style={styles.timeText}>
            {timeAgo(createdAt)}
          </Text>
        </View>

        <View
          style={[
            styles.statusPill,
            { backgroundColor: status.bg },
          ]}
        >
          <Text
            style={[
              styles.statusText,
              { color: status.fg },
            ]}
          >
            {status.label}
          </Text>
        </View>
      </View>

      <View style={styles.routeBox}>
        <View style={styles.stopRow}>
          <View style={styles.dotFrom} />

          <Text style={styles.stopText} numberOfLines={1}>
            {pickup}
          </Text>
        </View>

        <View style={styles.timelineLine} />

        <View style={styles.stopRow}>
          <Icon
            name="map-marker"
            size={16}
            color={C.primary}
          />

          <Text style={styles.stopText} numberOfLines={1}>
            {dropoff}
          </Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        <View style={styles.seatChip}>
          <Icon
            name="seat-passenger"
            size={14}
            color={C.primary}
          />

          <Text style={styles.seatChipText}>
            {requestedSeats} seat{requestedSeats === 1 ? '' : 's'}
          </Text>
        </View>
      </View>

      {note ? (
        <View style={styles.noteRow}>
          <Icon
            name="note-text-outline"
            size={14}
            color={C.textSecondary}
          />

          <Text style={styles.noteText} numberOfLines={2}>
            {note}
          </Text>
        </View>
      ) : null}

      <View style={styles.cardFooter}>
        <Text style={styles.footerText}>
          {pending ? 'Review request' : 'View details'}
        </Text>

        <Icon
          name="chevron-right"
          size={18}
          color={C.primary}
        />
      </View>
    </PressScale>
  );
}

/* =======================================================
   MAIN SCREEN
======================================================= */

export default function MyRequestsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { user } = useAuth();

  const isDriver = normalizeRole(user?.role) === 'driver';

  // Driver: Received | My Requests
  const [section, setSection] = useState('received');

  const showReceived =
    isDriver && section === 'received';

  const [bookings, setBookings] = useState([]);
  const [driverRequests, setDriverRequests] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [filter, setFilter] = useState('all');

  // Prevent overlapping requests.
  const passengerFetching = useRef(false);
  const driverFetching = useRef(false);

  /* =====================================================
     PASSENGER REQUESTS
  ===================================================== */

  const loadBookings = useCallback(
    async ({ silent = false } = {}) => {
      if (passengerFetching.current) return;

      passengerFetching.current = true;

      if (!silent) setLoading(true);

      try {
        const result = await getAllPassengerRequests();

        setBookings(normalizeBookingList(result));
        setError(null);
      } catch (err) {
        console.error(
          'Failed to load passenger requests:',
          err.message
        );

        setError(
          err.message || 'Unable to load your requests.'
        );
      } finally {
        passengerFetching.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  /* =====================================================
     DRIVER RECEIVED REQUESTS
  ===================================================== */

  const loadDriverRequests = useCallback(
  async ({ silent = false } = {}) => {
    if (driverFetching.current) return;

    driverFetching.current = true;

    if (!silent) setLoading(true);

    try {
      const statuses = [
        'PENDING',
        'CONFIRMED',
        'REJECTED',
        'CANCELLED',
        'COMPLETED',
      ];

      // Fetch requests for each supported status.
      const results = await Promise.all(
        statuses.map((status) =>
          getIncomingRequests({ status })
        )
      );

      // Combine all responses.
      const allRequests = results.flatMap((result) =>
        normalizeDriverRequestList(result)
      );

      // Remove duplicates using booking ID.
      const uniqueRequests = Array.from(
        new Map(
          allRequests.map((request) => [
            String(
              request.bookingId ||
              request.booking_id ||
              request.id
            ),
            request,
          ])
        ).values()
      );

      setDriverRequests(uniqueRequests);
      setError(null);
    } catch (err) {
      console.error(
        'Failed to load driver requests:',
        err.message
      );

      setError(
        err.message || 'Unable to load received requests.'
      );
    } finally {
      driverFetching.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  },
  []
);

  /* =====================================================
     FOCUS + AUTO REFRESH
  ===================================================== */

  useFocusEffect(
    useCallback(() => {
      const loadCurrentSection = () => {
        if (isDriver && section === 'received') {
          loadDriverRequests({ silent: false });
        } else {
          loadBookings({ silent: false });
        }
      };

      loadCurrentSection();

      const interval = setInterval(() => {
        if (isDriver && section === 'received') {
          loadDriverRequests({ silent: true });
        } else {
          loadBookings({ silent: true });
        }
      }, POLL_INTERVAL_MS);

      return () => clearInterval(interval);
    }, [
      isDriver,
      section,
      loadBookings,
      loadDriverRequests,
    ])
  );

  /* =====================================================
     PULL TO REFRESH
  ===================================================== */

  const handleRefresh = useCallback(() => {
    setRefreshing(true);

    if (showReceived) {
      loadDriverRequests({ silent: true });
    } else {
      loadBookings({ silent: true });
    }
  }, [
    showReceived,
    loadBookings,
    loadDriverRequests,
  ]);

  /* =====================================================
     CANCEL BOOKING
  ===================================================== */

  const cancel = useCancelBooking({
    onDone: () => {
      loadBookings({ silent: true });
    },
  });

  /* =====================================================
     NAVIGATION
  ===================================================== */

  const openDetails = useCallback(
    (bookingId) => {
      if (!bookingId) return;

      router.push({
        pathname: '/MyRequestDetailsScreen',
        params: {
          bookingId: String(bookingId),
        },
      });
    },
    [router]
  );

  const openDriverRequest = useCallback(
    (request) => {
      const bookingId = getBookingId(request);

      if (!bookingId) return;

      router.push({
        pathname: '/(booking)/RequestDetailsScreen',
        params: {
          bookingId: String(bookingId),
          request: JSON.stringify(request),
        },
      });
    },
    [router]
  );

  /* =====================================================
     COUNTS
  ===================================================== */

  const activeCount = useMemo(
    () => bookings.filter(isActive).length,
    [bookings]
  );

  const pendingCount = useMemo(
    () => driverRequests.filter(isPendingRequest).length,
    [driverRequests]
  );

  /* =====================================================
     FILTERED LIST
  ===================================================== */

  const displayed = useMemo(() => {
    const source = showReceived
      ? driverRequests
      : bookings;

    const isOpen = showReceived
      ? isPendingRequest
      : isActive;

    if (filter === 'active') {
      return source.filter(isOpen);
    }

    if (filter === 'past') {
      return source.filter((item) => !isOpen(item));
    }

    return source;
  }, [
    showReceived,
    driverRequests,
    bookings,
    filter,
  ]);

  const tabDefs = showReceived
    ? [
        {
          key: 'all',
          label: `All (${driverRequests.length})`,
        },
        {
          key: 'active',
          label: `Pending (${pendingCount})`,
        },
        {
          key: 'past',
          label: `Responded (${driverRequests.length - pendingCount})`,
        },
      ]
    : [
        {
          key: 'all',
          label: `All (${bookings.length})`,
        },
        {
          key: 'active',
          label: `Active (${activeCount})`,
        },
        {
          key: 'past',
          label: `Past (${bookings.length - activeCount})`,
        },
      ];

  const headerBadgeCount = showReceived
    ? pendingCount
    : activeCount;

  /* =====================================================
     SECTION SWITCH
  ===================================================== */

  const switchSection = (next) => {
    setSection(next);
    setFilter('all');
    setError(null);
  };

  const switcher = isDriver ? (
    <View style={styles.switcher}>
      <Pressable
        onPress={() => switchSection('received')}
        style={[
          styles.switchBtn,
          section === 'received' && styles.switchBtnActive,
        ]}
        accessibilityRole="button"
      >
        <Icon
          name="car-multiple"
          size={16}
          color={
            section === 'received'
              ? C.white
              : C.textSecondary
          }
        />

        <Text
          style={[
            styles.switchText,
            section === 'received' && styles.switchTextActive,
          ]}
        >
          Received ({pendingCount})
        </Text>
      </Pressable>

      <Pressable
        onPress={() => switchSection('mine')}
        style={[
          styles.switchBtn,
          section === 'mine' && styles.switchBtnActive,
        ]}
        accessibilityRole="button"
      >
        <Icon
          name="ticket-account"
          size={16}
          color={
            section === 'mine'
              ? C.white
              : C.textSecondary
          }
        />

        <Text
          style={[
            styles.switchText,
            section === 'mine' && styles.switchTextActive,
          ]}
        >
          My Requests ({activeCount})
        </Text>
      </Pressable>
    </View>
  ) : null;

  /* =====================================================
     HEADER
  ===================================================== */

  const header = (
    <View style={styles.header}>
      <View style={styles.headerIcon}>
        <Icon
          name={
            showReceived
              ? 'car-multiple'
              : 'ticket-account'
          }
          size={26}
          color={C.primary}
        />
      </View>

      <View style={styles.headerCopy}>
        <Text style={styles.title}>
          {showReceived ? 'Ride Requests' : 'My Requests'}
        </Text>

        <Text style={styles.subtitle}>
          {showReceived
            ? 'Passengers who requested your rides.'
            : 'Track the rides you have requested.'}
        </Text>
      </View>

      {headerBadgeCount > 0 ? (
        <View style={styles.countBadge}>
          <Text style={styles.countText}>
            {headerBadgeCount}
          </Text>
        </View>
      ) : null}
    </View>
  );

  /* =====================================================
     FILTER TABS
  ===================================================== */

  const tabs = (
    <View style={styles.tabsWrap}>
      {tabDefs.map((tab) => (
        <Pressable
          key={tab.key}
          onPress={() => setFilter(tab.key)}
          style={[
            styles.tab,
            filter === tab.key && styles.tabActive,
          ]}
          accessibilityRole="button"
        >
          <Text
            style={[
              styles.tabText,
              filter === tab.key && styles.tabTextActive,
            ]}
          >
            {tab.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );

  /* =====================================================
     CURRENT SECTION DATA
  ===================================================== */

  const currentData = showReceived
    ? driverRequests
    : bookings;

  /* =====================================================
     LOADING STATE
  ===================================================== */

  if (loading && currentData.length === 0) {
    return (
      <Shell>
        <View
          style={[
            styles.content,
            { paddingTop: SP.lg },
          ]}
        >
          {switcher}
          {header}

          <View style={styles.loadingBanner}>
            <Icon
              name="progress-clock"
              size={18}
              color={C.primary}
            />

            <Text style={styles.loadingBannerText}>
              Loading your requests...
            </Text>
          </View>

          <RequestCardSkeleton />
          <RequestCardSkeleton />
          <RequestCardSkeleton />
        </View>
      </Shell>
    );
  }

  /* =====================================================
     ERROR STATE
  ===================================================== */

  if (error && currentData.length === 0) {
    return (
      <Shell>
        <View
          style={[
            styles.content,
            { paddingTop: SP.lg },
          ]}
        >
          {switcher}
          {header}
        </View>

        <View style={styles.center}>
          <View
            style={[
              styles.stateIcon,
              { backgroundColor: C.dangerSoft },
            ]}
          >
            <Icon
              name="wifi-alert"
              size={32}
              color={C.danger}
            />
          </View>

          <Text style={styles.errorTitle}>
            Couldn't load your requests
          </Text>

          <Text style={styles.stateMessage}>
            {error}
          </Text>

          <PressScale
            onPress={() => {
              if (showReceived) {
                loadDriverRequests({ silent: false });
              } else {
                loadBookings({ silent: false });
              }
            }}
            label="Try again"
            style={styles.retryButton}
          >
            <Icon
              name="refresh"
              size={18}
              color={C.white}
            />

            <Text style={styles.retryButtonText}>
              Try again
            </Text>
          </PressScale>
        </View>
      </Shell>
    );
  }

  /* =====================================================
     EMPTY STATE
  ===================================================== */

  const renderEmpty = () => {
    let message;

    if (showReceived) {
      message =
        filter === 'active'
          ? 'No passengers are waiting for your response.'
          : filter === 'past'
            ? 'Requests you have accepted or rejected will appear here.'
            : 'When a passenger requests one of your rides, it will appear here.';
    } else {
      message =
        filter === 'active'
          ? 'You have no active requests right now.'
          : filter === 'past'
            ? 'Completed, rejected and cancelled requests will appear here.'
            : 'When you request a ride, it will appear here.';
    }

    return (
      <View style={styles.emptyContainer}>
        <View
          style={[
            styles.stateIcon,
            { backgroundColor: C.tint },
          ]}
        >
          <Icon
            name="ticket-outline"
            size={32}
            color={C.primary}
          />
        </View>

        <Text style={styles.emptyTitle}>
          No requests
        </Text>

        <Text style={styles.stateMessage}>
          {message}
        </Text>
      </View>
    );
  };

  /* =====================================================
     MAIN RENDER
  ===================================================== */

  return (
    <Shell>
      <FlatList
        key={showReceived ? 'received' : 'mine'}
        style={styles.flex}
        data={displayed}
        keyExtractor={(item, index) =>
          String(getBookingId(item) || index)
        }
        renderItem={({ item }) =>
          showReceived ? (
            <DriverRequestCard
              request={item}
              onPress={() => openDriverRequest(item)}
            />
          ) : (
            <PassengerBookingCard
              booking={item}
              onPress={() =>
                openDetails(getBookingId(item))
              }
              onCancel={() =>
                cancel.open(getBookingId(item))
              }
              cancelDisabled={cancel.cancelling}
            />
          )
        }
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: SP.lg,
            paddingBottom: insets.bottom + SP.xxxl,
          },
          displayed.length === 0 && styles.emptyListContent,
        ]}
        ListHeaderComponent={
          <>
            {switcher}
            {header}

            {error ? (
              <View style={styles.warning}>
                <Icon
                  name="alert-outline"
                  size={18}
                  color={C.amber}
                />

                <Text style={styles.warningText}>
                  Could not refresh. Showing the previous results.
                </Text>
              </View>
            ) : null}

            {tabs}
          </>
        }
        ListEmptyComponent={renderEmpty}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[C.primary]}
            tintColor={C.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      />

      <CancelBookingModal cancel={cancel} />
    </Shell>
  );
}

/* =======================================================
   STYLES
======================================================= */

const styles = StyleSheet.create({
  flex: { flex: 1 },

  content: {
    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    paddingHorizontal: SP.lg,
  },

  glowA: {
    position: 'absolute',
    top: -80,
    right: -70,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: withAlpha(C.accent, 0.25),
  },

  glowB: {
    position: 'absolute',
    top: 260,
    left: -90,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: withAlpha(C.primary, 0.08),
  },

  switcher: {
    flexDirection: 'row',
    backgroundColor: C.surface,
    borderRadius: R.pill,
    padding: SP.xs,
    marginBottom: SP.lg,
    borderWidth: 1,
    borderColor: C.borderSubtle,
  },

  switchBtn: {
    flex: 1,
    height: 42,
    borderRadius: R.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  switchBtnActive: { backgroundColor: C.primary },

  switchText: {
    fontSize: 13,
    fontWeight: '800',
    color: C.textSecondary,
    marginLeft: SP.xs,
  },

  switchTextActive: { color: C.white },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SP.xl,
  },

  headerIcon: {
    width: 50,
    height: 50,
    borderRadius: R.md,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SP.md,
    ...SHADOW,
  },

  headerCopy: { flex: 1 },

  title: {
    fontSize: 23,
    fontWeight: '800',
    color: C.secondary,
  },

  subtitle: {
    fontSize: 14,
    color: C.textSecondary,
    marginTop: 3,
  },

  countBadge: {
    minWidth: 34,
    height: 34,
    borderRadius: 17,
    paddingHorizontal: SP.sm,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: SP.sm,
  },

  countText: {
    color: C.white,
    fontSize: 15,
    fontWeight: '800',
  },

  tabsWrap: {
    flexDirection: 'row',
    backgroundColor: C.surface,
    borderRadius: R.pill,
    padding: SP.xs,
    marginBottom: SP.lg,
    borderWidth: 1,
    borderColor: C.borderSubtle,
  },

  tab: {
    flex: 1,
    height: 38,
    borderRadius: R.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tabActive: { backgroundColor: C.primary },

  tabText: {
    fontSize: 13,
    fontWeight: '700',
    color: C.textSecondary,
  },

  tabTextActive: { color: C.white },

  card: {
    backgroundColor: C.surface,
    borderRadius: R.xl,
    padding: SP.lg,
    marginBottom: SP.md,
    borderWidth: 1,
    borderColor: C.borderSubtle,
    ...SHADOW,
  },

  cardPending: {
    borderColor: C.primary,
    borderWidth: 1.5,
  },

  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  avatar: {
    width: 44,
    height: 44,
    borderRadius: R.sm,
    backgroundColor: C.tint,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SP.md,
  },

  cardTopCopy: { flex: 1 },

  passengerName: {
    fontSize: 16,
    fontWeight: '800',
    color: C.text,
  },

  timeText: {
    fontSize: 12,
    fontWeight: '600',
    color: C.textMuted,
    marginTop: SP.xs,
  },

  statusPill: {
    paddingHorizontal: SP.md,
    height: 26,
    borderRadius: R.pill,
    justifyContent: 'center',
    marginLeft: SP.sm,
  },

  statusText: {
    fontSize: 12,
    fontWeight: '800',
  },

  routeBox: {
    marginTop: SP.md,
    backgroundColor: C.background,
    borderRadius: R.md,
    padding: SP.md,
  },

  stopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 22,
  },

  dotFrom: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 3,
    borderColor: C.primary,
    backgroundColor: C.surface,
    marginHorizontal: 2,
  },

  stopText: {
    flex: 1,
    color: C.text,
    fontSize: 14,
    fontWeight: '700',
    marginLeft: SP.sm,
  },

  timelineLine: {
    width: 2,
    height: 14,
    backgroundColor: C.line,
    marginLeft: 7,
    marginVertical: 2,
  },

  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SP.md,
  },

  seatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.tint,
    borderRadius: R.pill,
    paddingHorizontal: SP.md,
    height: 28,
  },

  seatChipText: {
    color: C.primary,
    fontSize: 12,
    fontWeight: '800',
    marginLeft: SP.xs,
  },

  noteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: SP.md,
  },

  noteText: {
    flex: 1,
    color: C.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginLeft: SP.sm,
  },

  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: SP.md,
    paddingTop: SP.md,
    borderTopWidth: 1,
    borderTopColor: C.borderSubtle,
  },

  footerText: {
    color: C.primary,
    fontSize: 13,
    fontWeight: '800',
    marginRight: SP.xs,
  },

  loadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: C.tint,
    borderRadius: R.pill,
    paddingVertical: SP.sm,
    paddingHorizontal: SP.lg,
    marginBottom: SP.lg,
  },

  loadingBannerText: {
    color: C.primary,
    fontSize: 13,
    fontWeight: '800',
    marginLeft: SP.sm,
  },

  emptyListContent: { flexGrow: 1 },

  emptyContainer: {
    alignItems: 'center',
    paddingHorizontal: SP.xxl,
    paddingTop: SP.xxxl,
  },

  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: C.secondary,
    marginTop: SP.lg,
  },

  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SP.xxl,
  },

  stateIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },

  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: C.danger,
    marginTop: SP.lg,
  },

  stateMessage: {
    fontSize: 14,
    color: C.textSecondary,
    textAlign: 'center',
    marginTop: SP.sm,
  },

  retryButton: {
    marginTop: SP.xl,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SP.xxl,
    height: 48,
    backgroundColor: C.primary,
    borderRadius: R.md,
  },

  retryButtonText: {
    color: C.white,
    fontWeight: '800',
    fontSize: 15,
    marginLeft: SP.sm,
  },

  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SP.lg,
    padding: SP.md,
    backgroundColor: C.warningSoft,
    borderRadius: R.sm,
  },

  warningText: {
    flex: 1,
    color: C.amber,
    fontSize: 12,
    fontWeight: '600',
    marginLeft: SP.sm,
  },
});
