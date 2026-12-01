import React, {
  memo,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Animated,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';

import { useNotifications } from '../../hooks/useNotifications';
import useAuth from '../../hooks/useAuth';
import { withAlpha } from '../../components/booking/bookingUi';
import { colors } from '../../theme/colors';

/* =======================================================
   DESIGN TOKENS
======================================================= */

const C = colors;

const R = {
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  pill: 999,
};

const SP = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

const MAX_W = 560;

const SHADOW = Platform.select({
  ios: {
    shadowColor: C.primary,
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  android: {
    elevation: 4,
    shadowColor: C.primary,
  },
  default: {},
});

/* =======================================================
   WHICH NOTIFICATIONS OPEN THE DRIVER'S REQUEST DETAILS
   (add more types here if needed)
======================================================= */

const REQUEST_NOTIFICATION_TYPES = ['booking.created'];

/* =======================================================
   ANIMATED PRESSABLE
======================================================= */

function PressScale({ onPress, disabled, style, children }) {
  const scale = useRef(new Animated.Value(1)).current;

  function animateTo(value) {
    Animated.spring(scale, {
      toValue: value,
      useNativeDriver: true,
      speed: 40,
      bounciness: 4,
    }).start();
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => animateTo(0.97)}
      onPressOut={() => animateTo(1)}
    >
      <Animated.View
        style={[
          style,
          {
            transform: [{ scale }],
          },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}

/* =======================================================
   TIME FORMATTER
======================================================= */

function timeAgo(dateString) {
  if (!dateString) {
    return '';
  }

  const diffSec = Math.floor(
    (new Date() - new Date(dateString)) / 1000
  );

  if (!Number.isFinite(diffSec) || diffSec < 0) {
    return '';
  }

  if (diffSec < 60) {
    return 'Just now';
  }

  const diffMin = Math.floor(diffSec / 60);

  if (diffMin < 60) {
    return `${diffMin}m ago`;
  }

  const diffH = Math.floor(diffMin / 60);

  if (diffH < 24) {
    return `${diffH}h ago`;
  }

  const diffD = Math.floor(diffH / 24);

  if (diffD < 7) {
    return `${diffD}d ago`;
  }

  return new Date(dateString).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
}

/* =======================================================
   NOTIFICATION TYPE STYLES
======================================================= */

function getEventMeta(type) {
  switch (type) {
    case 'ride.published':
      return {
        icon: 'car-clock',
        tag: 'Ride Published',
        tone: {
          bg: C.successSoft,
          fg: C.success,
        },
      };

    case 'booking.created':
    case 'booking.confirmed':
      return {
        icon: 'seat-passenger',
        tag: 'Booking Alert',
        tone: {
          bg: C.tint,
          fg: C.primary,
        },
      };

    case 'ride.cancelled':
      return {
        icon: 'alert-circle-outline',
        tag: 'Cancelled',
        tone: {
          bg: C.dangerSoft,
          fg: C.danger,
        },
      };

    default:
      return {
        icon: 'bell-ring-outline',
        tag: 'Update',
        tone: {
          bg: C.warningSoft,
          fg: C.amber,
        },
      };
  }
}

/* =======================================================
   NOTIFICATION CARD
======================================================= */

function NotificationCard({
  item,
  userRole,
  onMarkAsRead,
  onNavigateDetails,
  onNavigateRequest,
  onNavigateBooking,
}) {
  const [expanded, setExpanded] = useState(false);

  const isUnread = !item.readAt;
  const meta = getEventMeta(item.type);

  const { origin, destination, rideId } = item.data || {};

  // The booking id sent by the backend inside notification.data
  const bookingId =
    item.data?.bookingId ?? item.data?.booking_id ?? null;

  const isBookingNotification = item.type?.startsWith('booking.');
  const isPassenger = userRole === 'passenger';
  const isDriver = userRole === 'driver';

  // Drivers retain the existing incoming-request shortcut.
  const canOpenRequest =
    isDriver && REQUEST_NOTIFICATION_TYPES.includes(item.type) && !!bookingId;

  // Both roles use bookingId for booking notifications, but open their own page.
  const canOpenBooking =
    isBookingNotification &&
    !!bookingId &&
    (isPassenger || isDriver);

  const markReadIfNeeded = () => {
    if (isUnread && typeof onMarkAsRead === 'function') {
      onMarkAsRead(item._id).catch((err) => {
        console.error(
          'Unable to mark notification as read:',
          err.response?.data || err.message
        );
      });
    }
  };

  // Expand the notification and mark it as read.
  const handleToggle = () => {
    markReadIfNeeded();
    setExpanded((previous) => !previous);
  };

  // Open the driver's request details page for this booking.
  const handleOpenRequest = () => {
    markReadIfNeeded();

    if (typeof onNavigateRequest === 'function') {
      onNavigateRequest(bookingId);
    }
  };

  return (
    <View style={[styles.card, isUnread && styles.cardUnread]}>
      {/* Notification header */}
      <View style={styles.cardHeader}>
        <View style={[styles.iconBox, { backgroundColor: meta.tone.bg }]}>
          <Icon name={meta.icon} size={22} color={meta.tone.fg} />
        </View>

        <View style={styles.headerInfo}>
          <View style={styles.pillRow}>
            <View style={[styles.pill, { backgroundColor: meta.tone.bg }]}>
              <Text style={[styles.pillText, { color: meta.tone.fg }]}>
                {meta.tag}
              </Text>
            </View>

            {isUnread && (
              <View style={styles.newBadge}>
                <Text style={styles.newBadgeText}>NEW</Text>
              </View>
            )}
          </View>

          <Text style={styles.timeText}>{timeAgo(item.createdAt)}</Text>
        </View>
      </View>

      {/* Notification title */}
      <Text style={[styles.cardTitle, isUnread && styles.cardTitleUnread]}>
        {item.title}
      </Text>

      {/* Quick access: request notifications show the button right away */}
      {canOpenRequest ? (
        <PressScale onPress={handleOpenRequest} style={styles.actionBtn}>
          <Icon name="clipboard-text-outline" size={18} color={C.white} />
          <Text style={styles.actionBtnText}>View request details</Text>
          <Icon name="chevron-right" size={18} color={C.white} />
        </PressScale>
      ) : null}

      {/* Expand notification */}
      <Pressable onPress={handleToggle} style={styles.seeMoreRow}>
        <Text style={styles.seeMoreText}>
          {expanded ? 'Show less' : 'See more'}
        </Text>

        <Icon
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={C.primary}
        />
      </Pressable>

      {/* Expanded notification content */}
      {expanded && (
        <View style={styles.expandedSection}>
          <Text style={styles.cardBody}>{item.body}</Text>

          {/* Route details */}
          {origin && destination && (
            <View style={styles.routeBox}>
              <View style={styles.routeHeader}>
                <Icon name="map-marker-path" size={16} color={C.primary} />
                <Text style={styles.routeHeaderTitle}>Route Details</Text>
              </View>

              <View style={styles.stopRow}>
                <View style={styles.dotFrom} />
                <Text style={styles.stopText} numberOfLines={1}>
                  {origin}
                </Text>
              </View>

              <View style={styles.timelineLine} />

              <View style={styles.stopRow}>
                <Icon name="map-marker" size={16} color={C.primary} />
                <Text style={styles.stopText} numberOfLines={1}>
                  {destination}
                </Text>
              </View>
            </View>
          )}

          {/* Booking notifications open the role-specific booking details page. */}
          {canOpenBooking ? (
            <View style={styles.footerRow}>
              <PressScale
                onPress={() => {
                  if (typeof onNavigateBooking === 'function') {
                    markReadIfNeeded();
                    onNavigateBooking(bookingId, isPassenger);
                  }
                }}
                style={styles.actionBtnOutline}
              >
                <Text style={styles.actionBtnOutlineText}>
                  View Booking Details
                </Text>
                <Icon name="arrow-right" size={15} color={C.primary} />
              </PressScale>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

const MemoNotificationCard = memo(NotificationCard);

/* =======================================================
   MAIN NOTIFICATION SCREEN
======================================================= */

export default function NotificationScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const userRole = user?.role?.toLowerCase();

  const [filterMode, setFilterMode] = useState('all');

  const {
    notifications,
    unreadCount,
    loading,
    refreshing,
    refresh,
    markAsRead,
    markAllAsRead,
  } = useNotifications(12000);

  // Filter notifications.
  const displayedList = useMemo(() => {
    if (filterMode === 'unread') {
      return notifications.filter((notification) => !notification.readAt);
    }

    return notifications;
  }, [notifications, filterMode]);

  // Navigate to ride details.
  const handleNavigateRide = useCallback(
    (rideId) => {
      router.push({
        pathname: '/ride-details',
        params: {
          rideId: String(rideId),
        },
      });
    },
    [router]
  );

  // Navigate to the driver's request details (only the bookingId is needed;
  // RequestDetailsScreen fetches the rest itself).
  const handleNavigateRequest = useCallback(
    (bookingId) => {
      if (!bookingId) {
        console.warn('Cannot open request: bookingId is missing.');
        return;
      }

      router.push({
        pathname: '/(booking)/RequestDetailsScreen',
        params: {
          bookingId: String(bookingId),
        },
      });
    },
    [router]
  );

  // Open the correct booking details screen for the logged-in role.
  const handleNavigateBooking = useCallback(
    (bookingId, isPassenger) => {
      if (!bookingId) {
        console.warn('Cannot open booking: bookingId is missing.');
        return;
      }

      router.push({
        pathname: isPassenger
          ? '/(booking)/PassengerBookingDetailsScreen'
          : '/(booking)/RequestDetailsScreen',
        params: {
          bookingId: String(bookingId),
        },
      });
    },
    [router]
  );

  // Mark all notifications as read.
  const handleMarkAllAsRead = useCallback(async () => {
    try {
      await markAllAsRead();
    } catch (err) {
      console.error(
        'Unable to mark all notifications as read:',
        err.response?.data || err.message
      );
    }
  }, [markAllAsRead]);

  /* =====================================================
     HEADER
  ===================================================== */

  const renderHeader = (
    <View style={styles.header}>
      <View style={styles.headerTopBar}>
        <View style={styles.headerTitleRow}>
          <Text style={styles.screenHeading}>Notifications</Text>

          {unreadCount > 0 && (
            <View style={styles.headerBadge}>
              <Text style={styles.headerBadgeText}>{unreadCount}</Text>
            </View>
          )}
        </View>

        {unreadCount > 0 && (
          <PressScale onPress={handleMarkAllAsRead} style={styles.markAllBtn}>
            <Icon name="check-all" size={16} color={C.primary} />
            <Text style={styles.markAllText}>Mark all read</Text>
          </PressScale>
        )}
      </View>

      {/* Filter tabs */}
      <View style={styles.tabsWrap}>
        <Pressable
          onPress={() => setFilterMode('all')}
          style={[styles.tab, filterMode === 'all' && styles.tabActive]}
        >
          <Text
            style={[
              styles.tabText,
              filterMode === 'all' && styles.tabTextActive,
            ]}
          >
            All ({notifications.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setFilterMode('unread')}
          style={[styles.tab, filterMode === 'unread' && styles.tabActive]}
        >
          <Text
            style={[
              styles.tabText,
              filterMode === 'unread' && styles.tabTextActive,
            ]}
          >
            Unread ({unreadCount})
          </Text>
        </Pressable>
      </View>
    </View>
  );

  /* =====================================================
     SCREEN UI
  ===================================================== */

  return (
    <LinearGradient
      colors={[C.background, C.gradientEnd]}
      style={styles.container}
    >
      {/* Background decoration */}
      <View pointerEvents="none" style={styles.glowA} />
      <View pointerEvents="none" style={styles.glowB} />

      <SafeAreaView style={styles.container}>
        <FlatList
          data={displayedList}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => (
            <MemoNotificationCard
              item={item}
              userRole={userRole}
              onMarkAsRead={markAsRead}
              onNavigateDetails={handleNavigateRide}
              onNavigateRequest={handleNavigateRequest}
              onNavigateBooking={handleNavigateBooking}
            />
          )}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={[
            styles.listContent,
            {
              paddingBottom: insets.bottom + 110,
            },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={C.primary}
              colors={[C.primary]}
            />
          }
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator
                size="large"
                color={C.primary}
                style={{
                  marginTop: 40,
                }}
              />
            ) : (
              <View style={styles.emptyWrap}>
                <View style={styles.emptyIconCircle}>
                  <Icon name="bell-off-outline" size={40} color={C.primary} />
                </View>

                <Text style={styles.emptyHeading}>No notifications</Text>

                <Text style={styles.emptySubheading}>
                  You're all caught up! You'll receive updates here when rides
                  are published or booked.
                </Text>
              </View>
            )
          }
        />
      </SafeAreaView>
    </LinearGradient>
  );
}

/* =======================================================
   STYLES
======================================================= */

const styles = StyleSheet.create({
  container: { flex: 1 },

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
    top: 300,
    left: -90,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: withAlpha(C.primary, 0.08),
  },

  listContent: {
    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    paddingHorizontal: SP.lg,
    paddingTop: SP.lg,
  },

  /* Header */
  header: { marginBottom: SP.lg },
  headerTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center' },
  screenHeading: { fontSize: 23, fontWeight: '800', color: C.secondary },
  headerBadge: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    paddingHorizontal: SP.sm,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: SP.sm,
  },
  headerBadgeText: { color: C.white, fontSize: 13, fontWeight: '800' },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.tint,
    borderRadius: R.pill,
    paddingHorizontal: SP.md,
    height: 34,
  },
  markAllText: {
    color: C.primary,
    fontSize: 13,
    fontWeight: '800',
    marginLeft: SP.xs,
  },

  tabsWrap: {
    flexDirection: 'row',
    backgroundColor: C.surface,
    borderRadius: R.pill,
    padding: SP.xs,
    marginTop: SP.lg,
    borderWidth: 1,
    borderColor: C.borderSubtle,
  },
  tab: {
    flex: 1,
    height: 38,
    borderRadius: R.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: { backgroundColor: C.primary },
  tabText: { fontSize: 13, fontWeight: '700', color: C.textSecondary },
  tabTextActive: { color: C.white },

  /* Card */
  card: {
    backgroundColor: C.surface,
    borderRadius: R.xl,
    padding: SP.lg,
    marginBottom: SP.md,
    borderWidth: 1,
    borderColor: C.borderSubtle,
    ...SHADOW,
  },
  cardUnread: {
    borderColor: C.primary,
    borderWidth: 1.5,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: R.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SP.md,
  },
  headerInfo: { flex: 1 },
  pillRow: { flexDirection: 'row', alignItems: 'center' },
  pill: {
    paddingHorizontal: SP.md,
    height: 26,
    borderRadius: R.pill,
    justifyContent: 'center',
    marginRight: SP.sm,
  },
  pillText: { fontSize: 12, fontWeight: '800' },
  newBadge: {
    backgroundColor: C.primary,
    borderRadius: R.pill,
    paddingHorizontal: SP.sm,
    height: 20,
    justifyContent: 'center',
  },
  newBadgeText: {
    color: C.white,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  timeText: {
    fontSize: 12,
    fontWeight: '600',
    color: C.textMuted,
    marginTop: SP.xs,
  },

  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: C.text,
    marginTop: SP.md,
  },
  cardTitleUnread: { fontWeight: '800' },

  /* Buttons */
  actionBtn: {
    marginTop: SP.md,
    height: 46,
    borderRadius: R.md,
    backgroundColor: C.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    color: C.white,
    fontSize: 15,
    fontWeight: '800',
    marginHorizontal: SP.sm,
  },
  actionBtnOutline: {
    height: 44,
    borderRadius: R.md,
    borderWidth: 1.5,
    borderColor: C.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnOutlineText: {
    color: C.primary,
    fontSize: 14,
    fontWeight: '800',
    marginRight: SP.sm,
  },

  seeMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: SP.md,
  },
  seeMoreText: {
    color: C.primary,
    fontSize: 13,
    fontWeight: '800',
    marginRight: SP.xs,
  },

  /* Expanded */
  expandedSection: {
    marginTop: SP.md,
    paddingTop: SP.md,
    borderTopWidth: 1,
    borderTopColor: C.borderSubtle,
  },
  cardBody: { fontSize: 14, color: C.textSecondary, lineHeight: 20 },
  routeBox: {
    marginTop: SP.md,
    backgroundColor: C.background,
    borderRadius: R.md,
    padding: SP.md,
  },
  routeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SP.sm,
  },
  routeHeaderTitle: {
    color: C.secondary,
    fontSize: 13,
    fontWeight: '800',
    marginLeft: SP.sm,
  },
  stopRow: { flexDirection: 'row', alignItems: 'center', minHeight: 22 },
  dotFrom: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 3,
    borderColor: C.primary,
    backgroundColor: C.surface,
    marginHorizontal: 2,
  },
  stopText: {
    flex: 1,
    color: C.text,
    fontSize: 14,
    fontWeight: '700',
    marginLeft: SP.sm,
  },
  timelineLine: {
    width: 2,
    height: 14,
    backgroundColor: C.line,
    marginLeft: 7,
    marginVertical: 2,
  },
  footerRow: { marginTop: SP.md },

  /* Empty */
  emptyWrap: {
    alignItems: 'center',
    paddingHorizontal: SP.xxl,
    paddingTop: 48,
  },
  emptyIconCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: C.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: C.secondary,
    marginTop: SP.lg,
  },
  emptySubheading: {
    fontSize: 14,
    color: C.textSecondary,
    textAlign: 'center',
    marginTop: SP.sm,
  },
});


// import React, {
//   memo,
//   useCallback,
//   useMemo,
//   useRef,
//   useState,
// } from 'react';

// import {
//   ActivityIndicator,
//   Animated,
//   FlatList,
//   Platform,
//   Pressable,
//   RefreshControl,
//   StyleSheet,
//   Text,
//   View,
// } from 'react-native';

// import {
//   SafeAreaView,
//   useSafeAreaInsets,
// } from 'react-native-safe-area-context';

// import { useRouter } from 'expo-router';
// import { LinearGradient } from 'expo-linear-gradient';
// import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';

// import { useNotifications } from '../../hooks/useNotifications';
// import { withAlpha } from '../../components/booking/bookingUi';
// import { colors } from '../../theme/colors';

// /* =======================================================
//    DESIGN TOKENS
// ======================================================= */

// const C = colors;

// const R = {
//   sm: 12,
//   md: 16,
//   lg: 20,
//   xl: 24,
//   pill: 999,
// };

// const SP = {
//   xs: 4,
//   sm: 8,
//   md: 12,
//   lg: 16,
//   xl: 20,
//   xxl: 24,
// };

// const MAX_W = 560;

// const SHADOW = Platform.select({
//   ios: {
//     shadowColor: C.primary,
//     shadowOpacity: 0.1,
//     shadowRadius: 16,
//     shadowOffset: { width: 0, height: 6 },
//   },
//   android: {
//     elevation: 4,
//     shadowColor: C.primary,
//   },
//   default: {},
// });

// /* =======================================================
//    WHICH NOTIFICATIONS OPEN THE DRIVER'S REQUEST DETAILS
//    (add more types here if needed)
// ======================================================= */

// const REQUEST_NOTIFICATION_TYPES = ['booking.created'];

// /* =======================================================
//    ANIMATED PRESSABLE
// ======================================================= */

// function PressScale({ onPress, disabled, style, children }) {
//   const scale = useRef(new Animated.Value(1)).current;

//   function animateTo(value) {
//     Animated.spring(scale, {
//       toValue: value,
//       useNativeDriver: true,
//       speed: 40,
//       bounciness: 4,
//     }).start();
//   }

//   return (
//     <Pressable
//       onPress={onPress}
//       disabled={disabled}
//       onPressIn={() => animateTo(0.97)}
//       onPressOut={() => animateTo(1)}
//     >
//       <Animated.View
//         style={[
//           style,
//           {
//             transform: [{ scale }],
//           },
//         ]}
//       >
//         {children}
//       </Animated.View>
//     </Pressable>
//   );
// }

// /* =======================================================
//    TIME FORMATTER
// ======================================================= */

// function timeAgo(dateString) {
//   if (!dateString) {
//     return '';
//   }

//   const diffSec = Math.floor(
//     (new Date() - new Date(dateString)) / 1000
//   );

//   if (!Number.isFinite(diffSec) || diffSec < 0) {
//     return '';
//   }

//   if (diffSec < 60) {
//     return 'Just now';
//   }

//   const diffMin = Math.floor(diffSec / 60);

//   if (diffMin < 60) {
//     return `${diffMin}m ago`;
//   }

//   const diffH = Math.floor(diffMin / 60);

//   if (diffH < 24) {
//     return `${diffH}h ago`;
//   }

//   const diffD = Math.floor(diffH / 24);

//   if (diffD < 7) {
//     return `${diffD}d ago`;
//   }

//   return new Date(dateString).toLocaleDateString([], {
//     month: 'short',
//     day: 'numeric',
//   });
// }

// /* =======================================================
//    NOTIFICATION TYPE STYLES
// ======================================================= */

// function getEventMeta(type) {
//   switch (type) {
//     case 'ride.published':
//       return {
//         icon: 'car-clock',
//         tag: 'Ride Published',
//         tone: {
//           bg: C.successSoft,
//           fg: C.success,
//         },
//       };

//     case 'booking.created':
//     case 'booking.confirmed':
//       return {
//         icon: 'seat-passenger',
//         tag: 'Booking Alert',
//         tone: {
//           bg: C.tint,
//           fg: C.primary,
//         },
//       };

//     case 'ride.cancelled':
//       return {
//         icon: 'alert-circle-outline',
//         tag: 'Cancelled',
//         tone: {
//           bg: C.dangerSoft,
//           fg: C.danger,
//         },
//       };

//     default:
//       return {
//         icon: 'bell-ring-outline',
//         tag: 'Update',
//         tone: {
//           bg: C.warningSoft,
//           fg: C.amber,
//         },
//       };
//   }
// }

// /* =======================================================
//    NOTIFICATION CARD
// ======================================================= */

// function NotificationCard({
//   item,
//   onMarkAsRead,
//   onNavigateDetails,
//   onNavigateRequest,
// }) {
//   const [expanded, setExpanded] = useState(false);

//   const isUnread = !item.readAt;
//   const meta = getEventMeta(item.type);

//   const { origin, destination, rideId } = item.data || {};

//   // The booking id sent by the backend inside notification.data
//   const bookingId =
//     item.data?.bookingId ?? item.data?.booking_id ?? null;

//   // Only booking-request notifications get the "View request details" button.
//   const canOpenRequest =
//     REQUEST_NOTIFICATION_TYPES.includes(item.type) && !!bookingId;

//   const markReadIfNeeded = () => {
//     if (isUnread && typeof onMarkAsRead === 'function') {
//       onMarkAsRead(item._id).catch((err) => {
//         console.error(
//           'Unable to mark notification as read:',
//           err.response?.data || err.message
//         );
//       });
//     }
//   };

//   // Expand the notification and mark it as read.
//   const handleToggle = () => {
//     markReadIfNeeded();
//     setExpanded((previous) => !previous);
//   };

//   // Open the driver's request details page for this booking.
//   const handleOpenRequest = () => {
//     markReadIfNeeded();

//     if (typeof onNavigateRequest === 'function') {
//       onNavigateRequest(bookingId);
//     }
//   };

//   return (
//     <View style={[styles.card, isUnread && styles.cardUnread]}>
//       {/* Notification header */}
//       <View style={styles.cardHeader}>
//         <View style={[styles.iconBox, { backgroundColor: meta.tone.bg }]}>
//           <Icon name={meta.icon} size={22} color={meta.tone.fg} />
//         </View>

//         <View style={styles.headerInfo}>
//           <View style={styles.pillRow}>
//             <View style={[styles.pill, { backgroundColor: meta.tone.bg }]}>
//               <Text style={[styles.pillText, { color: meta.tone.fg }]}>
//                 {meta.tag}
//               </Text>
//             </View>

//             {isUnread && (
//               <View style={styles.newBadge}>
//                 <Text style={styles.newBadgeText}>NEW</Text>
//               </View>
//             )}
//           </View>

//           <Text style={styles.timeText}>{timeAgo(item.createdAt)}</Text>
//         </View>
//       </View>

//       {/* Notification title */}
//       <Text style={[styles.cardTitle, isUnread && styles.cardTitleUnread]}>
//         {item.title}
//       </Text>

//       {/* Quick access: request notifications show the button right away */}
//       {canOpenRequest ? (
//         <PressScale onPress={handleOpenRequest} style={styles.actionBtn}>
//           <Icon name="clipboard-text-outline" size={18} color={C.white} />
//           <Text style={styles.actionBtnText}>View request details</Text>
//           <Icon name="chevron-right" size={18} color={C.white} />
//         </PressScale>
//       ) : null}

//       {/* Expand notification */}
//       <Pressable onPress={handleToggle} style={styles.seeMoreRow}>
//         <Text style={styles.seeMoreText}>
//           {expanded ? 'Show less' : 'See more'}
//         </Text>

//         <Icon
//           name={expanded ? 'chevron-up' : 'chevron-down'}
//           size={16}
//           color={C.primary}
//         />
//       </Pressable>

//       {/* Expanded notification content */}
//       {expanded && (
//         <View style={styles.expandedSection}>
//           <Text style={styles.cardBody}>{item.body}</Text>

//           {/* Route details */}
//           {origin && destination && (
//             <View style={styles.routeBox}>
//               <View style={styles.routeHeader}>
//                 <Icon name="map-marker-path" size={16} color={C.primary} />
//                 <Text style={styles.routeHeaderTitle}>Route Details</Text>
//               </View>

//               <View style={styles.stopRow}>
//                 <View style={styles.dotFrom} />
//                 <Text style={styles.stopText} numberOfLines={1}>
//                   {origin}
//                 </Text>
//               </View>

//               <View style={styles.timelineLine} />

//               <View style={styles.stopRow}>
//                 <Icon name="map-marker" size={16} color={C.primary} />
//                 <Text style={styles.stopText} numberOfLines={1}>
//                   {destination}
//                 </Text>
//               </View>
//             </View>
//           )}

//           {/* Ride details navigation */}
//           {rideId ? (
//             <View style={styles.footerRow}>
//               <PressScale
//                 onPress={() => {
//                   if (typeof onNavigateDetails === 'function') {
//                     onNavigateDetails(rideId);
//                   }
//                 }}
//                 style={styles.actionBtnOutline}
//               >
//                 <Text style={styles.actionBtnOutlineText}>
//                   View Ride Details
//                 </Text>
//                 <Icon name="arrow-right" size={15} color={C.primary} />
//               </PressScale>
//             </View>
//           ) : null}
//         </View>
//       )}
//     </View>
//   );
// }

// const MemoNotificationCard = memo(NotificationCard);

// /* =======================================================
//    MAIN NOTIFICATION SCREEN
// ======================================================= */

// export default function NotificationScreen() {
//   const insets = useSafeAreaInsets();
//   const router = useRouter();

//   const [filterMode, setFilterMode] = useState('all');

//   const {
//     notifications,
//     unreadCount,
//     loading,
//     refreshing,
//     refresh,
//     markAsRead,
//     markAllAsRead,
//   } = useNotifications(12000);

//   // Filter notifications.
//   const displayedList = useMemo(() => {
//     if (filterMode === 'unread') {
//       return notifications.filter((notification) => !notification.readAt);
//     }

//     return notifications;
//   }, [notifications, filterMode]);

//   // Navigate to ride details.
//   const handleNavigateRide = useCallback(
//     (rideId) => {
//       router.push({
//         pathname: '/ride-details',
//         params: {
//           rideId: String(rideId),
//         },
//       });
//     },
//     [router]
//   );

//   // Navigate to the driver's request details (only the bookingId is needed;
//   // RequestDetailsScreen fetches the rest itself).
//   const handleNavigateRequest = useCallback(
//     (bookingId) => {
//       if (!bookingId) {
//         console.warn('Cannot open request: bookingId is missing.');
//         return;
//       }

//       router.push({
//         pathname: '/(booking)/RequestDetailsScreen',
//         params: {
//           bookingId: String(bookingId),
//         },
//       });
//     },
//     [router]
//   );

//   // Mark all notifications as read.
//   const handleMarkAllAsRead = useCallback(async () => {
//     try {
//       await markAllAsRead();
//     } catch (err) {
//       console.error(
//         'Unable to mark all notifications as read:',
//         err.response?.data || err.message
//       );
//     }
//   }, [markAllAsRead]);

//   /* =====================================================
//      HEADER
//   ===================================================== */

//   const renderHeader = (
//     <View style={styles.header}>
//       <View style={styles.headerTopBar}>
//         <View style={styles.headerTitleRow}>
//           <Text style={styles.screenHeading}>Notifications</Text>

//           {unreadCount > 0 && (
//             <View style={styles.headerBadge}>
//               <Text style={styles.headerBadgeText}>{unreadCount}</Text>
//             </View>
//           )}
//         </View>

//         {unreadCount > 0 && (
//           <PressScale onPress={handleMarkAllAsRead} style={styles.markAllBtn}>
//             <Icon name="check-all" size={16} color={C.primary} />
//             <Text style={styles.markAllText}>Mark all read</Text>
//           </PressScale>
//         )}
//       </View>

//       {/* Filter tabs */}
//       <View style={styles.tabsWrap}>
//         <Pressable
//           onPress={() => setFilterMode('all')}
//           style={[styles.tab, filterMode === 'all' && styles.tabActive]}
//         >
//           <Text
//             style={[
//               styles.tabText,
//               filterMode === 'all' && styles.tabTextActive,
//             ]}
//           >
//             All ({notifications.length})
//           </Text>
//         </Pressable>

//         <Pressable
//           onPress={() => setFilterMode('unread')}
//           style={[styles.tab, filterMode === 'unread' && styles.tabActive]}
//         >
//           <Text
//             style={[
//               styles.tabText,
//               filterMode === 'unread' && styles.tabTextActive,
//             ]}
//           >
//             Unread ({unreadCount})
//           </Text>
//         </Pressable>
//       </View>
//     </View>
//   );

//   /* =====================================================
//      SCREEN UI
//   ===================================================== */

//   return (
//     <LinearGradient
//       colors={[C.background, C.gradientEnd]}
//       style={styles.container}
//     >
//       {/* Background decoration */}
//       <View pointerEvents="none" style={styles.glowA} />
//       <View pointerEvents="none" style={styles.glowB} />

//       <SafeAreaView style={styles.container}>
//         <FlatList
//           data={displayedList}
//           keyExtractor={(item) => item._id}
//           renderItem={({ item }) => (
//             <MemoNotificationCard
//               item={item}
//               onMarkAsRead={markAsRead}
//               onNavigateDetails={handleNavigateRide}
//               onNavigateRequest={handleNavigateRequest}
//             />
//           )}
//           ListHeaderComponent={renderHeader}
//           contentContainerStyle={[
//             styles.listContent,
//             {
//               paddingBottom: insets.bottom + 110,
//             },
//           ]}
//           refreshControl={
//             <RefreshControl
//               refreshing={refreshing}
//               onRefresh={refresh}
//               tintColor={C.primary}
//               colors={[C.primary]}
//             />
//           }
//           showsVerticalScrollIndicator={false}
//           ListEmptyComponent={
//             loading ? (
//               <ActivityIndicator
//                 size="large"
//                 color={C.primary}
//                 style={{
//                   marginTop: 40,
//                 }}
//               />
//             ) : (
//               <View style={styles.emptyWrap}>
//                 <View style={styles.emptyIconCircle}>
//                   <Icon name="bell-off-outline" size={40} color={C.primary} />
//                 </View>

//                 <Text style={styles.emptyHeading}>No notifications</Text>

//                 <Text style={styles.emptySubheading}>
//                   You're all caught up! You'll receive updates here when rides
//                   are published or booked.
//                 </Text>
//               </View>
//             )
//           }
//         />
//       </SafeAreaView>
//     </LinearGradient>
//   );
// }

// /* =======================================================
//    STYLES
// ======================================================= */

// const styles = StyleSheet.create({
//   container: { flex: 1 },

//   glowA: {
//     position: 'absolute',
//     top: -80,
//     right: -70,
//     width: 220,
//     height: 220,
//     borderRadius: 110,
//     backgroundColor: withAlpha(C.accent, 0.25),
//   },
//   glowB: {
//     position: 'absolute',
//     top: 300,
//     left: -90,
//     width: 200,
//     height: 200,
//     borderRadius: 100,
//     backgroundColor: withAlpha(C.primary, 0.08),
//   },

//   listContent: {
//     width: '100%',
//     maxWidth: MAX_W,
//     alignSelf: 'center',
//     paddingHorizontal: SP.lg,
//     paddingTop: SP.lg,
//   },

//   /* Header */
//   header: { marginBottom: SP.lg },
//   headerTopBar: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'space-between',
//   },
//   headerTitleRow: { flexDirection: 'row', alignItems: 'center' },
//   screenHeading: { fontSize: 23, fontWeight: '800', color: C.secondary },
//   headerBadge: {
//     minWidth: 28,
//     height: 28,
//     borderRadius: 14,
//     paddingHorizontal: SP.sm,
//     backgroundColor: C.primary,
//     alignItems: 'center',
//     justifyContent: 'center',
//     marginLeft: SP.sm,
//   },
//   headerBadgeText: { color: C.white, fontSize: 13, fontWeight: '800' },
//   markAllBtn: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     backgroundColor: C.tint,
//     borderRadius: R.pill,
//     paddingHorizontal: SP.md,
//     height: 34,
//   },
//   markAllText: {
//     color: C.primary,
//     fontSize: 13,
//     fontWeight: '800',
//     marginLeft: SP.xs,
//   },

//   tabsWrap: {
//     flexDirection: 'row',
//     backgroundColor: C.surface,
//     borderRadius: R.pill,
//     padding: SP.xs,
//     marginTop: SP.lg,
//     borderWidth: 1,
//     borderColor: C.borderSubtle,
//   },
//   tab: {
//     flex: 1,
//     height: 38,
//     borderRadius: R.pill,
//     alignItems: 'center',
//     justifyContent: 'center',
//   },
//   tabActive: { backgroundColor: C.primary },
//   tabText: { fontSize: 13, fontWeight: '700', color: C.textSecondary },
//   tabTextActive: { color: C.white },

//   /* Card */
//   card: {
//     backgroundColor: C.surface,
//     borderRadius: R.xl,
//     padding: SP.lg,
//     marginBottom: SP.md,
//     borderWidth: 1,
//     borderColor: C.borderSubtle,
//     ...SHADOW,
//   },
//   cardUnread: {
//     borderColor: C.primary,
//     borderWidth: 1.5,
//   },
//   cardHeader: { flexDirection: 'row', alignItems: 'center' },
//   iconBox: {
//     width: 44,
//     height: 44,
//     borderRadius: R.sm,
//     alignItems: 'center',
//     justifyContent: 'center',
//     marginRight: SP.md,
//   },
//   headerInfo: { flex: 1 },
//   pillRow: { flexDirection: 'row', alignItems: 'center' },
//   pill: {
//     paddingHorizontal: SP.md,
//     height: 26,
//     borderRadius: R.pill,
//     justifyContent: 'center',
//     marginRight: SP.sm,
//   },
//   pillText: { fontSize: 12, fontWeight: '800' },
//   newBadge: {
//     backgroundColor: C.primary,
//     borderRadius: R.pill,
//     paddingHorizontal: SP.sm,
//     height: 20,
//     justifyContent: 'center',
//   },
//   newBadgeText: {
//     color: C.white,
//     fontSize: 10,
//     fontWeight: '800',
//     letterSpacing: 0.6,
//   },
//   timeText: {
//     fontSize: 12,
//     fontWeight: '600',
//     color: C.textMuted,
//     marginTop: SP.xs,
//   },

//   cardTitle: {
//     fontSize: 15,
//     fontWeight: '600',
//     color: C.text,
//     marginTop: SP.md,
//   },
//   cardTitleUnread: { fontWeight: '800' },

//   /* Buttons */
//   actionBtn: {
//     marginTop: SP.md,
//     height: 46,
//     borderRadius: R.md,
//     backgroundColor: C.primary,
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'center',
//   },
//   actionBtnText: {
//     color: C.white,
//     fontSize: 15,
//     fontWeight: '800',
//     marginHorizontal: SP.sm,
//   },
//   actionBtnOutline: {
//     height: 44,
//     borderRadius: R.md,
//     borderWidth: 1.5,
//     borderColor: C.primary,
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'center',
//   },
//   actionBtnOutlineText: {
//     color: C.primary,
//     fontSize: 14,
//     fontWeight: '800',
//     marginRight: SP.sm,
//   },

//   seeMoreRow: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     alignSelf: 'flex-start',
//     marginTop: SP.md,
//   },
//   seeMoreText: {
//     color: C.primary,
//     fontSize: 13,
//     fontWeight: '800',
//     marginRight: SP.xs,
//   },

//   /* Expanded */
//   expandedSection: {
//     marginTop: SP.md,
//     paddingTop: SP.md,
//     borderTopWidth: 1,
//     borderTopColor: C.borderSubtle,
//   },
//   cardBody: { fontSize: 14, color: C.textSecondary, lineHeight: 20 },
//   routeBox: {
//     marginTop: SP.md,
//     backgroundColor: C.background,
//     borderRadius: R.md,
//     padding: SP.md,
//   },
//   routeHeader: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginBottom: SP.sm,
//   },
//   routeHeaderTitle: {
//     color: C.secondary,
//     fontSize: 13,
//     fontWeight: '800',
//     marginLeft: SP.sm,
//   },
//   stopRow: { flexDirection: 'row', alignItems: 'center', minHeight: 22 },
//   dotFrom: {
//     width: 12,
//     height: 12,
//     borderRadius: 6,
//     borderWidth: 3,
//     borderColor: C.primary,
//     backgroundColor: C.surface,
//     marginHorizontal: 2,
//   },
//   stopText: {
//     flex: 1,
//     color: C.text,
//     fontSize: 14,
//     fontWeight: '700',
//     marginLeft: SP.sm,
//   },
//   timelineLine: {
//     width: 2,
//     height: 14,
//     backgroundColor: C.line,
//     marginLeft: 7,
//     marginVertical: 2,
//   },
//   footerRow: { marginTop: SP.md },

//   /* Empty */
//   emptyWrap: {
//     alignItems: 'center',
//     paddingHorizontal: SP.xxl,
//     paddingTop: 48,
//   },
//   emptyIconCircle: {
//     width: 84,
//     height: 84,
//     borderRadius: 42,
//     backgroundColor: C.tint,
//     alignItems: 'center',
//     justifyContent: 'center',
//   },
//   emptyHeading: {
//     fontSize: 18,
//     fontWeight: '800',
//     color: C.secondary,
//     marginTop: SP.lg,
//   },
//   emptySubheading: {
//     fontSize: 14,
//     color: C.textSecondary,
//     textAlign: 'center',
//     marginTop: SP.sm,
//   },
// });


