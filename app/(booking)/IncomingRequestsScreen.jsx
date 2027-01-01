// app/(booking)/IncomingRequestsScreen.jsx

import { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import RequestCard from '../../components/booking/RequestCard';
import {
  MAX_W,
  PressScale,
  R,
  RequestCardSkeleton,
  SHADOW,
  SP,
  withAlpha,
} from '../../components/booking/bookingUi';
import { getIncomingRequests } from '../../api/bookingApi';
import { dashboardColors as C } from '../../theme/colors';
import { SafeAreaProviderCompat } from 'expo-router/build/react-navigation/index.js';

const POLL_INTERVAL_MS = 10000;

export default function IncomingRequestsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Prevent two API requests from running at the same time.
  const isFetching = useRef(false);

  // Fetch all pending pages while preventing overlapping poll and refresh requests.
  const loadRequests = useCallback(async ({ silent = false } = {}) => {
    if (isFetching.current) return;

    isFetching.current = true;

    if (!silent) {
      setLoading(true);
    }

    try {
      setError(null);

      const rows = new Map();
      const limit = 100;
      for (let offset = 0; ; offset += limit) {
        const data = await getIncomingRequests({ status: 'PENDING', limit, offset });
        if (!Array.isArray(data)) break;
        data.forEach(item => rows.set(item.bookingId, item));
        if (data.length < limit) break;
      }
      setRequests([...rows.values()]);
    } catch (err) {
      console.error('Failed to load incoming requests:', err);
      setError(err.message || 'Unable to load incoming requests.');
    } finally {
      isFetching.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Load requests when this screen becomes active.
  // Poll every 10 seconds while the screen is focused.
  useFocusEffect(
    useCallback(() => {
      loadRequests({ silent: false });

      const interval = setInterval(() => {
        loadRequests({ silent: true });
      }, POLL_INTERVAL_MS);

      return () => {
        clearInterval(interval);
      };
    }, [loadRequests])
  );

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadRequests({ silent: true });
  }, [loadRequests]);

  const openRequestDetails = useCallback(
    (bookingId) => {
      if (!bookingId) {
        console.warn('Cannot open request: bookingId is missing.');
        return;
      }

      router.push({
        pathname: '/(booking)/RequestDetailsScreen',
        params: { bookingId },
      });
    },
    [router]
  );

  const renderRequest = ({ item }) => (
    <RequestCard
      request={item}
      onPress={() => openRequestDetails(item.bookingId)}
    />
  );

  /* ---------- Page header (same style family as the Results page) ---------- */
  const header = (
    <SafeAreaProviderCompat>
    <View style={styles.header}>
      <View style={styles.headerIcon}>
        <Icon name="inbox-arrow-down-outline" size={26} color={C.primary} />
      </View>
      <View style={styles.headerCopy}>
        <Text style={styles.title}>Incoming Requests</Text>
        <Text style={styles.subtitle}>Review passenger requests for your rides.</Text>
      </View>
      {requests.length > 0 ? (
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{requests.length}</Text>
        </View>
      ) : null}
    </View>
    </SafeAreaProviderCompat>
  );

  const background = (
    <>
    </>
  );

  /* ---------- Loading: skeleton cards with shimmer ---------- */
  if (loading && requests.length === 0) {
    return (
      <View style={[styles.flex, { backgroundColor: C.surface }]}>
        {background}
        <View style={[styles.content, { paddingTop: SP.lg }]}>
          {header}
          <View style={styles.loadingBanner}>
            <Icon name="progress-clock" size={18} color={C.primary} />
            <Text style={styles.loadingBannerText}>Loading requests...</Text>
          </View>
          <RequestCardSkeleton />
          <RequestCardSkeleton />
          <RequestCardSkeleton />
        </View>
      </View>
    );
  }

  /* ---------- Error (nothing to show yet) ---------- */
  if (error && requests.length === 0) {
    return (
      <View style={[styles.flex, { backgroundColor: C.surface }]}>
        {background}
        <View style={styles.center}>
          <View style={[styles.stateIcon, { backgroundColor: C.dangerSoft }]}>
            <Icon name="wifi-alert" size={32} color={C.danger} />
          </View>
          <Text style={styles.errorTitle}>Couldn't load requests</Text>
          <Text style={styles.stateMessage}>{error}</Text>

          <PressScale
            onPress={() => loadRequests({ silent: false })}
            label="Try again"
            style={styles.retryButton}
          >
            <Icon name="refresh" size={18} color={C.white} />
            <Text style={styles.retryButtonText}>Try again</Text>
          </PressScale>
        </View>
      </View>
    );
  }

  const renderEmpty = () => {
    if (loading) return null;

    return (
      <View style={styles.emptyContainer}>
        <View style={[styles.stateIcon, { backgroundColor: C.tint }]}>
          <Icon name="inbox-outline" size={32} color={C.primary} />
        </View>
        <Text style={styles.emptyTitle}>No incoming requests</Text>
        <Text style={styles.stateMessage}>
          New passenger booking requests will appear here.
        </Text>
      </View>
    );
  };

  return (
    <View style={[styles.flex, { backgroundColor: C.surface }]}>
      {background}

      <FlatList
        style={styles.flex}
        data={requests}
        keyExtractor={(item) => String(item.bookingId)}
        renderItem={renderRequest}
        contentContainerStyle={[
          styles.content,
          { paddingTop: SP.lg, paddingBottom: insets.bottom + SP.xxxl },
          requests.length === 0 && styles.emptyListContent,
        ]}
        ListHeaderComponent={
          <>
            {header}
            {error ? (
              <View style={styles.warning}>
                <Icon name="alert-outline" size={18} color={C.amber} />
                <Text style={styles.warningText}>
                  Could not refresh requests. Showing the previous results.
                </Text>
              </View>
            ) : null}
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
    </View>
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
  title: { fontSize: 23, fontWeight: '800', color: C.textPrimary },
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
  emptyTitle: { fontSize: 18, fontWeight: '800', color: C.textPrimary, marginTop: SP.lg },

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
  errorTitle: { fontSize: 18, fontWeight: '800', color: C.danger, marginTop: SP.lg },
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