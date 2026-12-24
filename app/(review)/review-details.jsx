// app/(review)/review-details.jsx
// =============================================================================
// Full page for ONE review ("View details" from a review card).
// Shows the full comment, trip, status notice and a small history.
// The writer gets an "Edit review" button while the review is ACTIVE.
//
// Open it with: router.push({ pathname: '/review-details', params: { reviewId } })
// =============================================================================

import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import useReviewDetails from '../../hooks/useReviewDetails';
import ReviewStatusBadge from '../../components/review/ReviewStatusBadge';
import {
  Avatar,
  Card,
  LoadingPill,
  MAX_W,
  PageShell,
  PressScale,
  R,
  RoleChip,
  RouteTimeline,
  SectionTitle,
  SHADOW,
  ShimmerCard,
  SkelBox,
  SP,
  StarRow,
  StateView,
  TONES,
  ui,
  WarningBanner,
} from '../../components/review/reviewUi';
import { RATING_LABELS } from '../../config/reviewConfig';
import { firstName, formatShortDate, roleIcon, roleLabel, wasEdited } from '../../utils/reviewFormat';
import { dashboardColors as C } from '../../theme/colors';

// Notice shown when a review is no longer public.
const STATUS_NOTICE = {
  HIDDEN: {
    bg: C.greySoft,
    fg: C.grey,
    icon: 'eye-off-outline',
    text: 'Hidden by the Share-Ride team. Others cannot see this review, and it can no longer be edited.',
  },
  FLAGGED: {
    bg: C.warningSoft,
    fg: C.amber,
    icon: 'flag-outline',
    text: 'This review was reported and is being checked by the Share-Ride team.',
  },
  REMOVED: {
    bg: C.dangerSoft,
    fg: C.danger,
    icon: 'close-circle-outline',
    text: 'This review was removed because it did not follow the community guidelines.',
  },
};

/* ---------- Stat tile: tinted icon box + value + label ---------- */
function StatTile({ icon, tone, value, label }) {
  const t = TONES[tone] ?? TONES.violet;
  return (
    <View style={styles.tile}>
      <View style={[styles.tileIcon, { backgroundColor: t.bg }]}>
        <Icon name={icon} size={22} color={t.fg} />
      </View>
      <Text style={styles.tileValue} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

/* ---------- Loading skeleton with the same card sizes ---------- */
function DetailsSkeleton() {
  return (
    <View>
      <LoadingPill text="Loading review..." />
      <ShimmerCard>
        <View style={ui.row}>
          <SkelBox width={92} height={28} radius={14} strong />
          <View style={ui.flex} />
          <SkelBox width={80} height={12} radius={5} />
        </View>
        <View style={[ui.row, { marginTop: SP.lg }]}>
          <SkelBox width={44} height={44} radius={22} strong />
          <View style={[ui.flex, { marginLeft: SP.md }]}>
            <SkelBox width={80} height={9} radius={4} />
            <SkelBox width="45%" height={16} radius={6} style={{ marginTop: 6 }} />
          </View>
        </View>
        <SkelBox width={150} height={22} radius={6} style={{ marginTop: SP.lg }} />
        <View style={[ui.row, { marginTop: SP.lg }]}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.tile, { alignItems: 'center' }]}>
              <SkelBox width={42} height={42} radius={R.sm} strong />
              <SkelBox width={40} height={14} radius={6} style={{ marginTop: SP.sm }} />
            </View>
          ))}
        </View>
      </ShimmerCard>
      <ShimmerCard>
        <SkelBox width={100} height={16} radius={6} />
        <SkelBox width="100%" height={14} radius={6} style={{ marginTop: SP.lg }} />
        <SkelBox width="85%" height={14} radius={6} style={{ marginTop: 6 }} />
      </ShimmerCard>
    </View>
  );
}

