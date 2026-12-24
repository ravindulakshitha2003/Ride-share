import React, { memo, useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { MAX_W, R, SP, SkelBox, withAlpha } from '../../components/ui';
import { BackgroundCircles, useAppFonts, withFont } from '../../components/ride/rideDesign';
import { useNotifications } from '../../context/notificationContext';
import useAuth from '../../hooks/useAuth';
import { dashboardColors as C, freshMobility } from '../../theme/colors';
import { getBookingNotificationRole } from '../../utils/bookingNotification';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
];

const EVENT_ICONS = {
  'booking.created': { name: 'clipboard-clock-outline', color: freshMobility.warningForeground, surface: freshMobility.warningSurface },
  'booking.accepted': { name: 'check-circle-outline', color: C.success, surface: C.successSurface },
  'booking.confirmed': { name: 'check-circle-outline', color: C.success, surface: C.successSurface },
  'booking.rejected': { name: 'close-circle-outline', color: C.danger, surface: C.dangerSurface },
  'booking.cancelled': { name: 'calendar-remove-outline', color: C.danger, surface: C.dangerSurface },
  'booking.completed': { name: 'flag-checkered', color: C.success, surface: C.successSurface },
  'ride.published': { name: 'car-side', color: C.primary, surface: C.subtleSurface },
  'ride.cancelled': { name: 'calendar-remove-outline', color: C.danger, surface: C.dangerSurface },
};

const DEFAULT_ICON = { name: 'bell-outline', color: C.primary, surface: C.subtleSurface };

