// app/(review)/reviews.jsx
// =============================================================================
// Ratings & reviews list page.
//
// My own page   -> two tabs: "Received" (with average + bars) and "Written".
// Someone else  -> only the reviews they received (no Written tab).
//
// Open it with:
//   router.push('/reviews')                                   // my reviews
//   router.push({ pathname: '/reviews', params: { tab: 'written' } })
//   router.push({ pathname: '/reviews', params: { userId, name } }) // a driver's reviews
// =============================================================================

import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import useAuth from '../../hooks/useAuth';
import useUserReviews from '../../hooks/useUserReviews';
import ReviewCard, { ReviewCardSkeleton } from '../../components/review/ReviewCard';
import RatingSummaryCard, { RatingSummaryCardSkeleton } from '../../components/review/RatingSummaryCard';
import {
  LoadingPill,
  PageHeader,
  PageShell,
  R,
  SHADOW,
  SP,
  StateView,
  ui,
  WarningBanner,
} from '../../components/review/reviewUi';
import { firstName } from '../../utils/reviewFormat';
import { dashboardColors as C } from '../../theme/colors';

const TABS = [
  { key: 'received', label: 'Received', icon: 'inbox-arrow-down-outline' },
  { key: 'written', label: 'Written', icon: 'pencil-outline' },
];

// Pill-shaped tab switcher.
function Tabs({ value, onChange }) {
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {TABS.map((t) => {
        const active = value === t.key;
        return (
          <Pressable
            key={t.key}
            onPress={() => onChange(t.key)}
            style={[styles.tab, active && styles.tabActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Icon name={t.icon} size={16} color={active ? C.white : C.primary} />
            <Text style={[styles.tabText, { color: active ? C.white : C.primary }]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function ReviewsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const { user } = useAuth();

  const myId = user?.id ?? user?._id ?? null;
  // No userId param (or my own id) -> this is my page.
  const viewingMe = !params.userId || String(params.userId) === String(myId);
  const [tab, setTab] = useState(params.tab === 'written' ? 'written' : 'received');
  const type = viewingMe ? tab : 'received';

  const {
    reviews,
    summary,
    hasMore,
    loading,
    refreshing,
    loadingMore,
    error,
    refreshError,
    refresh,
    loadMore,
    retry,
  } = useUserReviews({ userId: viewingMe ? undefined : String(params.userId), type });

  const openDetails = useCallback(
    (reviewId) => router.push({ pathname: '/review-details', params: { reviewId } }),
    [router],
  );

  // Header texts depend on whose page / which tab.
  const title = viewingMe ? 'Ratings & reviews' : `${firstName(params.name)}'s reviews`;
  const subtitle = viewingMe
    ? type === 'received'
      ? 'What co-travellers say about you'
      : 'Reviews you gave after your trips'
    : 'What co-travellers say about them';
  const count = type === 'received' ? summary?.count : undefined;

  const header = useMemo(
    () => (
      <View>
        <PageHeader icon="star-circle-outline" title={title} subtitle={subtitle} count={count} />
        {viewingMe && <Tabs value={tab} onChange={setTab} />}
        <WarningBanner message={refreshError} />

        {/* Summary only on the "received" list */}
        {type === 'received' &&
          (loading ? (
            <RatingSummaryCardSkeleton />
          ) : (
            !error && summary?.count > 0 && <RatingSummaryCard summary={summary} />
          ))}

        {loading && <LoadingPill text="Loading reviews..." />}
      </View>
    ),
    [title, subtitle, count, viewingMe, tab, refreshError, type, loading, error, summary],
  );

  // What to show when the list has no items.
  const empty = useMemo(() => {
    if (loading) {
      return (
        <View>
          <ReviewCardSkeleton />
          <ReviewCardSkeleton />
          <ReviewCardSkeleton />
        </View>
      );
    }
    if (error) {
      return <StateView type="error" title="Couldn't load reviews" message={error} onAction={retry} />;
    }
    if (type === 'written') {
      return (
        <StateView
          icon="pencil-outline"
          title="No reviews written yet"
          message="After a completed trip, you can rate your driver or passenger from the booking details."
        />
      );
    }
    return (
      <StateView
        icon="star-outline"
        title="No reviews yet"
        message={
          viewingMe
            ? 'Complete trips to start collecting ratings from your co-travellers.'
            : 'This user has not received any reviews yet.'
        }
      />
    );
  }, [loading, error, retry, type, viewingMe]);

  const footer = loadingMore ? (
    <ActivityIndicator color={C.primary} style={{ marginVertical: SP.lg }} />
  ) : !hasMore && reviews.length > 0 ? (
    <Text style={styles.end}>You've seen all reviews</Text>
  ) : null;

  return (
    <PageShell>
      <FlatList
        data={loading ? [] : reviews}
        keyExtractor={(item) => String(item.reviewId)}
        renderItem={({ item }) => (
          <ReviewCard review={item} perspective={type} onPress={() => openDetails(item.reviewId)} />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        contentContainerStyle={[ui.content, { paddingTop: SP.lg, paddingBottom: insets.bottom + SP.xxxl }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[C.primary]} tintColor={C.primary} />
        }
        showsVerticalScrollIndicator={false}
      />
    </PageShell>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    backgroundColor: C.surface,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: C.borderSubtle,
    padding: SP.xs,
    marginBottom: SP.lg,
    ...SHADOW,
  },
  tab: {
    flex: 1,
    height: 40,
    borderRadius: R.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: { backgroundColor: C.primary },
  tabText: { fontSize: 14, fontWeight: '800', marginLeft: 6 },
  end: { textAlign: 'center', fontSize: 12, color: C.textMuted, marginVertical: SP.lg },
});
