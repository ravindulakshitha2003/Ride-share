// app/(booking)/RequestDetailsScreen.jsx

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import StatusBadge, { STATUS_STYLE } from '../../components/booking/StatusBadge';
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
import { colors as C } from '../../theme/colors';
import ReasonModal from '../../components/booking/ReasonModal';
import RateTripBar from '../../components/review/RateTripBar';

import {
  acceptRequest,
  cancelBookingAsDriver,
  completeBooking,
  getRequestDetails,
  rejectRequest,
} from '../../api/bookingApi';

import {
  describeMode,
  formatDateTime,
  formatDistance,
  formatDuration,
} from '../../utils/bookingFormat';

export default function RequestDetailsScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const params = useLocalSearchParams();

  const bookingId = Array.isArray(params.bookingId)
    ? params.bookingId[0]
    : params.bookingId;

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: true,
      title: 'Request Details',
      headerStyle: { backgroundColor: C.background },
      headerTintColor: C.secondary,
      headerTitleStyle: { color: C.secondary, fontWeight: '800' },
      headerShadowVisible: false,
    });
  }, [navigation]);

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyAction, setBusyAction] = useState(null);
  const actionInFlight = useRef(false);
  const [reasonFor, setReasonFor] = useState(null);

  // Return to the incoming requests screen.
  const goBackToList = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(booking)/IncomingRequestsScreen');
    }
  }, [router]);

  // ---------------------------------------------------------------------------
  // Load booking details
  // ---------------------------------------------------------------------------

  const load = useCallback(async () => {
    if (!bookingId) {
      setError('No booking was selected.');
      setLoading(false);
      return;
    }

    try {
      setError(null);

      const data = await getRequestDetails(bookingId);

      if (!data) {
        throw new Error('Booking details were not returned by the server.');
      }

      setBooking(data);
    } catch (err) {
      console.error('Failed to load booking details:', err);
      setError(err.message || 'Unable to load booking details.');
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    load();
  }, [load]);

  // ---------------------------------------------------------------------------
  // Shared action handler
  // ---------------------------------------------------------------------------

  async function runAction(
    action,
    apiCall,
    successMessage,
    returnToList = false
  ) {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setBusyAction(action);

    try {
      const updated = await apiCall();

      if (updated) {
        setBooking(updated);
      } else {
        await load();
      }

      setReasonFor(null);

      if (returnToList) {
        Alert.alert(
          'Done',
          successMessage,
          [
            {
              text: 'OK',
              onPress: goBackToList,
            },
          ]
        );
      } else {
        Alert.alert('Done', successMessage);
      }
    } catch (err) {
      console.error(`${action} failed:`, err);

      setReasonFor(null);

      if (err.status === 409) {
        await load();
        Alert.alert(
          'Could not update request',
          err.message || 'This booking has already been updated.',
        );
      } else {
        Alert.alert(
          'Something went wrong',
          err.message || 'Please try again.'
        );
      }
    } finally {
      actionInFlight.current = false;
      setBusyAction(null);
    }
  }

  // ---------------------------------------------------------------------------
  // Accept request
  // ---------------------------------------------------------------------------

  function handleAccept() {
    if (actionInFlight.current || !booking?.allowedActions?.includes('ACCEPT')) return;
    Alert.alert(
      'Accept this request?',
      `${booking.requestedSeats} seat(s) will be reserved for this passenger.`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Accept',
          onPress: () =>
            runAction(
              'ACCEPT',
              () => acceptRequest(bookingId),
              'Request accepted. The passenger will be notified.',
              true
            ),
        },
      ]
    );
  }

  // ---------------------------------------------------------------------------
  // Reject / cancel reason
  // ---------------------------------------------------------------------------

  function handleReasonConfirm(reason) {
    if (reasonFor === 'REJECT') {
      runAction(
        'REJECT',
        () => rejectRequest(bookingId, reason),
        'Request rejected.',
        true
      );
    }

    if (reasonFor === 'CANCEL') {
      runAction(
        'CANCEL',
        () => cancelBookingAsDriver(bookingId, reason),
        'Booking cancelled.',
        true
      );
    }
  }

  // ---------------------------------------------------------------------------
  // Complete trip
  // ---------------------------------------------------------------------------

  function handleComplete() {
    Alert.alert(
      'Mark trip as completed?',
      'Do this after dropping off the passenger.',
      [
        {
          text: 'Not yet',
          style: 'cancel',
        },
        {
          text: 'Complete',
          onPress: () =>
            runAction(
              'COMPLETE',
              () => completeBooking(bookingId),
              'Trip marked as completed.',
              false
            ),
        },
      ]
    );
  }

  // ---------------------------------------------------------------------------
  // Open Google Maps
  // ---------------------------------------------------------------------------

  function openInMaps() {
    const pickup = booking?.pickup;
    const dropoff = booking?.dropoff;

    if (
      pickup?.latitude == null ||
      pickup?.longitude == null ||
      dropoff?.latitude == null ||
      dropoff?.longitude == null
    ) {
      Alert.alert(
        'Location unavailable',
        'Pickup or drop-off coordinates are missing.'
      );
      return;
    }

    const url =
      'https://www.google.com/maps/dir/?api=1' +
      `&origin=${pickup.latitude},${pickup.longitude}` +
      `&destination=${dropoff.latitude},${dropoff.longitude}`;

    Linking.openURL(url).catch(() => {
      Alert.alert('Could not open Maps');
    });
  }

  // ---------------------------------------------------------------------------
  // Loading screen (skeleton cards with shimmer)
  // ---------------------------------------------------------------------------

  if (loading) {
    return (
      <LinearGradient colors={[C.background, C.gradientEnd]} style={styles.flex}>
        <View pointerEvents="none" style={styles.glowA} />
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

  // ---------------------------------------------------------------------------
  // Error screen
  // ---------------------------------------------------------------------------

  if (error || !booking) {
    return (
      <LinearGradient colors={[C.background, C.gradientEnd]} style={styles.flex}>
        <View pointerEvents="none" style={styles.glowA} />
        <View style={styles.center}>
          <View style={styles.stateIcon}>
            <Icon name="alert-circle-outline" size={34} color={C.danger} />
          </View>

          <Text style={styles.errorTitle}>Couldn't load this request</Text>

          <Text style={styles.stateMessage}>
            {error || 'Booking details are unavailable.'}
          </Text>

          <PressScale
            style={styles.darkBtn}
            label="Try again"
            onPress={() => {
              setLoading(true);
              load();
            }}
          >
            <Icon name="refresh" size={18} color={C.white} />
            <Text style={styles.darkBtnText}>Try again</Text>
          </PressScale>

          <Pressable style={styles.backButton} onPress={goBackToList}>
            <Text style={styles.backButtonText}>Back to requests</Text>
          </Pressable>
        </View>
      </LinearGradient>
    );
  }

  // ---------------------------------------------------------------------------
  // Safe values from the API response
  // ---------------------------------------------------------------------------

  const allowedActions = Array.isArray(booking.allowedActions)
    ? booking.allowedActions
    : [];

  const history = Array.isArray(booking.history)
    ? booking.history
    : [];

  const detour = booking.detour || {};

  const can = (action) => allowedActions.includes(action);
  const isBusy = busyAction !== null;

  const passengerShortId = booking.passengerId
    ? String(booking.passengerId).slice(-6).toUpperCase()
    : null;

  const journey = booking.passengerJourney;
  const journeyDiffers =
    journey?.origin?.name &&
    journey?.destination?.name &&
    (journey.origin.name !== booking.pickup?.name ||
      journey.destination.name !== booking.dropoff?.name);

  // ---------------------------------------------------------------------------
  // Main screen (full details page)
  // ---------------------------------------------------------------------------

  return (
    <LinearGradient colors={[C.background, C.gradientEnd]} style={styles.flex}>
      <View pointerEvents="none" style={styles.glowA} />
      <View pointerEvents="none" style={styles.glowB} />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Booking summary */}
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

          {/* Passenger */}
          <View style={styles.passengerRow}>
            <View style={styles.avatar}>
              <Icon name="account" size={22} color={C.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.passengerTitle}>Passenger</Text>
              <Text style={styles.muted} numberOfLines={1}>
                {passengerShortId
                  ? `ID ending ${passengerShortId}`
                  : 'Passenger information unavailable'}
              </Text>
            </View>
          </View>

          <View style={styles.statsRow}>
            <Stat
              icon="seat-passenger"
              tint={C.tint}
              color={C.primary}
              label="Seats"
              value={String(booking.requestedSeats ?? 0)}
            />

            <Stat
              icon="map-marker-distance"
              tint={C.warningSoft}
              color={C.amber}
              label="Extra distance"
              value={formatDistance(detour.extraDistanceM || 0)}
            />

            <Stat
              icon="timer-sand"
              tint={C.lightPink}
              color={C.secondary}
              label="Extra time"
              value={formatDuration(detour.extraDurationSeconds || 0)}
            />
          </View>

          {booking.note ? (
            <View style={styles.noteBox}>
              <Icon name="message-text-outline" size={18} color={C.primary} />
              <View style={{ flex: 1, marginLeft: SP.sm }}>
                <Text style={styles.label}>Note from passenger</Text>
                <Text style={styles.note}>"{booking.note}"</Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* Pickup and drop-off */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Route</Text>

          <View style={styles.timeline}>
            <View style={styles.rail} />

            <PointRow
              kind="pickup"
              title="Pickup"
              point={booking.pickup}
            />

            <View style={{ height: SP.xl }} />

            <PointRow
              kind="dropoff"
              title="Drop-off"
              point={booking.dropoff}
            />
          </View>

          {journeyDiffers ? (
            <View style={styles.journeyBox}>
              <Icon name="account-arrow-right-outline" size={16} color={C.textMuted} />
              <Text style={styles.journeyText} numberOfLines={2}>
                Passenger's trip: {journey.origin.name} to {journey.destination.name}
              </Text>
            </View>
          ) : null}

          <Pressable style={styles.outlineBtn} onPress={openInMaps}>
            <Icon name="google-maps" size={18} color={C.primary} />
            <Text style={styles.outlineBtnText}>Open route in Maps</Text>
          </Pressable>
        </View>

        {/* Rejection reason */}
        {booking.rejectReason ? (
          <View style={[styles.card, styles.reasonCard, { backgroundColor: C.dangerSoft }]}>
            <Icon name="close-circle-outline" size={22} color={C.danger} />
            <View style={{ flex: 1, marginLeft: SP.md }}>
              <Text style={[styles.label, { color: C.danger }]}>Reject reason</Text>
              <Text style={styles.value}>{booking.rejectReason}</Text>
            </View>
          </View>
        ) : null}

        {/* Cancellation reason */}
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

        {/* Booking timeline */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Timeline</Text>

          {history.length > 0 ? (
            history.map((item, index) => {
              const st = STATUS_STYLE[item.newStatus];
              const isLast = index === history.length - 1;

              return (
                <View
                  key={`${item.newStatus || 'status'}-${index}`}
                  style={styles.timelineRow}
                >
                  <View style={styles.timelineDotCol}>
                    <View
                      style={[
                        styles.timelineDot,
                        { backgroundColor: st?.fg || C.primary },
                      ]}
                    />
                    {!isLast ? <View style={styles.timelineLine} /> : null}
                  </View>

                  <View style={{ flex: 1, paddingBottom: isLast ? 0 : SP.lg }}>
                    <Text style={styles.value}>
                      {st?.label || item.newStatus || 'Status updated'}
                    </Text>

                    <Text style={styles.muted}>
                      {formatDateTime(item.changedAt)}
                      {item.reason ? ` · ${item.reason}` : ''}
                    </Text>
                  </View>
                </View>
              );
            })
          ) : (
            <Text style={styles.muted}>
              No booking history is available.
            </Text>
          )}
        </View>
      </ScrollView>

      {/* Action buttons */}
      {allowedActions.length > 0 ? (
        <View style={[styles.actionBar, { paddingBottom: insets.bottom + SP.lg }]}>
          {can('REJECT') ? (
            <ActionButton
              label="Reject"
              icon="close"
              variant="danger"
              busy={busyAction === 'REJECT'}
              disabled={isBusy}
              onPress={() => setReasonFor('REJECT')}
            />
          ) : null}

          {can('ACCEPT') ? (
            <ActionButton
              label="Accept request"
              icon="check"
              variant="primary"
              busy={busyAction === 'ACCEPT'}
              disabled={isBusy}
              onPress={handleAccept}
            />
          ) : null}

          {can('CANCEL') ? (
            <ActionButton
              label="Cancel booking"
              icon="cancel"
              variant="danger"
              busy={busyAction === 'CANCEL'}
              disabled={isBusy}
              onPress={() => setReasonFor('CANCEL')}
            />
          ) : null}

          {can('COMPLETE') ? (
            <ActionButton
              label="Complete trip"
              icon="flag-checkered"
              variant="primary"
              busy={busyAction === 'COMPLETE'}
              disabled={isBusy}
              onPress={handleComplete}
            />
          ) : null}
        </View>
      ) : null}

      
      {/* Rate the passenger (only after the trip is COMPLETED) */}
  {booking.status === 'COMPLETED' ? (
  <RateTripBar
    bookingId={booking.bookingId ?? bookingId}
    passengerId={booking.passengerId}
    driverId={booking.driverId}
  />
) : null}

      {/* Reject / cancel reason modal */}
      <ReasonModal
        visible={reasonFor !== null}
        title={
          reasonFor === 'REJECT'
            ? 'Reject request'
            : 'Cancel booking'
        }
        confirmLabel={
          reasonFor === 'REJECT'
            ? 'Reject'
            : 'Cancel booking'
        }
        loading={
          busyAction === 'REJECT' ||
          busyAction === 'CANCEL'
        }
        onConfirm={handleReasonConfirm}
        onCancel={() => setReasonFor(null)}
      />
    </LinearGradient>
  );
}

// =============================================================================
// Small components
// =============================================================================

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

function PointRow({ kind, title, point }) {
  const isPickup = kind === 'pickup';

  return (
    <View style={styles.pointRow}>
      <View style={styles.pointDotCol}>
        {isPickup ? (
          <View style={styles.dotFrom} />
        ) : (
          <Icon name="map-marker" size={24} color={C.primary} />
        )}
      </View>

      <View style={{ flex: 1, marginLeft: SP.sm }}>
        <Text style={styles.label}>{title}</Text>

        <Text style={styles.value}>
          {point ? point.name || 'Unnamed location' : 'Location unavailable'}
        </Text>

        {point ? (
          <View style={styles.inlineRow}>
            <Icon name="walk" size={14} color={C.textMuted} />
            <Text style={[styles.muted, { marginLeft: 4, flexShrink: 1 }]}>
              {describeMode(point.mode)}
              {point.walkDistanceM > 0
                ? ` · walks ${formatDistance(point.walkDistanceM)}`
                : ''}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function ActionButton({
  label,
  icon,
  variant,
  busy,
  disabled,
  onPress,
}) {
  const isPrimary = variant === 'primary';
  const fg = isPrimary ? C.white : C.danger;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.actionBtn,
        isPrimary
          ? styles.primaryBtn
          : styles.dangerOutlineBtn,
        disabled && styles.disabled,
      ]}
      accessibilityRole="button"
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          <Icon name={icon} size={18} color={fg} />
          <Text
            style={[
              styles.actionText,
              { color: fg },
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

// Loading placeholder with the same layout as the page
function DetailsSkeleton() {
  return (
    <>
      <ShimmerCard>
        <View style={styles.rowBetween}>
          <SkelBox width={92} height={28} radius={14} strong />
          <SkelBox width={110} height={12} radius={5} />
        </View>
        <View style={[styles.rowBetween, { justifyContent: 'flex-start', marginTop: SP.xl }]}>
          <SkelBox width={44} height={44} radius={22} strong />
          <View style={{ marginLeft: SP.md }}>
            <SkelBox width={90} height={15} radius={6} />
            <SkelBox width={130} height={11} radius={5} style={{ marginTop: 6 }} />
          </View>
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
        <View style={[styles.rowBetween, { justifyContent: 'flex-start', marginTop: SP.xl }]}>
          <SkelBox width={16} height={16} radius={8} strong />
          <View style={{ marginLeft: SP.md, flex: 1 }}>
            <SkelBox width={44} height={9} radius={4} />
            <SkelBox width="55%" height={16} radius={6} style={{ marginTop: 6 }} />
          </View>
        </View>
        <View style={[styles.rowBetween, { justifyContent: 'flex-start', marginTop: SP.xl }]}>
          <SkelBox width={16} height={16} radius={8} strong />
          <View style={{ marginLeft: SP.md, flex: 1 }}>
            <SkelBox width={56} height={9} radius={4} />
            <SkelBox width="68%" height={16} radius={6} style={{ marginTop: 6 }} />
          </View>
        </View>
        <SkelBox width="100%" height={46} radius={R.md} strong style={{ marginTop: SP.xl }} />
      </ShimmerCard>
    </>
  );
}

// =============================================================================
// Styles
// =============================================================================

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

  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SP.xxxl,
  },

  stateIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  stateMessage: {
    fontSize: 14,
    color: C.textSecondary,
    textAlign: 'center',
    marginTop: SP.sm,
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

  card: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    padding: SP.lg,
    marginBottom: SP.lg,
    borderWidth: 1,
    borderColor: C.borderSubtle,
    ...SHADOW,
  },

  reasonCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  passengerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SP.xl,
  },

  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SP.md,
  },

  passengerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: C.text,
  },

  statsRow: {
    flexDirection: 'row',
    marginTop: SP.xl,
  },

  stat: {
    flex: 1,
    alignItems: 'center',
  },

  statIcon: {
    width: 42,
    height: 42,
    borderRadius: R.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },

  statValue: {
    fontSize: 17,
    fontWeight: '800',
    color: C.text,
    marginTop: SP.sm,
  },

  statLabel: {
    fontSize: 12,
    color: C.textMuted,
    marginTop: 2,
  },

  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: C.background,
    borderRadius: R.sm,
    padding: SP.md,
    marginTop: SP.xl,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: SP.lg,
    color: C.secondary,
  },

  label: {
    fontSize: 10,
    fontWeight: '800',
    color: C.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },

  value: {
    fontSize: 16,
    color: C.text,
    fontWeight: '800',
    marginTop: 2,
  },

  note: {
    fontSize: 15,
    color: C.text,
    fontStyle: 'italic',
    marginTop: 2,
  },

  muted: {
    fontSize: 13,
    color: C.textMuted,
  },

  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: C.danger,
    marginTop: SP.lg,
  },

  timeline: {
    position: 'relative',
  },

  rail: {
    position: 'absolute',
    left: 11,
    top: 18,
    bottom: 40,
    width: 2,
    backgroundColor: C.line,
  },

  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  pointDotCol: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },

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

  timelineRow: {
    flexDirection: 'row',
  },

  timelineDotCol: {
    width: 20,
    alignItems: 'center',
    marginRight: SP.sm,
  },

  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginTop: 4,
  },

  timelineLine: {
    flex: 1,
    width: 2,
    backgroundColor: C.line,
    marginTop: 2,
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

  outlineBtnText: {
    fontWeight: '800',
    color: C.primary,
    marginLeft: SP.sm,
  },

  darkBtn: {
    marginTop: SP.xl,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.primary,
    borderRadius: R.md,
    paddingHorizontal: SP.xxl,
    height: 48,
  },

  darkBtnText: {
    color: C.white,
    fontWeight: '800',
    fontSize: 15,
    marginLeft: SP.sm,
  },

  backButton: {
    marginTop: SP.md,
    padding: SP.md,
  },

  backButtonText: {
    color: C.primary,
    fontWeight: '800',
  },

  actionBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: SP.lg,
    backgroundColor: C.surface,
    borderTopLeftRadius: R.lg,
    borderTopRightRadius: R.lg,
    borderTopWidth: 1,
    borderTopColor: C.borderSubtle,
    ...SHADOW,
  },

  actionBtn: {
    flex: 1,
    minWidth: 120,
    flexDirection: 'row',
    height: 50,
    borderRadius: R.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: SP.xs,
    marginVertical: SP.xs,
  },

  primaryBtn: {
    backgroundColor: C.primary,
  },

  dangerOutlineBtn: {
    borderWidth: 1.5,
    borderColor: C.danger,
    backgroundColor: C.surface,
  },

  actionText: {
    fontSize: 15,
    fontWeight: '800',
    marginLeft: SP.sm,
  },

  disabled: {
    opacity: 0.6,
  },
});