function getCreatedDate(createdAt) {
  if (!createdAt) return null;
  const date = new Date(createdAt);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatTimestamp(createdAt, isToday) {
  const date = getCreatedDate(createdAt);
  if (!date) return '';
  if (isToday) return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return date.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
}

function getSections(notifications, filter) {
  const today = { key: 'today', title: 'Today', data: [] };
  const earlier = { key: 'earlier', title: 'Earlier', data: [] };
  const todayDate = new Date().toDateString();

  for (const item of notifications) {
    if (filter === 'unread' && item.readAt) continue;
    const section = getCreatedDate(item.createdAt)?.toDateString() === todayDate ? today : earlier;
    section.data.push(item);
  }

  return [today, earlier].filter((section) => section.data.length > 0);
}

// Render an accessible notification action with its busy state.
function Action({ label, icon, onPress, styles, centered = false, prominent = false, disabled = false, busy = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        centered && styles.centeredAction,
        prominent && styles.primaryAction,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {busy && <ActivityIndicator size="small" color={prominent ? C.surface : C.primaryDark} />}
      <Text style={[styles.actionLabel, prominent && styles.prominentLabel]}>{label}</Text>
      {icon && <Icon name={icon} size={18} color={prominent ? C.surface : C.primaryDark} accessible={false} />}
    </Pressable>
  );
}

// Present each notification as a single row with its route and available action.
const NotificationCard = memo(function NotificationCard({ item, userId, isToday, onRead, onOpenBooking, styles }) {
  const unread = !item.readAt;
  const primaryOpacity = unread ? 0.18 : 0.09;
  const accentOpacity = unread ? 0.25 : 0.16;
  const icon = EVENT_ICONS[item.type] ?? DEFAULT_ICON;
  const timestamp = formatTimestamp(item.createdAt, isToday);
  const { origin, destination, bookingId: id, booking_id: legacyId } = item.data ?? {};
  const bookingId = id ?? legacyId;
  const role = getBookingNotificationRole(item, userId);
  const isIncoming = role === 'DRIVER' && item.type === 'booking.created';
  const bookingAction = role === 'PASSENGER' ? 'View booking' : isIncoming ? 'Review request' : 'View request';

  function openBooking() {
    if (unread) onRead(item._id);
    onOpenBooking(bookingId, role);
  }

  return (
    <View style={styles.card}>
      <LinearGradient
        colors={[withAlpha(C.primary, primaryOpacity), C.surface, withAlpha(freshMobility.accent, accentOpacity)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <View style={[styles.eventIcon, { backgroundColor: icon.surface }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon name={icon.name} size={21} color={icon.color} accessible={false} />
      </View>
      <View style={styles.cardCopy}>
        <Text accessibilityRole="header" style={styles.cardTitle}>{item.title}</Text>
        {(timestamp || unread) && (
          <View style={styles.metadata}>
            {unread && <Text style={styles.unreadText}>Unread</Text>}
            {timestamp ? <Text style={styles.time}>{timestamp}</Text> : null}
          </View>
        )}

        {item.body ? <Text style={styles.body}>{item.body}</Text> : null}

        {origin || destination ? (
          <View style={styles.route}>
            {origin ? (
              <View style={styles.routeLine}>
                <Icon name="circle-outline" size={15} color={C.primary} accessible={false} />
                <Text style={styles.routeText}><Text style={styles.routeLabel}>From </Text>{origin}</Text>
              </View>
            ) : null}
            {destination ? (
              <View style={styles.routeLine}>
                <Icon name="map-marker-outline" size={15} color={freshMobility.warningForeground} accessible={false} />
                <Text style={styles.routeText}><Text style={styles.routeLabel}>To </Text>{destination}</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {bookingId && role ? (
          <Action label={bookingAction} icon="chevron-right" prominent={isIncoming} onPress={openBooking} styles={styles} />
        ) : unread ? (
          <Action label="Mark as read" icon="check" onPress={() => onRead(item._id)} styles={styles} />
        ) : null}
      </View>
    </View>
  );
});

// Match the icon and copy layout while notifications load.
function NotificationLoading({ styles }) {
  return (
    <View style={styles.loading} accessibilityLabel="Loading notifications" accessibilityRole="progressbar" accessibilityState={{ busy: true }} accessible>
      {[0, 1].map((id) => (
        <View key={id} style={styles.card} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <SkelBox width={40} height={40} radius={R.sm} color={C.subtleSurface} />
          <View style={styles.cardCopy}>
            <SkelBox width="65%" height={16} color={C.subtleSurface} />
            <SkelBox width="32%" height={12} color={C.subtleSurface} />
            <SkelBox width="92%" height={14} color={C.subtleSurface} />
            <SkelBox width="72%" height={14} color={C.subtleSurface} />
          </View>
        </View>
      ))}
    </View>
  );
}

// Display notifications and preserve their booking navigation and read actions.
export default function NotificationScreen() {
  const styles = useAppFonts() ? outfitStyles : systemStyles;
  const { bottom } = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const userId = user?.id ?? user?._id;
  const isDriver = user?.role?.toLowerCase() === 'driver';
  const [filter, setFilter] = useState('all');
  const [markingAll, setMarkingAll] = useState(false);
  const [actionError, setActionError] = useState('');
  const { notifications, unreadCount, loading, refreshing, error, refresh, markAsRead, markAllAsRead } = useNotifications();
  const sections = getSections(notifications, filter);

  const openBooking = useCallback((bookingId, role) => {
    router.push({
      pathname: role === 'PASSENGER'
        ? '/(booking)/PassengerBookingDetailsScreen'
        : '/(booking)/RequestDetailsScreen',
      params: { bookingId: String(bookingId) },
    });
  }, [router]);

  const readNotification = useCallback(async (id) => {
    setActionError('');
    try {
      await markAsRead(id);
    } catch {
      setActionError('Could not mark the notification as read. Try again.');
    }
  }, [markAsRead]);

  async function readAll() {
    if (markingAll) return;
    setMarkingAll(true);
    setActionError('');
    try {
      await markAllAsRead();
    } catch {
      setActionError('Could not mark all notifications as read. Try again.');
    } finally {
      setMarkingAll(false);
    }
  }

  const header = (
    <View style={styles.header}>
      <LinearGradient
        colors={[withAlpha(C.primary, 0.16), C.surface]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerWash}
      >
        <View style={styles.titleRow}>
          <View style={styles.headerIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Icon name="bell-outline" size={22} color={C.primaryDark} accessible={false} />
          </View>
          <Text accessibilityRole="header" style={styles.title}>Notifications</Text>
        </View>
        <View style={styles.summary}>
          <Text style={[styles.count, unreadCount > 0 && styles.activeCount]} accessibilityLiveRegion="polite">
            {unreadCount} unread
          </Text>
          {unreadCount > 0 && (
            <Action
              label={markingAll ? 'Marking as read…' : 'Mark all as read'}
              icon={markingAll ? undefined : 'check-all'}
              disabled={markingAll}
              busy={markingAll}
              onPress={readAll}
              styles={styles}
            />
          )}
        </View>
      </LinearGradient>

      <View style={styles.filters} accessibilityRole="tablist">
        {FILTERS.map(({ key, label }) => (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: filter === key }}
            onPress={() => setFilter(key)}
            style={({ pressed }) => [
              styles.filterTab,
              filter === key && (key === 'all' ? styles.selectedAllFilter : styles.selectedUnreadFilter),
              pressed && styles.pressed,
            ]}
          >
            <Text style={[
              styles.filterText,
              key === 'unread' && styles.unreadFilterText,
              filter === key && (key === 'all' ? styles.selectedAllText : styles.selectedUnreadText),
            ]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {isDriver && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(booking)/IncomingRequestsScreen')}
          style={({ pressed }) => [styles.incoming, pressed && styles.pressed]}
        >
          <View style={styles.incomingIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Icon name="clipboard-list-outline" size={20} color={freshMobility.warningForeground} accessible={false} />
          </View>
          <Text style={styles.incomingLabel}>Incoming requests</Text>
          <Icon name="chevron-right" size={20} color={C.primary} accessible={false} />
        </Pressable>
      )}
      {actionError ? <Text style={styles.feedback} accessibilityRole="alert">{actionError}</Text> : null}
      {error && sections.length > 0 && (
        <View style={styles.feedbackRow}>
          <Text style={styles.feedback} accessibilityRole="alert">Could not refresh notifications.</Text>
          <Action label="Retry" onPress={refresh} disabled={refreshing} busy={refreshing} styles={styles} />
        </View>
      )}
    </View>
  );

  const empty = loading ? <NotificationLoading styles={styles} /> : (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, error && styles.emptyErrorIcon]}>
        <Icon name={error ? 'alert-circle-outline' : 'bell-off-outline'} size={25} color={error ? C.danger : C.primaryDark} accessible={false} />
      </View>
      <Text accessibilityRole="header" style={styles.emptyTitle}>
        {error ? 'Could not load notifications' : filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
      </Text>
      {error || filter === 'all' ? (
        <Text style={styles.emptyBody}>
          {error ? 'Check your connection and try again.' : 'Booking and ride updates will appear here.'}
        </Text>
      ) : null}
      {error ? <Action label="Retry" onPress={refresh} centered disabled={refreshing} busy={refreshing} styles={styles} /> : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <BackgroundCircles />
      <SectionList
        style={styles.list}
        sections={sections}
        keyExtractor={(item) => item._id}
        renderSectionHeader={({ section }) => (
          <Text accessibilityRole="header" style={styles.sectionTitle}>{section.title}</Text>
        )}
        renderItem={({ item, section }) => (
          <NotificationCard
            item={item}
            isToday={section.key === 'today'}
            userId={userId}
            onRead={readNotification}
            onOpenBooking={openBooking}
            styles={styles}
          />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerStyle={[styles.content, { paddingBottom: bottom + 106 }]}
        stickySectionHeadersEnabled={false}
        refreshing={refreshing}
        onRefresh={refresh}
      />
    </SafeAreaView>
  );
}

const notificationStyles = {
  screen: { flex: 1, backgroundColor: C.surface },
  list: { flex: 1 },
  content: { alignSelf: 'center', width: '100%', maxWidth: MAX_W, paddingHorizontal: SP.lg },
  header: { paddingTop: SP.md, gap: SP.md },
  headerWash: { backgroundColor: C.surface, borderRadius: R.md, padding: SP.lg, gap: SP.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: SP.md },
  headerIcon: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: C.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { flex: 1, fontSize: 28, fontWeight: '800', color: C.textPrimary },
  summary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: SP.xs },
  count: { color: C.textSecondary, fontSize: 16, fontWeight: '700', flexShrink: 1, paddingVertical: SP.sm },
  activeCount: { color: freshMobility.warningForeground },
  filters: { flexDirection: 'row', gap: SP.sm, backgroundColor: C.surface, borderRadius: R.md },
  filterTab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: R.sm, paddingHorizontal: SP.sm, paddingVertical: SP.sm, backgroundColor: C.secondary },
  selectedAllFilter: { backgroundColor: C.primaryDark },
  selectedUnreadFilter: { backgroundColor: freshMobility.accent },
  filterText: { color: C.primaryDark, fontSize: 16, fontWeight: '600', textAlign: 'center' },
  unreadFilterText: { color: freshMobility.warningForeground },
  selectedAllText: { color: C.surface, fontWeight: '800' },
  selectedUnreadText: { color: C.textPrimary, fontWeight: '800' },
  incoming: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: SP.md, paddingHorizontal: SP.md, paddingVertical: SP.sm, borderRadius: R.sm, backgroundColor: C.surface },
  incomingIcon: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: freshMobility.warningSurface,
    alignItems: 'center', justifyContent: 'center',
  },
  incomingLabel: { flex: 1, color: freshMobility.warningForeground, fontSize: 17, fontWeight: '700' },
  sectionTitle: {
    alignSelf: 'flex-start', marginTop: SP.lg, marginBottom: SP.sm, borderRadius: SP.sm,
    paddingHorizontal: SP.md, paddingVertical: SP.xs, backgroundColor: C.surface,
    fontSize: 20, fontWeight: '800', color: C.textPrimary,
  },
  card: {
    flexDirection: 'row', alignItems: 'flex-start', gap: SP.md, borderRadius: R.md,
    backgroundColor: C.surface, padding: SP.md, marginBottom: SP.sm, overflow: 'hidden',
  },
  eventIcon: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  cardCopy: { flex: 1, minWidth: 0, gap: SP.xs },
  cardTitle: { color: C.textPrimary, fontSize: 19, fontWeight: '800' },
  metadata: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: SP.sm, rowGap: SP.xs },
  time: { color: C.textSecondary, fontSize: 14 },
  unreadText: { color: C.textPrimary, backgroundColor: freshMobility.accent, fontSize: 13, fontWeight: '700', flexShrink: 1, borderRadius: 6, paddingHorizontal: SP.sm, paddingVertical: 2 },
  body: { fontSize: 16, color: C.textSecondary },
  route: { gap: SP.xs, marginTop: SP.xs },
  routeLine: { flexDirection: 'row', alignItems: 'flex-start', gap: SP.sm },
  routeText: { flex: 1, minWidth: 0, color: C.textPrimary, fontSize: 15 },
  routeLabel: { color: C.textSecondary, fontWeight: '700' },
  action: { minHeight: 44, maxWidth: '100%', alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: SP.sm, borderRadius: R.sm, paddingHorizontal: SP.sm, paddingVertical: SP.sm },
  centeredAction: { alignSelf: 'center' },
  primaryAction: { minHeight: 48, backgroundColor: C.primaryDark, paddingHorizontal: SP.md },
  prominentLabel: { color: freshMobility.accent },
  actionLabel: { flexShrink: 1, fontSize: 16, fontWeight: '700', color: freshMobility.warningForeground },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.65 },
  loading: { marginTop: SP.lg },
  empty: {
    alignItems: 'center', marginTop: SP.lg, paddingHorizontal: SP.lg, paddingVertical: SP.xl, gap: SP.sm,
    backgroundColor: C.surface, borderRadius: R.md,
  },
  emptyIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.subtleSurface, alignItems: 'center', justifyContent: 'center', marginBottom: SP.sm },
  emptyErrorIcon: { backgroundColor: C.dangerSurface },
  emptyTitle: { fontSize: 20, fontWeight: '800', textAlign: 'center', color: C.textPrimary },
  emptyBody: { fontSize: 16, textAlign: 'center', color: C.textSecondary },
  feedbackRow: { alignItems: 'flex-start', gap: SP.xs, backgroundColor: C.surface, borderRadius: R.sm },
  feedback: { color: C.textPrimary, backgroundColor: C.dangerSurface, borderRadius: R.sm, padding: SP.md, fontSize: 16 },
};

const systemStyles = StyleSheet.create(notificationStyles);
const outfitStyles = StyleSheet.create(withFont(notificationStyles));
