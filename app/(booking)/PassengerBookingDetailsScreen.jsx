import TripVerificationCard from '../../components/booking/TripVerificationCard';
// app/(booking)/PassengerBookingDetailsScreen.jsx
// Passenger view (READ ONLY): everything about ONE booking, with entrance animation.
//
// Route param: bookingId   ->   getPassengerBookingById(bookingId)   ->   one booking.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import StatusBadge from '../../components/booking/StatusBadge';
import RateTripBar from '../../components/review/RateTripBar';
import {
  MAX_W,
  PressScale,
  R,
  ShimmerCard,
  SHADOW,
  SkelBox,
  SP,
  withAlpha,
} from '../../components/booking/bookingUi';
import { getPassengerBookingById } from '../../api/bookingApi';
import { normalizeBooking } from '../../utils/passengerBooking';
import { colors as C } from '../../theme/colors';
import {
  describeMode,
  formatDateTime,
  formatDistance,
  formatDuration,
  timeAgo,
} from '../../utils/bookingFormat';

const MIN_WALK_M = 20; // ignore tiny walks such as 2 m
const WALK_M_PER_MIN = 80; // average walking speed for the estimate

// What the passenger sees at the top for each status.
const STATUS_HERO = {
  PENDING: {
    icon: 'clock-outline',
    title: 'Waiting for the driver',
    text: 'The driver has not answered yet. Your request is still open.',
    bg: C.warningSoft,
    fg: C.amber,
  },
  CONFIRMED: {
    icon: 'check-circle-outline',
    title: 'Booking confirmed',
    text: 'Your seat is reserved. Be at the pickup point on time.',
    bg: C.successSoft,
    fg: C.success,
  },
  REJECTED: {
    icon: 'close-circle-outline',
    title: 'Request rejected',
    text: 'The driver could not accept this request.',
    bg: C.dangerSoft,
    fg: C.danger,
  },
  CANCELLED: {
    icon: 'cancel',
    title: 'Booking cancelled',
    text: 'This booking is no longer active.',
    bg: C.greySoft,
    fg: C.grey,
  },
  COMPLETED: {
    icon: 'flag-checkered',
    title: 'Trip completed',
    text: 'This trip is finished. Thanks for riding.',
    bg: C.infoSoft,
    fg: C.info,
  },
};

const shortRef = (id) => (id ? String(id).slice(0, 8).toUpperCase() : null);

/* =======================================================
   ANIMATIONS
======================================================= */

// Fades a block in while it slides up. `index` staggers the blocks.
function FadeInUp({ index = 0, children }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 450,
      delay: index * 110,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progress, index]);

  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [24, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

// Round icon that pops in with a spring.
function PopIcon({ name, color, size = 34 }) {
  const scale = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    Animated.spring(scale, {
      toValue: 1,
      delay: 250,
      friction: 5,
      tension: 90,
      useNativeDriver: true,
    }).start();
  }, [scale]);

  return (
    <Animated.View style={[styles.heroIconWrap, { transform: [{ scale }] }]}>
      <Icon name={name} size={size} color={color} />
    </Animated.View>
  );
}

/* =======================================================
   SCREEN
======================================================= */

