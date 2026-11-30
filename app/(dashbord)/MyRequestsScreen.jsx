// app/(booking)/MyRequestsScreen.jsx
// Passenger view: every ride request I have made, with a quick Cancel button.

import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
import { getAllPassengerRequests } from '../../api/bookingApi';
import { isActive, normalizeBookingList } from '../../utils/passengerBooking';
import { colors as C } from '../../theme/colors';

const POLL_INTERVAL_MS = 15000;

export default function MyRequestsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all'); // all | active | past

  // Prevent two API requests from running at the same time.
  const isFetching = useRef(false);

  const loadBookings = useCallback(async ({ silent = false } = {}) => {
    if (isFetching.current) return;
    isFetching.current = true;

    if (!silent) setLoading(true);

    try {
      setError(null);
      const result = await getAllPassengerRequests();
      setBookings(normalizeBookingList(result));
    } catch (err) {
      console.error('Failed to load passenger requests:', err);
      setError(err.message || 'Unable to load your requests.');
    } finally {
      isFetching.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Load when the screen is focused, then poll while it stays focused.
  useFocusEffect(
    useCallback(() => {
      loadBookings({ silent: false });
      const interval = setInterval(() => loadBookings({ silent: true }), POLL_INTERVAL_MS);
      return () => clearInterval(interval);
    }, [loadBookings])
  );

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadBookings({ silent: true });
  }, [loadBookings]);

  // Cancel flow (popup + API call). Reloads the list when finished.
  const cancel = useCancelBooking({ onDone: () => loadBookings({ silent: true }) });

  const openDetails = useCallback(
    (bookingId) => {
      if (!bookingId) return;
      router.push({
        pathname: '/MyRequestDetailsScreen',
        params: { bookingId: String(bookingId) },
      });
    },
    [router]
  );

  const activeCount = useMemo(() => bookings.filter(isActive).length, [bookings]);

  const displayed = useMemo(() => {
    if (filter === 'active') return bookings.filter(isActive);
    if (filter === 'past') return bookings.filter((b) => !isActive(b));
    return bookings;
  }, [bookings, filter]);

  /* ---------- Shared pieces ---------- */
  const background = (
    <>
      <View pointerEvents="none" style={styles.glowA} />
      <View pointerEvents="none" style={styles.glowB} />
    </>
  );

  const header = (
    <View style={styles.header}>
      <View style={styles.headerIcon}>
        <Icon name="ticket-account" size={26} color={C.primary} />
      </View>
      <View style={styles.headerCopy}>
        <Text style={styles.title}>My Requests</Text>
        <Text style={styles.subtitle}>Track the rides you have requested.</Text>
      </View>
      {activeCount > 0 ? (
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{activeCount}</Text>
        </View>
      ) : null}
    </View>
  );

  const tabs = (
    <View style={styles.tabsWrap}>
      {[
        { key: 'all', label: `All (${bookings.length})` },
        { key: 'active', label: `Active (${activeCount})` },
        { key: 'past', label: `Past (${bookings.length - activeCount})` },
      ].map((tab) => (
        <Pressable
          key={tab.key}
          onPress={() => setFilter(tab.key)}
          style={[styles.tab, filter === tab.key && styles.tabActive]}
          accessibilityRole="button"
        >
          <Text style={[styles.tabText, filter === tab.key && styles.tabTextActive]}>
            {tab.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );

  /* ---------- Loading: skeleton cards with shimmer ---------- */
  if (loading && bookings.length === 0) {
    return (
      <LinearGradient colors={[C.background, C.gradientEnd]} style={styles.flex}>
        {background}
        <View style={[styles.content, { paddingTop: SP.lg }]}>
          {header}
          <View style={styles.loadingBanner}>
            <Icon name="progress-clock" size={18} color={C.primary} />
            <Text style={styles.loadingBannerText}>Loading your requests...</Text>
          </View>
          <RequestCardSkeleton />
          <RequestCardSkeleton />
          <RequestCardSkeleton />
        </View>
      </LinearGradient>
    );
  }

  /* ---------- Error (nothing to show yet) ---------- */
  if (error && bookings.length === 0) {
    return (
      <LinearGradient colors={[C.background, C.gradientEnd]} style={styles.flex}>
        {background}
        <View style={styles.center}>
          <View style={[styles.stateIcon, { backgroundColor: C.dangerSoft }]}>
            <Icon name="wifi-alert" size={32} color={C.danger} />
          </View>
          <Text style={styles.errorTitle}>Couldn't load your requests</Text>
          <Text style={styles.stateMessage}>{error}</Text>
          <PressScale
            onPress={() => loadBookings({ silent: false })}
            label="Try again"
            style={styles.retryButton}
          >
            <Icon name="refresh" size={18} color={C.white} />
            <Text style={styles.retryButtonText}>Try again</Text>
          </PressScale>
        </View>
      </LinearGradient>
    );
  }

  const renderEmpty = () => {
    if (loading) return null;
    const text =
      filter === 'active'
        ? 'You have no active requests right now.'
        : filter === 'past'
          ? 'Completed, rejected and cancelled requests will appear here.'
          : 'When you request a ride, it will appear here.';

    return (
      <View style={styles.emptyContainer}>
        <View style={[styles.stateIcon, { backgroundColor: C.tint }]}>
          <Icon name="ticket-outline" size={32} color={C.primary} />
        </View>
        <Text style={styles.emptyTitle}>No requests</Text>
        <Text style={styles.stateMessage}>{text}</Text>
      </View>
    );
  };

  return (
    <LinearGradient colors={[C.background, C.gradientEnd]} style={styles.flex}>
      {background}

      <FlatList
        style={styles.flex}
        data={displayed}
        keyExtractor={(item) => String(item.bookingId)}
        renderItem={({ item }) => (
          <PassengerBookingCard
            booking={item}
            onPress={() => openDetails(item.bookingId)}
            onCancel={() => cancel.open(item.bookingId)}
            cancelDisabled={cancel.cancelling}
          />
        )}
        contentContainerStyle={[
          styles.content,
          { paddingTop: SP.lg, paddingBottom: insets.bottom + SP.xxxl },
          displayed.length === 0 && styles.emptyListContent,
        ]}
        ListHeaderComponent={
          <>
            {header}
            {error ? (
              <View style={styles.warning}>
                <Icon name="alert-outline" size={18} color={C.amber} />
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
    </LinearGradient>
  );
}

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

  header: { flexDirection: 'row', alignItems: 'center', marginBottom: SP.xl },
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
  title: { fontSize: 23, fontWeight: '800', color: C.secondary },
  subtitle: { fontSize: 14, color: C.textSecondary, marginTop: 3 },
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
  countText: { color: C.white, fontSize: 15, fontWeight: '800' },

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
  tabText: { fontSize: 13, fontWeight: '700', color: C.textSecondary },
  tabTextActive: { color: C.white },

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
  loadingBannerText: { color: C.primary, fontSize: 13, fontWeight: '800', marginLeft: SP.sm },

  emptyListContent: { flexGrow: 1 },
  emptyContainer: { alignItems: 'center', paddingHorizontal: SP.xxl, paddingTop: SP.xxxl },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: C.secondary, marginTop: SP.lg },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: SP.xxl },
  stateIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorTitle: { fontSize: 18, fontWeight: '800', color: C.danger, marginTop: SP.lg },
  stateMessage: { fontSize: 14, color: C.textSecondary, textAlign: 'center', marginTop: SP.sm },
  retryButton: {
    marginTop: SP.xl,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SP.xxl,
    height: 48,
    backgroundColor: C.primary,
    borderRadius: R.md,
  },
  retryButtonText: { color: C.white, fontWeight: '800', fontSize: 15, marginLeft: SP.sm },

  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SP.lg,
    padding: SP.md,
    backgroundColor: C.warningSoft,
    borderRadius: R.sm,
  },
  warningText: { flex: 1, color: C.amber, fontSize: 12, fontWeight: '600', marginLeft: SP.sm },
});