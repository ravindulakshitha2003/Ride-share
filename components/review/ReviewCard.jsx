// components/review/ReviewCard.jsx
// =============================================================================
// Compact "decision" card for one review, plus a skeleton with the same shape.
//
// perspective = 'received' -> shows WHO wrote it (the reviewer)
// perspective = 'written'  -> shows WHO I reviewed (the reviewee) + status
//
// Usage:
//   <ReviewCard review={r} perspective="received" onPress={() => open(r)} />
//   <ReviewCardSkeleton />
// =============================================================================

import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';

import { dashboardColors as C } from '../../theme/colors';
import { RATING_LABELS } from '../../config/reviewConfig';
import { firstName, formatShortDate, roleLabel, safeTimeAgo, wasEdited } from '../../utils/reviewFormat';
import ReviewStatusBadge from './ReviewStatusBadge';
import {
  Avatar,
  Chip,
  PressScale,
  R,
  RoleChip,
  RouteTimeline,
  SHADOW,
  ShimmerCard,
  SkelBox,
  SP,
  StarRow,
} from './reviewUi';

function ReviewCard({ review, perspective = 'received', onPress }) {
  // The person this card is "about" for the viewer.
  const person = perspective === 'written' ? review.reviewee : review.reviewer;
  // Show the status badge only when it matters (my own reviews, or not ACTIVE).
  const showStatus = perspective === 'written' || review.status !== 'ACTIVE';

  return (
    <PressScale
      onPress={onPress}
      style={styles.card}
      label={`${review.rating} star review ${perspective === 'written' ? 'for' : 'from'} ${firstName(person.name)}. View details`}
    >
      {/* Top row: status / role on the left, time on the right */}
      <View style={styles.row}>
        {showStatus ? <ReviewStatusBadge status={review.status} /> : <RoleChip role={person.role} />}
        <View style={styles.flex} />
        <Icon name="clock-outline" size={13} color={C.textMuted} />
        <Text style={styles.time}>{safeTimeAgo(review.createdAt)}</Text>
      </View>

      {/* Person + rating */}
      <View style={[styles.row, { marginTop: SP.lg }]}>
        <Avatar role={person.role} size={44} />
        <View style={[styles.flex, { marginLeft: SP.md }]}>
          <Text style={styles.eyebrow}>{perspective === 'written' ? 'You reviewed' : 'Review from'}</Text>
          <Text style={styles.name} numberOfLines={1}>
            {firstName(person.name)}
          </Text>
        </View>
        <View style={styles.ratingBox}>
          <Text style={styles.ratingValue}>{review.rating.toFixed(1)}</Text>
          <Text style={styles.ratingCaption}>{RATING_LABELS[review.rating]}</Text>
        </View>
      </View>

      <StarRow rating={review.rating} size={18} style={{ marginTop: SP.md }} />

      {/* Comment (max 3 lines; full text on the details page) */}
      {review.comment ? (
        <View style={styles.quote}>
          <Icon name="format-quote-open" size={18} color={C.primary} />
          <Text style={styles.comment} numberOfLines={3}>
            {review.comment}
          </Text>
        </View>
      ) : (
        <Text style={styles.noComment}>Rating only, no comment</Text>
      )}

      {/* Mini route so the user remembers which trip it was */}
      {review.ride && (review.ride.from || review.ride.to) && (
        <View style={{ marginTop: SP.lg }}>
          <RouteTimeline from={review.ride.from} to={review.ride.to} />
        </View>
      )}

      {/* Small chips */}
      <View style={styles.chips}>
        {!!review.ride?.date && (
          <Chip icon="calendar-blank-outline" label={formatShortDate(review.ride.date)} tone="grey" style={styles.chip} />
        )}
        {perspective === 'written' && (
          <Chip icon="account-arrow-right-outline" label={roleLabel(person.role)} tone="violet" style={styles.chip} />
        )}
        {wasEdited(review) && <Chip icon="pencil-outline" label="Edited" tone="info" style={styles.chip} />}
      </View>

      {/* Footer button (the whole card does the same) */}
      <View style={styles.footerBtn}>
        <Text style={styles.footerText}>View details</Text>
        <Icon name="chevron-right" size={20} color={C.white} />
      </View>
    </PressScale>
  );
}

export default memo(ReviewCard);

/* ---------- Skeleton with the SAME shape as the card ---------- */
export function ReviewCardSkeleton() {
  return (
    <ShimmerCard>
      <View style={styles.row}>
        <SkelBox width={92} height={28} radius={14} strong />
        <View style={styles.flex} />
        <SkelBox width={64} height={12} radius={5} />
      </View>
      <View style={[styles.row, { marginTop: SP.lg }]}>
        <SkelBox width={44} height={44} radius={22} strong />
        <View style={[styles.flex, { marginLeft: SP.md }]}>
          <SkelBox width={70} height={9} radius={4} />
          <SkelBox width="45%" height={16} radius={6} style={{ marginTop: 6 }} />
        </View>
        <SkelBox width={44} height={24} radius={6} strong />
      </View>
      <SkelBox width={110} height={18} radius={6} style={{ marginTop: SP.md }} />
      <SkelBox width="100%" height={14} radius={6} style={{ marginTop: SP.md }} />
      <SkelBox width="80%" height={14} radius={6} style={{ marginTop: 6 }} />
      <View style={[styles.row, { marginTop: SP.lg }]}>
        <SkelBox width={110} height={32} radius={16} style={{ marginRight: SP.sm }} />
        <SkelBox width={80} height={32} radius={16} />
      </View>
      <SkelBox width="100%" height={46} radius={R.md} strong style={{ marginTop: SP.lg }} />
    </ShimmerCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  card: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    padding: SP.lg,
    marginBottom: SP.lg,
    borderWidth: 1,
    borderColor: C.borderSubtle,
    ...SHADOW,
  },
  time: { fontSize: 12, color: C.textMuted, marginLeft: 4 },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8, color: C.textMuted, textTransform: 'uppercase' },
  name: { fontSize: 16, fontWeight: '800', color: C.text, marginTop: 1 },
  ratingBox: { alignItems: 'flex-end', marginLeft: SP.sm },
  ratingValue: { fontSize: 20, fontWeight: '800', color: C.primary },
  ratingCaption: { fontSize: 12, color: C.textMuted },
  quote: { flexDirection: 'row', marginTop: SP.md },
  comment: { flex: 1, marginLeft: SP.xs, fontSize: 14, lineHeight: 20, color: C.text },
  noComment: { marginTop: SP.md, fontSize: 13, color: C.textMuted, fontStyle: 'italic' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginTop: SP.lg },
  chip: { marginRight: SP.sm, marginBottom: SP.sm },
  footerBtn: {
    height: 46,
    borderRadius: R.md,
    backgroundColor: C.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SP.sm,
  },
  footerText: { color: C.white, fontWeight: '800', fontSize: 15, marginRight: SP.xs },
});