export default function PassengerBookingDetailsScreen() {
  const { bookingId } = useLocalSearchParams();
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    navigation.setOptions({
      headerShown: true,
      title: 'Booking Details',
      headerStyle: { backgroundColor: C.background },
      headerTintColor: C.secondary,
      headerTitleStyle: { color: C.secondary, fontWeight: '800' },
      headerShadowVisible: false,
    });
  }, [navigation]);

  // Calls the API client with the booking id and stores that one booking.
  const load = useCallback(async () => {
    try {
      setError(null);
      const row = await getPassengerBookingById(bookingId);
      setBooking(normalizeBooking(row));
    } catch (err) {
      console.error('Failed to load booking details:', err);
      setError(err.message || 'Unable to load this booking.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [bookingId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    load();
  }, [load]);

  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace('/(dashbord)/MyRequestsScreen');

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
            <Text style={styles.loadingBannerText}>Loading booking details...</Text>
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
          <Text style={styles.errorTitle}>Couldn't load this booking</Text>
          <Text style={styles.stateMessage}>{error || 'Booking details are unavailable.'}</Text>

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

  /* ---------- Values for the page ---------- */
  const hero = STATUS_HERO[booking.status] || STATUS_HERO.CANCELLED;
  const totalWalk = booking.pickupWalkM + booking.dropoffWalkM;
  const searchedRoute =
    booking.originName && booking.destinationName
      ? `${booking.originName} to ${booking.destinationName}`
      : null;

  return (
    <LinearGradient colors={[C.background, C.gradientEnd]} style={styles.flex}>
      {background}

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SP.xxxl }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[C.primary]}
            tintColor={C.primary}
          />
        }
      >
        {booking.status === 'CONFIRMED' && <TripVerificationCard key={booking.bookingId} bookingId={booking.bookingId} onRefresh={load} />}
        {/* 1. Status hero */}
        <FadeInUp index={0}>
          <View style={[styles.hero, { backgroundColor: hero.bg }]}>
            <PopIcon name={hero.icon} color={hero.fg} />
            <Text style={[styles.heroTitle, { color: hero.fg }]}>{hero.title}</Text>
            <Text style={styles.heroText}>{hero.text}</Text>
            <View style={styles.heroMeta}>
              <Icon name="clock-outline" size={14} color={C.textMuted} />
              <Text style={styles.heroMetaText}>Sent {timeAgo(booking.createdAt)}</Text>
            </View>
          </View>
        </FadeInUp>

        {/* 2. Quick numbers */}
        <FadeInUp index={1}>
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
                icon="walk"
                tint={C.successSoft}
                color={C.success}
                label="Total walk"
                value={totalWalk >= MIN_WALK_M ? formatDistance(totalWalk) : 'None'}
              />
              <Stat
                icon="map-marker-path"
                tint={C.warningSoft}
                color={C.amber}
                label="Driver detour"
                value={
                  booking.extraDistanceM > 0
                    ? `+${formatDuration(booking.extraDurationSeconds)}`
                    : 'None'
                }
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
        </FadeInUp>

        {/* 3. Route */}
        <FadeInUp index={2}>
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Your route</Text>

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

            {booking.pickupLat != null && booking.pickupLng != null ? (
              <Pressable style={styles.outlineBtn} onPress={openPickupInMaps}>
                <Icon name="google-maps" size={18} color={C.primary} />
                <Text style={styles.outlineBtnText}>Directions to pickup point</Text>
              </Pressable>
            ) : null}
          </View>
        </FadeInUp>

        {/* 4. Reasons */}
        {booking.rejectReason ? (
          <FadeInUp index={3}>
            <View style={[styles.card, styles.reasonCard, { backgroundColor: C.dangerSoft }]}>
              <Icon name="close-circle-outline" size={22} color={C.danger} />
              <View style={{ flex: 1, marginLeft: SP.md }}>
                <Text style={[styles.label, { color: C.danger }]}>Rejected by driver</Text>
                <Text style={styles.value}>{booking.rejectReason}</Text>
              </View>
            </View>
          </FadeInUp>
        ) : null}

        {booking.cancelReason ? (
          <FadeInUp index={3}>
            <View style={[styles.card, styles.reasonCard, { backgroundColor: C.greySoft }]}>
              <Icon name="cancel" size={22} color={C.grey} />
              <View style={{ flex: 1, marginLeft: SP.md }}>
                <Text style={styles.label}>
                  Cancelled by {booking.cancelledBy?.toLowerCase() || 'user'}
                </Text>
                <Text style={styles.value}>{booking.cancelReason}</Text>
              </View>
            </View>
          </FadeInUp>
        ) : null}

        {/* 5. More details */}
        <FadeInUp index={4}>
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Booking info</Text>

            <InfoRow icon="pound" label="Booking reference" value={`#${shortRef(booking.bookingId)}`} />
            <InfoRow icon="car-side" label="Ride reference" value={shortRef(booking.rideId) ? `#${shortRef(booking.rideId)}` : null} />
            <InfoRow icon="magnify" label="You searched" value={searchedRoute} />
            <InfoRow icon="human-greeting-variant" label="Pickup type" value={describeMode(booking.pickupMode)} />
            <InfoRow icon="map-marker-check-outline" label="Drop-off type" value={describeMode(booking.dropoffMode)} last />
          </View>
        </FadeInUp>

        {/* 6. Timeline from the timestamps */}
        <FadeInUp index={5}>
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
        </FadeInUp>
      </ScrollView>
      {booking.status === 'COMPLETED' && <RateTripBar bookingId={booking.bookingId} passengerId={booking.passengerId} driverId={booking.driverId} />}
    </LinearGradient>
  );
}

/* =======================================================
   SMALL COMPONENTS
======================================================= */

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
  const walkMin = Math.max(1, Math.round(walkM / WALK_M_PER_MIN));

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
            {walkM >= MIN_WALK_M ? ` · ${formatDistance(walkM)} (about ${walkMin} min)` : ''}
          </Text>
        </View>
      </View>
    </View>
  );
}

function InfoRow({ icon, label, value, last }) {
  if (!value) return null;

  return (
    <View style={[styles.infoRow, !last && styles.infoRowBorder]}>
      <View style={styles.infoIcon}>
        <Icon name={icon} size={18} color={C.primary} />
      </View>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={2}>{value}</Text>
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
        <View style={{ alignItems: 'center' }}>
          <SkelBox width={64} height={64} radius={32} strong />
          <SkelBox width="55%" height={18} radius={6} style={{ marginTop: SP.md }} />
          <SkelBox width="75%" height={12} radius={5} style={{ marginTop: SP.sm }} />
        </View>
      </ShimmerCard>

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
        <SkelBox width={80} height={16} radius={6} />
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

/* =======================================================
   STYLES
======================================================= */

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    padding: SP.lg,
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

  /* Hero */
  hero: {
    borderRadius: R.lg,
    padding: SP.xl,
    marginBottom: SP.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.borderSubtle,
  },
  heroIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW,
  },
  heroTitle: { fontSize: 20, fontWeight: '800', marginTop: SP.md },
  heroText: {
    fontSize: 14,
    color: C.textSecondary,
    textAlign: 'center',
    marginTop: SP.xs,
  },
  heroMeta: { flexDirection: 'row', alignItems: 'center', marginTop: SP.md },
  heroMetaText: { fontSize: 12, fontWeight: '600', color: C.textMuted, marginLeft: 4 },

  /* Cards */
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

  /* Route */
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

  /* Info rows */
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: SP.md },
  infoRowBorder: { borderBottomWidth: 1, borderBottomColor: C.borderSubtle },
  infoIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: C.tint,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SP.md,
  },
  infoLabel: { flex: 1, fontSize: 13, fontWeight: '600', color: C.textMuted },
  infoValue: {
    flex: 1.2,
    textAlign: 'right',
    fontSize: 14,
    fontWeight: '800',
    color: C.text,
  },

  /* Timeline */
  timelineRow: { flexDirection: 'row' },
  timelineDotCol: { width: 20, alignItems: 'center', marginRight: SP.sm },
  timelineDot: { width: 12, height: 12, borderRadius: 6, marginTop: 4 },
  timelineLine: { flex: 1, width: 2, backgroundColor: C.line, marginTop: 2 },

  /* Buttons (error state) */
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
});