export default function ReviewDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { reviewId } = useLocalSearchParams();
  const { review, loading, refreshing, error, refreshError, retry, refresh, isMine, canEdit } =
    useReviewDetails(reviewId);

  // ---------- body for each state ----------
  let body;
  if (loading) {
    body = <DetailsSkeleton />;
  } else if (error || !review) {
    body = (
      <StateView type="error" title="Couldn't load review" message={error || 'Review not found.'} onAction={retry} />
    );
  } else {
    // The person shown: who I reviewed (mine), otherwise who wrote it.
    const person = isMine ? review.reviewee : review.reviewer;
    const notice = STATUS_NOTICE[review.status];
    const edited = wasEdited(review);

    body = (
      <View>
        <WarningBanner message={refreshError} />

        {/* Summary */}
        <Card>
          <View style={ui.row}>
            <ReviewStatusBadge status={review.status} />
            <View style={ui.flex} />
            <Icon name="calendar-blank-outline" size={14} color={C.textMuted} />
            <Text style={styles.date}>{formatShortDate(review.createdAt)}</Text>
          </View>

          <View style={[ui.row, { marginTop: SP.lg }]}>
            <Avatar role={person.role} size={44} />
            <View style={[ui.flex, { marginLeft: SP.md }]}>
              <Text style={styles.eyebrow}>{isMine ? 'You reviewed' : 'Review from'}</Text>
              <Text style={styles.name} numberOfLines={1}>
                {firstName(person.name)}
              </Text>
            </View>
            <RoleChip role={person.role} />
          </View>

          <View style={[ui.row, { marginTop: SP.lg }]}>
            <StarRow rating={review.rating} size={22} />
            <Text style={styles.ratingLabel}>{RATING_LABELS[review.rating]}</Text>
          </View>

          <View style={[ui.row, { marginTop: SP.lg }]}>
            <StatTile icon="star" tone="violet" value={`${review.rating}/5`} label="Rating" />
            <StatTile
              icon="calendar-check-outline"
              tone="info"
              value={formatShortDate(review.ride?.date || review.createdAt).replace(/ \d{4}$/, '')}
              label="Trip date"
            />
            <StatTile icon={roleIcon(person.role)} tone="green" value={roleLabel(person.role)} label="Their role" />
          </View>
        </Card>

        {/* Not public any more */}
        {!!notice && (
          <View style={[styles.notice, { backgroundColor: notice.bg }]}>
            <Icon name={notice.icon} size={20} color={notice.fg} />
            <Text style={[styles.noticeText, { color: notice.fg }]}>{notice.text}</Text>
          </View>
        )}

        {/* Comment */}
        <Card>
          <SectionTitle>Comment</SectionTitle>
          {review.comment ? (
            <View style={ui.row}>
              <View style={styles.quoteBar} />
              <Text style={styles.comment}>{review.comment}</Text>
            </View>
          ) : (
            <Text style={styles.muted}>No comment was added, rating only.</Text>
          )}
        </Card>

        {/* Trip */}
        {review.ride && (review.ride.from || review.ride.to) && (
          <Card>
            <SectionTitle>Trip</SectionTitle>
            <RouteTimeline from={review.ride.from} to={review.ride.to} />
          </Card>
        )}

        {/* History */}
        <Card>
          <SectionTitle>History</SectionTitle>
          <View style={styles.history}>
            <View pointerEvents="none" style={styles.historyRail} />
            <HistoryItem color={C.primary} title="Review submitted" time={review.createdAt} />
            {edited && <HistoryItem color={C.info} title="Review edited" time={review.updatedAt} />}
            {!!notice && (
              <HistoryItem
                color={notice.fg}
                title={review.status === 'FLAGGED' ? 'Reported for checking' : `Status changed to ${review.status.toLowerCase()}`}
                time={review.updatedAt}
              />
            )}
          </View>
        </Card>
      </View>
    );
  }

  return (
    <PageShell>
      <ScrollView
        contentContainerStyle={[
          ui.content,
          { paddingTop: SP.lg, paddingBottom: canEdit ? SP.xxxl : insets.bottom + SP.xxxl },
        ]}
        refreshControl={
          review ? (
            <RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[C.primary]} tintColor={C.primary} />
          ) : undefined
        }
        showsVerticalScrollIndicator={false}
      >
        {body}
      </ScrollView>

      {/* Bottom action bar: only the writer, only while ACTIVE */}
      {canEdit && !loading && (
        <View style={[styles.bar, { paddingBottom: insets.bottom + SP.lg }]}>
          <View style={styles.barInner}>
            <PressScale
              onPress={() => router.push({ pathname: '/write-review', params: { bookingId: review.bookingId } })}
              style={styles.primaryBtn}
              label="Edit review"
            >
              <Icon name="pencil-outline" size={20} color={C.white} />
              <Text style={styles.primaryText}>Edit review</Text>
            </PressScale>
          </View>
        </View>
      )}
    </PageShell>
  );
}

/* ---------- One row in the history timeline ---------- */
function HistoryItem({ color, title, time }) {
  return (
    <View style={styles.historyItem}>
      <View style={[styles.historyDot, { backgroundColor: color }]} />
      <View style={ui.flex}>
        <Text style={styles.historyTitle}>{title}</Text>
        <Text style={styles.historyTime}>{formatShortDate(time)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  date: { fontSize: 12, color: C.textMuted, marginLeft: 4 },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8, color: C.textMuted, textTransform: 'uppercase' },
  name: { fontSize: 16, fontWeight: '800', color: C.text, marginTop: 1 },
  ratingLabel: { fontSize: 15, fontWeight: '800', color: C.textPrimary, marginLeft: SP.sm },

  tile: { flex: 1, alignItems: 'center' },
  tileIcon: { width: 42, height: 42, borderRadius: R.sm, alignItems: 'center', justifyContent: 'center' },
  tileValue: { fontSize: 17, fontWeight: '800', color: C.text, marginTop: SP.sm },
  tileLabel: { fontSize: 12, color: C.textMuted, marginTop: 2 },

  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: R.md,
    padding: SP.md,
    marginBottom: SP.lg,
  },
  noticeText: { flex: 1, marginLeft: SP.sm, fontSize: 13, lineHeight: 19, fontWeight: '700' },

  quoteBar: { width: 3, alignSelf: 'stretch', borderRadius: 2, backgroundColor: C.line, marginRight: SP.md },
  comment: { flex: 1, fontSize: 15, lineHeight: 22, color: C.text },
  muted: { fontSize: 14, color: C.textMuted, fontStyle: 'italic' },

  history: { position: 'relative' },
  historyRail: { position: 'absolute', left: 5, top: 8, bottom: 8, width: 2, backgroundColor: C.line },
  historyItem: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: SP.md },
  historyDot: { width: 12, height: 12, borderRadius: 6, marginTop: 3, marginRight: SP.md },
  historyTitle: { fontSize: 14, fontWeight: '800', color: C.text },
  historyTime: { fontSize: 12, color: C.textMuted, marginTop: 2 },

  bar: {
    backgroundColor: C.surface,
    borderTopLeftRadius: R.lg,
    borderTopRightRadius: R.lg,
    paddingTop: SP.lg,
    ...SHADOW,
  },
  barInner: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: SP.lg },
  primaryBtn: {
    height: 50,
    borderRadius: R.md,
    backgroundColor: C.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: C.white, fontSize: 15, fontWeight: '800', marginLeft: SP.sm },
});
