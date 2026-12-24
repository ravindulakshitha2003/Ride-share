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

import { MAX_W, R, SP, SkelBox } from '../../components/ui';
import { useNotifications } from '../../context/notificationContext';
import useAuth from '../../hooks/useAuth';
import { dashboardColors as C } from '../../theme/colors';
import { getBookingNotificationRole } from '../../utils/bookingNotification';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
];

const EVENT_ICONS = {
  'booking.created': { name: 'clipboard-text-outline', color: C.textSecondary, surface: C.secondary },
  'booking.accepted': { name: 'check-circle-outline', color: C.success, surface: C.successSurface },
  'booking.confirmed': { name: 'check-circle-outline', color: C.success, surface: C.successSurface },
  'booking.rejected': { name: 'close-circle-outline', color: C.danger, surface: C.dangerSurface },
  'booking.cancelled': { name: 'close-circle-outline', color: C.danger, surface: C.dangerSurface },
  'booking.completed': { name: 'flag-checkered', color: C.success, surface: C.successSurface },
  'ride.published': { name: 'car-side', color: C.primary, surface: C.subtleSurface },
  'ride.cancelled': { name: 'close-circle-outline', color: C.danger, surface: C.dangerSurface },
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
function Action({ label, icon, onPress, prominent = false, disabled = false, busy = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        prominent && styles.primaryAction,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {busy && <ActivityIndicator size="small" color={prominent ? C.surface : C.primary} />}
      <Text style={[styles.actionLabel, prominent && styles.prominentLabel]}>{label}</Text>
      {icon && <Icon name={icon} size={18} color={prominent ? C.surface : C.primary} accessible={false} />}
    </Pressable>
  );
}

const NotificationCard = memo(function NotificationCard({ item, userId, isToday, onRead, onOpenBooking }) {
  const unread = !item.readAt;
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
    <View style={[styles.card, unread && styles.unreadCard]}>
      <View style={styles.cardHeading}>
        <View style={[styles.eventIcon, { backgroundColor: icon.surface }]} importantForAccessibility="no-hide-descendants">
          <Icon name={icon.name} size={20} color={icon.color} accessible={false} />
        </View>
        <View style={styles.headingCopy}>
          <Text accessibilityRole="header" style={styles.cardTitle}>{item.title}</Text>
          {(timestamp || unread) && (
            <View style={styles.metadata}>
              {timestamp ? <Text style={styles.time}>{timestamp}</Text> : null}
              {unread && (
                <View style={styles.unreadLabel}>
                  <View style={styles.dot} />
                  <Text style={styles.unreadText}>New</Text>
                </View>
              )}
            </View>
          )}
        </View>
      </View>

      {item.body ? <Text style={styles.body}>{item.body}</Text> : null}

      {origin || destination ? (
        <View style={styles.route}>
          {origin ? <Text style={styles.routeText}><Text style={styles.routeLabel}>From </Text>{origin}</Text> : null}
          {destination ? <Text style={styles.routeText}><Text style={styles.routeLabel}>To </Text>{destination}</Text> : null}
        </View>
      ) : null}

      {bookingId && role ? (
        <Action label={bookingAction} icon="chevron-right" prominent={isIncoming} onPress={openBooking} />
      ) : unread ? (
        <Action label="Mark as read" icon="check" onPress={() => onRead(item._id)} />
      ) : null}
    </View>
  );
});

function NotificationLoading() {
  return (
    <View style={styles.loading} accessibilityLabel="Loading notifications" accessibilityRole="progressbar" accessibilityState={{ busy: true }} accessible>
      {[0, 1].map((id) => (
        <View key={id} style={styles.card} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.cardHeading}>
            <SkelBox width={40} height={40} radius={R.sm} color={C.subtleSurface} />
            <View style={styles.headingCopy}>
              <SkelBox width="65%" height={16} color={C.subtleSurface} />
              <SkelBox width="32%" height={12} color={C.subtleSurface} />
            </View>
          </View>
          <SkelBox width="94%" height={14} color={C.subtleSurface} />
          <SkelBox width="72%" height={14} color={C.subtleSurface} />
        </View>
      ))}
    </View>
  );
}

