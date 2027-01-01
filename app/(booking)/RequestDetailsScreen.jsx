import TripVerificationCard from '../../components/booking/TripVerificationCard';
// app/(booking)/RequestDetailsScreen.jsx

import {
  useCallback,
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
  useFocusEffect,
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from 'expo-router';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';

import StatusBadge, { FRESH_STATUS_STYLE as STATUS_STYLE } from '../../components/booking/StatusBadge';
import {
  MAX_W,
  PressScale,
  R,
  ShimmerCard,
  SkelBox,
  SP,
  withAlpha,
} from '../../components/booking/bookingUi';
import { dashboardColors as C, freshMobility } from '../../theme/colors';
import { BackgroundCircles, useAppFonts, withFont } from '../../components/ride/rideDesign';
import ReasonModal from '../../components/booking/ReasonModal';
import PassengerSummary from '../../components/booking/PassengerSummary';
import BookingRouteMap from '../../components/booking/BookingRouteMap';
import RateTripBar from '../../components/review/RateTripBar';

import {
  acceptRequest,
  cancelBooking,

  getRequestDetails,
  rejectRequest,
} from '../../api/bookingApi';

import {
  describeMode,
  formatDateTime,
  formatDistance,
  formatDuration,
} from '../../utils/bookingFormat';

// Keep missing timestamps readable without inventing a date.
function requestTimestamp(value) {
  return value && Number.isFinite(new Date(value).getTime()) ? formatDateTime(value) : 'Time unavailable';
}

// Display enriched driver request details and preserve the existing lifecycle actions.
export default function RequestDetailsScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const styles = useAppFonts() ? outfitStyles : systemStyles;

  const params = useLocalSearchParams();

  const bookingId = Array.isArray(params.bookingId)
    ? params.bookingId[0]
    : params.bookingId;

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: true,
      title: 'Request Details',
      headerStyle: { backgroundColor: C.background },
      headerTintColor: C.textPrimary,
      headerTitleStyle: { color: C.textPrimary, fontWeight: '800' },
      headerShadowVisible: false,
    });
  }, [navigation]);

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyAction, setBusyAction] = useState(null);
  const actionInFlight = useRef(false);
  const loadVersion = useRef(0);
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

  // Ignore stale responses if the screen refreshes or a decision changes the request.
  const load = useCallback(async () => {
    const version = ++loadVersion.current;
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

      if (loadVersion.current === version) setBooking(data);
    } catch (err) {
      console.error('Failed to load booking details:', err);
      if (loadVersion.current === version) setError(err.message || 'Unable to load booking details.');
    } finally {
      if (loadVersion.current === version) setLoading(false);
    }
  }, [bookingId]);

  // Refresh whenever a driver returns to this screen.
  useFocusEffect(useCallback(() => {
    load();
    return () => { loadVersion.current += 1; };
  }, [load]));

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
    loadVersion.current += 1;
    setBusyAction(action);

    try {
      const updated = await apiCall();

      if (updated) {
        setBooking(current => ({ ...current, ...updated }));
      } else {
        await load();
      }

      setReasonFor(null);

      const successTitle = { ACCEPT: 'Request accepted', REJECT: 'Request rejected', CANCEL: 'Booking cancelled' }[action] || 'Done';
      if (returnToList) {
        Alert.alert(
          successTitle,
          successMessage,
          [
            {
              text: 'OK',
              onPress: goBackToList,
            },
          ]
        );
      } else {
        Alert.alert(successTitle, successMessage);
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
    setReasonFor('ACCEPT');
  }

  // ---------------------------------------------------------------------------
  // Reject / cancel reason
  // ---------------------------------------------------------------------------

  function handleReasonConfirm(reason) {
    if (!booking?.allowedActions?.includes(reasonFor) || actionInFlight.current) return;
    if (reasonFor === 'ACCEPT') {
      runAction('ACCEPT', () => acceptRequest(bookingId), 'The passenger will be notified.', true);
    }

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
        () => cancelBooking(bookingId, reason),
        'Booking cancelled.',
        true
      );
    }
  }

  // ---------------------------------------------------------------------------
  // Complete trip
  // ---------------------------------------------------------------------------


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
      <SafeAreaView style={styles.screen} edges={['left', 'right', 'bottom']}>
        <BackgroundCircles />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.loadingBanner}>
            <Icon name="progress-clock" size={18} color={C.primary} />
            <Text style={styles.loadingBannerText}>Loading request details...</Text>
          </View>
          <DetailsSkeleton styles={styles} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ---------------------------------------------------------------------------
  // Error screen
  // ---------------------------------------------------------------------------

  if (error || !booking) {
    return (
      <SafeAreaView style={styles.screen} edges={['left', 'right', 'bottom']}>
        <BackgroundCircles />
        <View style={styles.center}>
          <View style={styles.statePanel}>
            <View style={styles.stateIcon}>
              <Icon name="alert-circle-outline" size={34} color={C.danger} />
            </View>

            <Text style={styles.errorTitle} accessibilityRole="header">Couldn't load this request</Text>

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

            <Pressable style={styles.backButton} onPress={goBackToList} accessibilityRole="button">
              <Text style={styles.backButtonText}>Back to requests</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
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
  const hasDecisionActions = can('ACCEPT') || can('REJECT') || can('CANCEL');
  const hasRatingAction = booking.status === 'COMPLETED' && (booking.bookingId ?? bookingId) && booking.passengerId && booking.driverId;
  const hasFooter = hasDecisionActions || hasRatingAction;

  const journey = booking.passengerJourney;

  // ---------------------------------------------------------------------------
  // Main screen (full details page)
  // ---------------------------------------------------------------------------

  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>
      <BackgroundCircles />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: SP.lg + (hasFooter ? 0 : insets.bottom) }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {can('COMPLETE') && <TripVerificationCard key={bookingId} bookingId={bookingId} driver disabled={isBusy} onRefresh={load} onCompleted={setBooking} />}
        {/* Booking summary */}
        <LinearGradient
          colors={[withAlpha(C.primary, 0.17), C.surface, withAlpha(freshMobility.accent, 0.25)]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.summary}
        >
          <View style={styles.rowBetween}>
            <StatusBadge appearance="freshMobility" status={booking.status} label={booking.status === 'CONFIRMED' ? 'Accepted' : undefined} outlined />

            <View style={styles.inlineRow}>
              <Icon name="calendar-clock-outline" size={14} color={C.textMuted} />
              <Text style={[styles.muted, { marginLeft: 4 }]}>
                {requestTimestamp(booking.createdAt)}
              </Text>
            </View>
          </View>

          <PassengerSummary passenger={booking.passenger} />
          {!booking.passenger && <Pressable onPress={load} accessibilityRole="button"><Text style={styles.muted}>Retry passenger details</Text></Pressable>}
          <Text style={styles.value}>{booking.fare ? `${booking.fare.currency} ${booking.fare.total} total (${booking.fare.perSeat} per seat)` : 'Fare unavailable'}</Text>
          {!booking.fare && <Text style={styles.muted}>Older request details may be incomplete.</Text>}
          <Text style={styles.muted}>Requested travel: {booking.requestedTravel ? `${booking.requestedTravel.date}${booking.requestedTravel.time ? ' ' + booking.requestedTravel.time : ''}` : 'Unavailable'}</Text>
          <Text style={styles.muted}>Driver departure: {booking.ride?.departureAt ? requestTimestamp(booking.ride.departureAt) : 'Unavailable'}</Text>

          <View style={styles.statsRow}>
            <Stat
              icon="seat-passenger"
              tint={freshMobility.warningSurface}
              color={freshMobility.warningForeground}
              label="Seats"
              value={booking.requestedSeats == null ? '—' : String(booking.requestedSeats)}
              styles={styles}
            />

            <Stat
              icon="map-marker-distance"
              tint={C.surface}
              color={C.primary}
              label="Extra distance"
              value={detour.extraDistanceM == null ? "Unavailable" : formatDistance(detour.extraDistanceM)}
              styles={styles}
            />

            <Stat
              icon="timer-sand"
              tint={C.surface}
              color={C.primary}
              label="Extra time"
              value={detour.extraDurationSeconds == null ? '—' : formatDuration(detour.extraDurationSeconds)}
              styles={styles}
            />
          </View>

          {(
            <View style={styles.noteBox}>
              <Icon name="message-text-outline" size={18} color={C.primary} />
              <View style={{ flex: 1, marginLeft: SP.sm }}>
                <Text style={styles.label}>Note from passenger</Text>
                <Text style={styles.note}>{booking.note || "No notes provided"}</Text>
              </View>
            </View>
          )}
        </LinearGradient>

        {/* Pickup and drop-off */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle} accessibilityRole="header">Route</Text>

          <LinearGradient colors={[withAlpha(freshMobility.accent, 0.18), C.surface]} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={styles.timeline}>
            <PointRow
              kind="pickup"
              title="Pickup"
              point={booking.pickup}
              styles={styles}
            />
            <PointRow
              kind="dropoff"
              title="Drop-off"
              point={booking.dropoff}
              styles={styles}
            />
          </LinearGradient>

          <View style={styles.journeyBox}>
            <Text style={styles.journeyText}>Passenger journey: {journey?.origin?.name || 'Unavailable'} to {journey?.destination?.name || 'Unavailable'}</Text>
          </View>
          <View style={styles.journeyBox}>
            <Text style={styles.journeyText}>Driver journey: {booking.ride?.origin?.name || 'Unavailable'} to {booking.ride?.destination?.name || 'Unavailable'}</Text>
          </View>
          <BookingRouteMap booking={booking} />
          {!booking.ride && <Pressable onPress={load} accessibilityRole="button"><Text style={styles.muted}>Retry ride details</Text></Pressable>}

          <Pressable style={styles.outlineBtn} onPress={openInMaps} accessibilityRole="button">
            <Icon name="google-maps" size={20} color={C.surface} />
            <Text style={styles.outlineBtnText}>Open route in Maps</Text>
          </Pressable>
        </View>

        {/* Rejection reason */}
        {booking.rejectReason ? (
          <View style={[styles.card, styles.reasonCard]}>
            <Icon name="close-circle" size={24} color={C.danger} />
            <View style={{ flex: 1, marginLeft: SP.md }}>
              <Text style={[styles.label, styles.reasonText]}>Rejection reason</Text>
              <Text style={[styles.value, styles.reasonText]}>{booking.rejectReason}</Text>
            </View>
          </View>
        ) : null}

        {/* Cancellation reason */}
        {booking.cancelReason ? (
          <View style={[styles.card, styles.reasonCard]}>
            <Icon name="cancel" size={24} color={C.danger} />
            <View style={{ flex: 1, marginLeft: SP.md }}>
              <Text style={[styles.label, styles.reasonText]}>
                Cancelled by {booking.cancelledBy?.toLowerCase() || 'user'}
              </Text>
              <Text style={[styles.value, styles.reasonText]}>{booking.cancelReason}</Text>
            </View>
          </View>
        ) : null}

        {/* Booking timeline */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle} accessibilityRole="header">Request history</Text>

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
                        { backgroundColor: st?.bg || C.secondary },
                      ]}
                    >
                      <Icon name={st?.icon || 'information-outline'} size={18} color={st?.fg || C.primary} />
                    </View>
                    {!isLast ? <View style={styles.timelineLine} /> : null}
                  </View>

                  <View style={{ flex: 1, paddingBottom: isLast ? 0 : SP.lg }}>
                    <Text style={styles.value}>
                      {item.newStatus === 'CONFIRMED' ? 'Accepted' : st?.label || item.newStatus || 'Status updated'}
                    </Text>

                    <Text style={styles.muted}>
                      {requestTimestamp(item.changedAt)}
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
      {hasDecisionActions ? (
        <View style={[styles.actionBar, { paddingBottom: insets.bottom + SP.lg }]}>
          {can('REJECT') ? (
            <ActionButton
              label="Reject request"
              icon="close-circle"
              variant="danger"
              busy={busyAction === 'REJECT'}
              disabled={isBusy}
              onPress={() => setReasonFor('REJECT')}
              styles={styles}
            />
          ) : null}

          {can('ACCEPT') ? (
            <ActionButton
              label="Accept request"
              icon="check-circle"
              variant="primary"
              busy={busyAction === 'ACCEPT'}
              disabled={isBusy}
              onPress={handleAccept}
              styles={styles}
            />
          ) : null}

          {can('CANCEL') ? (
            <ActionButton
              label="Cancel booking"
              icon="calendar-remove-outline"
              variant="cancel"
              busy={busyAction === 'CANCEL'}
              disabled={isBusy}
              onPress={() => setReasonFor('CANCEL')}
              styles={styles}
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

      {/* Confirm the selected action with a distinct semantic icon and prompt. */}
      <ReasonModal
        appearance="freshMobility"
        visible={reasonFor !== null}
        title={reasonFor === 'ACCEPT' ? 'Accept this request?' : reasonFor === 'REJECT' ? 'Reject this request?' : 'Cancel this booking?'}
        confirmLabel={reasonFor === 'ACCEPT' ? 'Accept request' : reasonFor === 'REJECT' ? 'Reject request' : 'Cancel booking'}
        subtitle={reasonFor === 'ACCEPT'
          ? `Reserve ${booking.requestedSeats} seat${booking.requestedSeats === 1 ? '' : 's'} for this passenger. They will be notified.`
          : reasonFor === 'REJECT' ? 'The passenger will be notified. You may add a reason.' : 'The passenger will be notified that the booking was cancelled.'}
        icon={reasonFor === 'ACCEPT' ? 'check-circle' : reasonFor === 'REJECT' ? 'close-circle' : 'cancel'}
        positive={reasonFor === 'ACCEPT'}
        collectReason={reasonFor !== 'ACCEPT'}
        loading={busyAction !== null && busyAction === reasonFor}
        onConfirm={handleReasonConfirm}
        onCancel={() => { if (!actionInFlight.current) setReasonFor(null); }}
      />
    </SafeAreaView>
  );
}

// =============================================================================
// Small components
// =============================================================================

// Display each booking value with its own recognizable icon and room to wrap.
function Stat({ icon, tint, color, label, value, styles }) {
  return (
    <View style={styles.stat}>
      <View style={[styles.statIcon, { backgroundColor: tint }]}>
        <Icon name={icon} size={20} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

// Keep the route rail connected to the pickup marker as place names wrap.
function PointRow({ kind, title, point, styles }) {
  const isPickup = kind === 'pickup';

  return (
    <View style={styles.pointRow}>
      <View style={[styles.pointDotCol, isPickup && styles.firstPointDotCol]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {isPickup ? (
          <View style={styles.dotFrom} />
        ) : (
          <View style={styles.destinationDot}>
            <Icon name="map-marker" size={18} color={C.textPrimary} />
          </View>
        )}
        {isPickup && <View style={styles.pointRail} />}
      </View>

      <View style={[styles.pointCopy, isPickup && styles.firstPointCopy]}>
        <Text style={styles.label}>{title}</Text>

        <Text style={styles.value}>
          {point ? point.name || 'Unnamed location' : 'Location unavailable'}
        </Text>

        {point ? (
          <View style={styles.inlineRow}>
            <Icon name="walk" size={14} color={C.textMuted} />
            <Text style={[styles.muted, { marginLeft: 4, flexShrink: 1 }]}>
              {describeMode(point.mode)}
              {point.walkDistanceM == null ? ' - walking distance unavailable' : point.walkDistanceM > 0
                ? ` · walks ${formatDistance(point.walkDistanceM)}`
                : ''}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

// Use green for accepting and red for destructive booking decisions.
function ActionButton({
  label,
  icon,
  variant,
  busy,
  disabled,
  onPress,
  styles,
}) {
  const isPrimary = variant === 'primary';
  const isCancel = variant === 'cancel';
  const fg = isPrimary || isCancel ? C.surface : C.danger;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.actionBtn,
        isPrimary
          ? styles.primaryBtn
          : isCancel ? styles.cancelBookingBtn : styles.dangerOutlineBtn,
        isCancel && pressed && styles.cancelPressed,
        disabled && styles.disabled,
      ]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {isCancel ? (
            <View style={styles.cancelIconTile} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Icon name={icon} size={24} color={fg} accessible={false} />
            </View>
          ) : <Icon name={icon} size={22} color={fg} accessible={false} />}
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
function DetailsSkeleton({ styles }) {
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

const requestDetailStyles = {
  screen: { flex: 1, backgroundColor: C.surface },

  content: {
    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    padding: SP.lg,
    paddingBottom: SP.xxxl,
  },

  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SP.xxxl,
  },
  statePanel: { backgroundColor: C.surface, borderRadius: R.md, padding: SP.lg, alignItems: 'center', maxWidth: MAX_W, width: '100%' },

  stateIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  stateMessage: {
    fontSize: 16,
    color: C.dangerForeground,
    fontWeight: '700',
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
    padding: SP.md,
    marginBottom: SP.lg,
  },
  summary: { backgroundColor: C.surface, borderRadius: R.md, padding: SP.lg, marginBottom: SP.md },

  reasonCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  reasonText: { color: C.dangerForeground, fontWeight: '800' },

  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SP.sm,
  },

  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },

  passengerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SP.lg,
  },

  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SP.md,
  },

  passengerTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: C.text,
  },

  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SP.sm,
    marginTop: SP.lg,
  },

  stat: {
    flexGrow: 1,
    flexBasis: 90,
    minWidth: 0,
    alignItems: 'center',
  },

  statIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },

  statValue: {
    fontSize: 17,
    fontWeight: '800',
    color: C.text,
    textAlign: 'center',
    marginTop: SP.sm,
  },

  statLabel: {
    fontSize: 12,
    color: C.textMuted,
    marginTop: 2,
    textAlign: 'center',
  },

  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: C.surface,
    borderRadius: R.sm,
    padding: SP.md,
    marginTop: SP.lg,
  },

  sectionTitle: {
    fontSize: 21,
    fontWeight: '800',
    marginBottom: SP.md,
    color: C.textPrimary,
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    color: C.textMuted,
  },

  value: {
    fontSize: 18,
    color: C.text,
    fontWeight: '700',
    marginTop: 2,
  },

  note: {
    fontSize: 15,
    color: C.text,
    marginTop: 2,
  },

  muted: {
    fontSize: 15,
    color: C.textMuted,
    flexShrink: 1,
  },

  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: C.danger,
    marginTop: SP.lg,
  },

  timeline: {
    borderRadius: R.md,
    backgroundColor: C.surface,
    padding: SP.md,
  },

  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  pointDotCol: {
    width: 24,
    alignItems: 'center',
    paddingTop: SP.xs,
  },
  firstPointDotCol: { alignSelf: 'stretch' },
  pointRail: { flex: 1, width: 2, backgroundColor: C.line, marginTop: SP.xs },
  pointCopy: { flex: 1, minWidth: 0, marginLeft: SP.sm },
  firstPointCopy: { paddingBottom: SP.lg },
  destinationDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: freshMobility.accent, alignItems: 'center', justifyContent: 'center' },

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
    width: 30,
    alignItems: 'center',
    marginRight: SP.sm,
  },

  timelineDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },

  timelineLine: {
    flex: 1,
    width: 2,
    backgroundColor: C.line,
    marginTop: 2,
  },

  outlineBtn: {
    marginTop: SP.md,
    minHeight: 48,
    padding: SP.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.primary,
    borderRadius: R.md,
  },

  outlineBtnText: {
    fontWeight: '800',
    fontSize: 16,
    color: C.surface,
    flexShrink: 1,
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
    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: SP.lg,
    backgroundColor: C.surface,
  },

  actionBtn: {
    flex: 1,
    minWidth: 120,
    flexDirection: 'row',
    minHeight: 50,
    padding: SP.sm,
    borderRadius: R.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: SP.xs,
    marginVertical: SP.xs,
  },

  primaryBtn: {
    backgroundColor: C.success,
  },

  dangerOutlineBtn: {
    borderWidth: 1.5,
    borderColor: C.danger,
    backgroundColor: C.surface,
  },

  cancelBookingBtn: {
    backgroundColor: C.dangerForeground,
    minHeight: 56,
  },

  cancelIconTile: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: withAlpha(C.surface, 0.16),
    alignItems: 'center',
    justifyContent: 'center',
  },

  cancelPressed: { opacity: 0.8 },

  actionText: {
    fontSize: 15,
    fontWeight: '800',
    marginLeft: SP.sm,
    flexShrink: 1,
    textAlign: 'center',
  },

  disabled: {
    opacity: 0.6,
  },
};

const systemStyles = StyleSheet.create(requestDetailStyles);
const outfitStyles = StyleSheet.create(withFont(requestDetailStyles));
