import TripVerificationCard from '../components/booking/TripVerificationCard';
// app/(booking)/MyRequestDetailsScreen.jsx
// Passenger view: full details of ONE request + Cancel button.
//
// Only the bookingId arrives as a route param. The data is loaded with the
// same endpoint as the list (getAllPassengerRequests) and filtered by id.

import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import StatusBadge from '../components/booking/StatusBadge';
import CancelBookingModal from '../components/booking/CancelBookingModal';
import RateTripBar from '../components/review/RateTripBar';
import {
  MAX_W,
  PressScale,
  R,
  ShimmerCard,
  SHADOW,
  SkelBox,
  SP,
  withAlpha,
} from '../components/booking/bookingUi';
import useCancelBooking from '../hooks/useCancelBooking';
import { getPassengerBookingById } from '../api/bookingApi';
import { canCancel, normalizeBooking } from '../utils/passengerBooking';
import { colors as C } from '../theme/colors';
import {
  describeMode,
  formatDateTime,
  formatDistance,
  formatDuration,
} from '../utils/bookingFormat';

export default function MyRequestDetailsScreen() {
  const { bookingId } = useLocalSearchParams();
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    navigation.setOptions({
      headerShown: true,
      title: 'Request Details',
      headerStyle: { backgroundColor: C.background },
      headerTintColor: C.secondary,
      headerTitleStyle: { color: C.secondary, fontWeight: '800' },
      headerShadowVisible: false,
    });
  }, [navigation]);

  const load = useCallback(async () => {
    try {
      setError(null);
      const found = normalizeBooking(await getPassengerBookingById(bookingId));

      if (!found.bookingId) {
        setBooking(null);
        setError('This request could not be found.');
      } else {
        setBooking(found);
      }
    } catch (err) {
      console.error('Failed to load request details:', err);
      setError(err.message || 'Unable to load this request.');
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const cancel = useCancelBooking({ onDone: load });

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(booking)/MyRequestsScreen'));

  const openPickupInMaps = async () => {
    if (booking?.pickupLat == null || booking?.pickupLng == null) return;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${booking.pickupLat},${booking.pickupLng}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Could not open Maps');
    }
  };

  const background = (
    <>
      <View pointerEvents="none" style={styles.glowA} />
      <View pointerEvents="none" style={styles.glowB} />
    </>
  );

  /* ---------- Loading ---------- */
  if (loading) {
    return (
      <LinearGradient colors={[C.background, C.gradientEnd]} style={styles.flex}>
        {background}
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.loadingBanner}>
            <Icon name="progress-clock" size={18} color={C.primary} />
            <Text style={styles.loadingBannerText}>Loading request details...</Text>
          </View>
          <DetailsSkeleton />
        </ScrollView>
      </LinearGradient>
    );
  }

  /* ---------- Error / not found ---------- */
  if (error || !booking) {
    return (
      <LinearGradient colors={[C.background, C.gradientEnd]} style={styles.flex}>
        {background}
        <View style={styles.center}>
          <View style={styles.stateIcon}>
            <Icon name="alert-circle-outline" size={34} color={C.danger} />
          </View>
          <Text style={styles.errorTitle}>Couldn't load this request</Text>
          <Text style={styles.stateMessage}>{error || 'Request details are unavailable.'}</Text>

          <PressScale
            style={styles.primaryBtnLarge}
            label="Try again"
            onPress={() => {
              setLoading(true);
              load();
            }}
          >
            <Icon name="refresh" size={18} color={C.white} />
            <Text style={styles.primaryBtnText}>Try again</Text>
          </PressScale>

          <Pressable style={styles.linkBtn} onPress={goBack}>
            <Text style={styles.linkBtnText}>Back to my requests</Text>
          </Pressable>
        </View>
      </LinearGradient>
    );
  }

  const journeyDiffers =
    booking.originName &&
    booking.destinationName &&
    (booking.originName !== booking.pickupName || booking.destinationName !== booking.dropoffName);

  const showCancel = canCancel(booking);

  /* ---------- Main page ---------- */
  return (
    <LinearGradient colors={[C.background, C.gradientEnd]} style={styles.flex}>
      {background}

      <ScrollView
        contentContainerStyle={[styles.content, (showCancel || booking.status === 'COMPLETED') && { paddingBottom: SP.xxxl }]}
        showsVerticalScrollIndicator={false}
      >
        {booking.status === 'CONFIRMED' && <TripVerificationCard key={booking.bookingId} bookingId={booking.bookingId} onRefresh={load} />}
        {/* Summary */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <StatusBadge status={booking.status} />
            <View style={styles.inlineRow}>
              <Icon name="calendar-clock-outline" size={14} color={C.textMuted} />
              <Text style={[styles.muted, { marginLeft: 4 }]}>
                {formatDateTime(booking.createdAt)}
              </Text>
            </View>
          </View>

          <View style={styles.statsRow}>
            <Stat
              icon="seat-passenger"
              tint={C.tint}
              color={C.primary}
              label="Seats"
              value={String(booking.requestedSeats)}
            />
            <Stat
              icon="map-marker-distance"
              tint={C.warningSoft}
              color={C.amber}
              label="Extra distance"
              value={formatDistance(booking.extraDistanceM)}
            />
            <Stat
              icon="timer-sand"
              tint={C.lightPink}
              color={C.secondary}
              label="Extra time"
              value={formatDuration(booking.extraDurationSeconds)}
            />
          </View>

          {booking.note ? (
            <View style={styles.noteBox}>
              <Icon name="message-text-outline" size={18} color={C.primary} />
              <View style={{ flex: 1, marginLeft: SP.sm }}>
                <Text style={styles.label}>Your note</Text>
                <Text style={styles.note}>"{booking.note}"</Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* Route */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Route</Text>

          <View style={styles.timeline}>
            <View style={styles.rail} />
            <PointRow
              kind="pickup"
              title="Pickup"
              name={booking.pickupName}
              mode={booking.pickupMode}
              walkM={booking.pickupWalkM}
            />
            <View style={{ height: SP.xl }} />
            <PointRow
              kind="dropoff"
              title="Drop-off"
              name={booking.dropoffName}
              mode={booking.dropoffMode}
              walkM={booking.dropoffWalkM}
            />
          </View>

          {journeyDiffers ? (
            <View style={styles.journeyBox}>
              <Icon name="account-arrow-right-outline" size={16} color={C.textMuted} />
              <Text style={styles.journeyText} numberOfLines={2}>
                You searched: {booking.originName} to {booking.destinationName}
              </Text>
            </View>
          ) : null}

          {booking.pickupLat != null && booking.pickupLng != null ? (
            <Pressable style={styles.outlineBtn} onPress={openPickupInMaps}>
              <Icon name="google-maps" size={18} color={C.primary} />
              <Text style={styles.outlineBtnText}>Directions to pickup point</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Reasons */}
        {booking.rejectReason ? (
          <View style={[styles.card, styles.reasonCard, { backgroundColor: C.dangerSoft }]}>
            <Icon name="close-circle-outline" size={22} color={C.danger} />
            <View style={{ flex: 1, marginLeft: SP.md }}>
              <Text style={[styles.label, { color: C.danger }]}>Rejected by driver</Text>
              <Text style={styles.value}>{booking.rejectReason}</Text>
            </View>
          </View>
        ) : null}

        {booking.cancelReason ? (
          <View style={[styles.card, styles.reasonCard, { backgroundColor: C.greySoft }]}>
            <Icon name="cancel" size={22} color={C.grey} />
            <View style={{ flex: 1, marginLeft: SP.md }}>
              <Text style={styles.label}>
                Cancelled by {booking.cancelledBy?.toLowerCase() || 'user'}
              </Text>
              <Text style={styles.value}>{booking.cancelReason}</Text>
            </View>
          </View>
        ) : null}

        {/* Timeline built from the timestamps we have */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Timeline</Text>
          <TimelineItem
            color={C.primary}
            label="Request sent"
            date={booking.createdAt}
            last={!booking.respondedAt && !booking.completedAt}
          />
          {booking.respondedAt ? (
            <TimelineItem
              color={booking.status === 'REJECTED' ? C.danger : C.success}
              label={booking.status === 'REJECTED' ? 'Driver rejected' : 'Driver responded'}
              date={booking.respondedAt}
              last={!booking.completedAt}
            />
          ) : null}
          {booking.completedAt ? (
            <TimelineItem color={C.info} label="Trip completed" date={booking.completedAt} last />
          ) : null}
        </View>
      </ScrollView>

      {/* Cancel button (only while PENDING or CONFIRMED) */}
      {showCancel ? (
        <View style={[styles.actionBar, { paddingBottom: insets.bottom + SP.lg }]}>
          <Pressable
            onPress={() => cancel.open(booking.bookingId)}
            disabled={cancel.cancelling}
            style={[styles.cancelBtn, cancel.cancelling && styles.disabled]}
            accessibilityRole="button"
          >
            <Icon name="cancel" size={18} color={C.danger} />
            <Text style={styles.cancelBtnText}>Cancel booking</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Rate the trip (only after it is COMPLETED) */}
      {booking.status === 'COMPLETED' ? (
  <RateTripBar
    bookingId={booking.bookingId ?? bookingId}
    passengerId={booking.passengerId}
    driverId={booking.driverId}
  />
) : null}

      <CancelBookingModal cancel={cancel} />
    </LinearGradient>
  );
}

/* ---------- Small components ---------- */

function Stat({ icon, tint, color, label, value }) {
  return (
    <View style={styles.stat}>
      <View style={[styles.statIcon, { backgroundColor: tint }]}>
        <Icon name={icon} size={20} color={color} />
      </View>
      <Text style={styles.statValue} numberOfLines={1}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

function PointRow({ kind, title, name, mode, walkM }) {
  return (
    <View style={styles.pointRow}>
      <View style={styles.pointDotCol}>
        {kind === 'pickup' ? (
          <View style={styles.dotFrom} />
        ) : (
          <Icon name="map-marker" size={24} color={C.primary} />
        )}
      </View>

      <View style={{ flex: 1, marginLeft: SP.sm }}>
        <Text style={styles.label}>{title}</Text>
        <Text style={styles.value}>{name || 'Unnamed location'}</Text>
        <View style={styles.inlineRow}>
          <Icon name="walk" size={14} color={C.textMuted} />
          <Text style={[styles.muted, { marginLeft: 4, flexShrink: 1 }]}>
            {describeMode(mode)}
            {walkM >= 20 ? ` · walk ${formatDistance(walkM)}` : ''}
          </Text>
        </View>
      </View>
    </View>
  );
}

function TimelineItem({ color, label, date, last }) {
  return (
    <View style={styles.timelineRow}>
      <View style={styles.timelineDotCol}>
        <View style={[styles.timelineDot, { backgroundColor: color }]} />
        {!last ? <View style={styles.timelineLine} /> : null}
      </View>
      <View style={{ flex: 1, paddingBottom: last ? 0 : SP.lg }}>
        <Text style={styles.value}>{label}</Text>
        <Text style={styles.muted}>{formatDateTime(date)}</Text>
      </View>
    </View>
  );
}

function DetailsSkeleton() {
  return (
    <>
      <ShimmerCard>
        <View style={styles.rowBetween}>
          <SkelBox width={92} height={28} radius={14} strong />
          <SkelBox width={110} height={12} radius={5} />
        </View>
        <View style={[styles.rowBetween, { marginTop: SP.xl }]}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center' }}>
              <SkelBox width={42} height={42} radius={14} strong />
              <SkelBox width={48} height={14} radius={5} style={{ marginTop: 8 }} />
              <SkelBox width={64} height={10} radius={4} style={{ marginTop: 6 }} />
            </View>
          ))}
        </View>
      </ShimmerCard>

      <ShimmerCard>
        <SkelBox width={60} height={16} radius={6} />
        {[0, 1].map((i) => (
          <View key={i} style={[styles.inlineRow, { marginTop: SP.xl }]}>
            <SkelBox width={16} height={16} radius={8} strong />
            <View style={{ marginLeft: SP.md, flex: 1 }}>
              <SkelBox width={50} height={9} radius={4} />
              <SkelBox width={i === 0 ? '55%' : '68%'} height={16} radius={6} style={{ marginTop: 6 }} />
            </View>
          </View>
        ))}
        <SkelBox width="100%" height={46} radius={R.md} strong style={{ marginTop: SP.xl }} />
      </ShimmerCard>
    </>
  );
}

/* ---------- Styles ---------- */

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    padding: SP.lg,
    paddingBottom: SP.xxxl,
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
    top: 380,
    left: -90,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: withAlpha(C.primary, 0.08),
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SP.xxxl },
  stateIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorTitle: { fontSize: 18, fontWeight: '800', color: C.danger, marginTop: SP.lg },
  stateMessage: { fontSize: 14, color: C.textSecondary, textAlign: 'center', marginTop: SP.sm },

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

  card: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    padding: SP.lg,
    marginBottom: SP.lg,
    borderWidth: 1,
    borderColor: C.borderSubtle,
    ...SHADOW,
  },
  reasonCard: { flexDirection: 'row', alignItems: 'flex-start' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  inlineRow: { flexDirection: 'row', alignItems: 'center' },

  statsRow: { flexDirection: 'row', marginTop: SP.xl },
  stat: { flex: 1, alignItems: 'center' },
  statIcon: {
    width: 42,
    height: 42,
    borderRadius: R.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: { fontSize: 17, fontWeight: '800', color: C.text, marginTop: SP.sm },
  statLabel: { fontSize: 12, color: C.textMuted, marginTop: 2 },

  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: C.background,
    borderRadius: R.sm,
    padding: SP.md,
    marginTop: SP.xl,
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: SP.lg, color: C.secondary },
  label: {
    fontSize: 10,
    fontWeight: '800',
    color: C.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  value: { fontSize: 16, color: C.text, fontWeight: '800', marginTop: 2 },
  note: { fontSize: 15, color: C.text, fontStyle: 'italic', marginTop: 2 },
  muted: { fontSize: 13, color: C.textMuted },

  timeline: { position: 'relative' },
  rail: { position: 'absolute', left: 11, top: 18, bottom: 40, width: 2, backgroundColor: C.line },
  pointRow: { flexDirection: 'row', alignItems: 'flex-start' },
  pointDotCol: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  dotFrom: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: C.primary,
    backgroundColor: C.surface,
  },
  journeyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.greySoft,
    borderRadius: R.sm,
    padding: SP.md,
    marginTop: SP.lg,
  },
  journeyText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: C.textSecondary,
    marginLeft: SP.sm,
  },

  timelineRow: { flexDirection: 'row' },
  timelineDotCol: { width: 20, alignItems: 'center', marginRight: SP.sm },
  timelineDot: { width: 12, height: 12, borderRadius: 6, marginTop: 4 },
  timelineLine: { flex: 1, width: 2, backgroundColor: C.line, marginTop: 2 },

  outlineBtn: {
    marginTop: SP.lg,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: C.primary,
    borderRadius: R.md,
  },
  outlineBtnText: { fontWeight: '800', color: C.primary, marginLeft: SP.sm },

  primaryBtnLarge: {
    marginTop: SP.xl,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.primary,
    borderRadius: R.md,
    paddingHorizontal: SP.xxl,
    height: 48,
  },
  primaryBtnText: { color: C.white, fontWeight: '800', fontSize: 15, marginLeft: SP.sm },
  linkBtn: { marginTop: SP.md, padding: SP.md },
  linkBtnText: { color: C.primary, fontWeight: '800' },

  actionBar: {
    padding: SP.lg,
    backgroundColor: C.surface,
    borderTopLeftRadius: R.lg,
    borderTopRightRadius: R.lg,
    borderTopWidth: 1,
    borderTopColor: C.borderSubtle,
    ...SHADOW,
  },
  cancelBtn: {
    height: 50,
    borderRadius: R.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: C.danger,
    backgroundColor: C.surface,
  },
  cancelBtnText: { color: C.danger, fontSize: 15, fontWeight: '800', marginLeft: SP.sm },
  disabled: { opacity: 0.6 },
});