// Display notifications and preserve their booking navigation and read actions.
export default function NotificationScreen() {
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
      <Text accessibilityRole="header" style={styles.title}>Notifications</Text>
      <View style={styles.summary}>
        <View style={styles.countPill}>
          <View style={unreadCount > 0 ? styles.dot : styles.inactiveDot} />
          <Text style={styles.count} accessibilityLiveRegion="polite">{unreadCount} unread</Text>
        </View>
        {unreadCount > 0 && (
          <Action
            label={markingAll ? 'Marking as read…' : 'Mark all as read'}
            icon={markingAll ? undefined : 'check-all'}
            disabled={markingAll}
            busy={markingAll}
            onPress={readAll}
          />
        )}
      </View>

      <View style={styles.filters} accessibilityRole="tablist">
        {FILTERS.map(({ key, label }) => (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: filter === key }}
            onPress={() => setFilter(key)}
            style={({ pressed }) => [styles.filterTab, filter === key && styles.selectedFilter, pressed && styles.pressed]}
          >
            <Text style={[styles.filterText, filter === key && styles.selectedFilterText]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {isDriver && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(booking)/IncomingRequestsScreen')}
          style={({ pressed }) => [styles.incoming, pressed && styles.pressed]}
        >
          <Icon name="clipboard-list-outline" size={21} color={C.primary} accessible={false} />
          <Text style={styles.incomingLabel}>Incoming requests</Text>
          <Icon name="chevron-right" size={20} color={C.primary} accessible={false} />
        </Pressable>
      )}
      {actionError ? <Text style={styles.feedback} accessibilityRole="alert">{actionError}</Text> : null}
      {error && sections.length > 0 && (
        <View style={styles.feedbackRow}>
          <Text style={styles.feedback} accessibilityRole="alert">Could not refresh notifications.</Text>
          <Action label="Retry" onPress={refresh} disabled={refreshing} busy={refreshing} />
        </View>
      )}
    </View>
  );

  const empty = loading ? <NotificationLoading /> : (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name={error ? 'alert-circle-outline' : 'bell-outline'} size={25} color={C.primary} accessible={false} />
      </View>
      <Text accessibilityRole="header" style={styles.emptyTitle}>
        {error ? 'Could not load notifications' : filter === 'unread' ? 'You’re all caught up' : 'No notifications yet'}
      </Text>
      <Text style={styles.emptyBody}>
        {error ? 'Check your connection and try again.' : filter === 'unread' ? 'You have no unread notifications.' : 'Booking and ride updates will appear here.'}
      </Text>
      {error ? <Action label="Retry" onPress={refresh} disabled={refreshing} busy={refreshing} /> : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <SectionList
        style={styles.screen}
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  content: { alignSelf: 'center', width: '100%', maxWidth: MAX_W, paddingHorizontal: SP.lg },
  header: { paddingTop: SP.xl, paddingBottom: SP.sm, gap: SP.md },
  title: { fontSize: 28, fontWeight: '800', color: C.textPrimary },
  summary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: SP.sm },
  countPill: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SP.sm, backgroundColor: C.subtleSurface, borderRadius: R.pill, paddingHorizontal: SP.md, paddingVertical: SP.sm },
  count: { color: C.textPrimary, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  dot: { width: 7, height: 7, borderRadius: R.pill, backgroundColor: C.primary },
  inactiveDot: { width: 7, height: 7, borderRadius: R.pill, backgroundColor: C.textSecondary },
  filters: { flexDirection: 'row', gap: SP.xs, padding: SP.xs, borderRadius: R.md, backgroundColor: C.subtleSurface },
  filterTab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: R.sm, paddingVertical: SP.sm, paddingHorizontal: SP.xs },
  selectedFilter: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.primary },
  filterText: { color: C.textSecondary, fontSize: 15, fontWeight: '600', textAlign: 'center' },
  selectedFilterText: { color: C.textPrimary, fontWeight: '800' },
  incoming: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: SP.md, paddingHorizontal: SP.md, paddingVertical: SP.sm, borderRadius: R.sm, borderWidth: 1, borderColor: C.border },
  incomingLabel: { flex: 1, color: C.textPrimary, fontSize: 15, fontWeight: '700' },
  sectionTitle: { marginTop: SP.lg, marginBottom: SP.md, fontSize: 18, fontWeight: '700', color: C.textPrimary },
  card: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: R.md, gap: SP.sm, padding: SP.md, marginBottom: SP.md },
  unreadCard: { borderStartWidth: 3, borderStartColor: C.primary },
  cardHeading: { flexDirection: 'row', alignItems: 'flex-start', gap: SP.md },
  eventIcon: { width: 40, height: 40, borderRadius: R.sm, justifyContent: 'center', alignItems: 'center' },
  headingCopy: { flex: 1, gap: SP.xs },
  cardTitle: { color: C.textPrimary, fontSize: 17, fontWeight: '700' },
  metadata: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: SP.md, rowGap: SP.xs },
  time: { color: C.textSecondary, fontSize: 13 },
  unreadLabel: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SP.xs },
  unreadText: { color: C.textPrimary, fontSize: 13, fontWeight: '700', flexShrink: 1 },
  body: { fontSize: 14, color: C.textSecondary, lineHeight: 20 },
  route: { gap: SP.xs, borderRadius: R.sm, padding: SP.md, backgroundColor: C.subtleSurface },
  routeText: { color: C.textPrimary, fontSize: 14, lineHeight: 20 },
  routeLabel: { fontWeight: '700' },
  action: { minHeight: 44, maxWidth: '100%', alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: SP.sm, borderRadius: R.sm, paddingHorizontal: SP.md, paddingVertical: SP.sm },
  primaryAction: { minHeight: 48, backgroundColor: C.primary },
  prominentLabel: { color: C.surface },
  actionLabel: { flexShrink: 1, fontSize: 15, fontWeight: '700', color: C.primary },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.65 },
  loading: { marginTop: SP.xl },
  empty: { alignItems: 'center', marginTop: SP.xxl, paddingHorizontal: SP.lg, paddingVertical: SP.xl, gap: SP.sm },
  emptyIcon: { width: 52, height: 52, borderRadius: R.md, backgroundColor: C.subtleSurface, alignItems: 'center', justifyContent: 'center', marginBottom: SP.sm },
  emptyTitle: { fontSize: 18, fontWeight: '700', textAlign: 'center', color: C.textPrimary },
  emptyBody: { fontSize: 15, lineHeight: 22, textAlign: 'center', color: C.textSecondary },
  feedbackRow: { alignItems: 'flex-start', gap: SP.xs },
  feedback: { color: C.textPrimary, backgroundColor: C.dangerSurface, borderRadius: R.sm, padding: SP.md, fontSize: 14 },
});
