import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import {
  ArrowRight, Ban, Cigarette, CigaretteOff, CircleQuestionMark, ClipboardList,
  LocateFixed, Luggage, MapPin, Music2, PawPrint, TicketCheck, Utensils,
} from 'lucide-react-native';
import Animated, {
  cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import {
  useFonts, Outfit_400Regular, Outfit_600SemiBold,
  Outfit_700Bold, Outfit_800ExtraBold,
} from '@expo-google-fonts/outfit';
import { PressScale, withAlpha } from '../ui';
import { dashboardColors, freshMobility } from '../../theme/colors';

export const C = {
  ...dashboardColors,
  primary: '#167D8D', accent: '#FFB45B',
  background: '#FFFFFF', surface: '#FFFFFF', secondary: '#F1F3F5', subtleSurface: '#F1F3F5',
  border: '#E5E7EB', textPrimary: '#202D32', textSecondary: '#52636A',
  danger: '#DC3545', dangerSurface: '#FDE9E7', disabled: '#CBD5D8',
  accentForeground: freshMobility.warningForeground,
};

/* ---------- Font ---------- */
const FAMILY = {
  400: 'Outfit_400Regular', 600: 'Outfit_600SemiBold',
  700: 'Outfit_700Bold', 800: 'Outfit_800ExtraBold',
};

export function useAppFonts() {
  const [loaded, error] = useFonts({
    Outfit_400Regular, Outfit_600SemiBold,
    Outfit_700Bold, Outfit_800ExtraBold,
  });
  return loaded || Boolean(error);
}

export function withFont(styles) {
  return Object.fromEntries(Object.entries(styles).map(([key, style]) => {
    if (!style.fontSize && !style.fontWeight) return [key, style];
    const { fontWeight = '400', ...rest } = style;
    if (rest.fontSize > 12) rest.fontSize = Math.max(12, Math.round(rest.fontSize * 0.86));
    return [key, { ...rest, fontFamily: FAMILY[fontWeight] }];
  }));
}

/* ---------- Background, header, animation, swap ---------- */
// Keep the two background circles behind content and out of the accessibility tree.
export function BackgroundCircles() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none"
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    >
      <View style={[s.circle, { top: -90, right: -60, backgroundColor: C.accent, opacity: 0.8 }]} />
      <View style={[s.circle, { top: '69%', left: -120, backgroundColor: C.primary, opacity: 0.8 }]} />
    </View>
  );
}

export function HeaderBand({ title, subtitle, right, children }) {
  return (
    <LinearGradient colors={[C.primary, '#0F4F6E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.band}>
      <View style={s.row}>
        <View style={s.grow}>
          <Text style={s.bandTitle} accessibilityRole="header">{title}</Text>
          <Text style={s.bandSub} accessibilityLiveRegion="polite">{subtitle}</Text>
        </View>
        {right}
      </View>
      {children}
    </LinearGradient>
  );
}

export function Road() {
  const [width, setWidth] = useState(0);
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!reduced) progress.value = withRepeat(withTiming(1, { duration: 4000 }), -1, true);
    return () => cancelAnimation(progress);
  }, [reduced, progress]);

  const carStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * Math.max(0, width - 26) }],
  }));

  return (
    <View style={s.road} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[s.car, carStyle]}>
        <Icon name="car-side" size={26} color={C.accent} />
      </Animated.View>
    </View>
  );
}

export function SwapButton({ onPress }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Swap origin and destination"
      onPress={onPress} style={s.swap}>
      <Icon name="swap-vertical" size={22} color={C.textPrimary} />
    </Pressable>
  );
}

/* ---------- Ride card ---------- */
const PREFS = [
  ['food', 'Food', Utensils], ['pets', 'Pets', PawPrint], ['music', 'Music', Music2],
  ['smoking', 'Smoking', Cigarette, CigaretteOff], ['luggage', 'Luggage', Luggage],
];
const ANSWERS = {
  allowed: ['Allowed', C.successForeground],
  ask_first: ['Ask first', C.accentForeground, CircleQuestionMark],
  not_allowed: ['Not allowed', C.dangerForeground, Ban],
};

function money(value, currency) {
  if (!Number.isFinite(Number(value))) return '-';
  return `${currency} ${String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

function distance(m) {
  if (m === null || m === undefined || !Number.isFinite(Number(m))) return '';
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Render a decorative outline glyph in its semantic color.
function ResultIcon({ glyph: Glyph, color = C.primary, size = 16 }) {
  return (
    <View style={s.resultIcon} pointerEvents="none"
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    >
      <Glyph size={size} color={color} strokeWidth={1.75} />
    </View>
  );
}

// Present each activity count with its icon and readable label.
function ActivityCount({ glyph, label, color }) {
  return (
    <View style={s.activityItem}>
      <ResultIcon glyph={glyph} color={color} size={15} />
      <Text style={s.activityText}>{label}</Text>
    </View>
  );
}

// Render the available journey details on a borderless, near-white wash.
export function RideCard({ ride, onPress, isNavigating, navigationPending }) {
  const seats = ride.seatsFree;
  const seatText = !Number.isFinite(seats) ? '' : seats <= 0 ? 'Full' : `${plural(seats, 'seat')} left`;
  const price = money(ride.pricePerSeat, ride.currency);
  const stops = ride.intermediateStops.length;
  const stopText = stops ? plural(stops, 'stop') : 'Direct';
  const trip = distance(ride.rideDistanceMeters);
  const pickup = distance(ride.pickupDistanceMeters);
  const driver = ride.driverName || 'Driver';
  const prefs = PREFS.map(([key, label, icon, restrictedIcon]) => {
    const value = ride.ridePreferences?.[key];
    if (!value) return null;
    const answer = key === 'luggage'
      ? [String(value).replace(/_/g, ' '), C.textSecondary]
      : ANSWERS[value];
    if (!answer) return null;
    const [description, color, statusIcon] = answer;
    // Use a dedicated prohibition glyph when the preference provides one.
    const prohibitionGlyph = value === 'not_allowed' ? restrictedIcon : undefined;
    return {
      key, label, description, color,
      icon: prohibitionGlyph ?? icon,
      statusIcon: prohibitionGlyph ? undefined : statusIcon,
    };
  }).filter(Boolean);
  const requestCount = plural(ride.requestCount, 'request');
  const bookingCount = plural(ride.bookingCount, 'booking');
  const spoken = [
    `${ride.from} to ${ride.to}`, `Departs ${ride.departureTime}`, `${price} per seat`,
    trip, `Driver: ${driver}`, seatText, pickup && `Pickup ${pickup}`, stopText,
    ...prefs.map((p) => `${p.label}: ${p.description}`), requestCount, bookingCount,
  ].filter(Boolean).join(', ');

  return (
    <PressScale label={spoken} accessibilityHint="Opens ride details" disabled={navigationPending}
      state={{ busy: isNavigating }} onPress={onPress} style={s.outer}>
      <LinearGradient
        colors={[withAlpha(C.primary, 0.10), C.surface, withAlpha(C.accent, 0.19)]}
        locations={[0, 0.48, 1]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.card}
      >
        <View style={s.row}>
          <View style={s.grow}>
            <Text style={s.time}>{ride.departureTime}</Text>
            <Text style={s.small}>Departs</Text>
          </View>
          <View style={s.fare}>
            <Text style={s.price}>{price}</Text>
            <Text style={s.fareNote}>per seat</Text>
          </View>
        </View>

        <View style={s.journey}>
          <View style={s.row}>
            <ResultIcon glyph={LocateFixed} />
            <Text style={s.place}>{ride.from}</Text>
          </View>
          <View style={s.row}>
            <ResultIcon glyph={MapPin} color={C.accentForeground} />
            <Text style={s.place}>{ride.to}</Text>
          </View>
        </View>

        <View style={s.dataPanel}>
          <View style={s.detailRow}>
            {trip ? <Text style={[s.detailChip, s.tripChip]}>{trip} ride</Text> : null}
            {pickup ? <Text style={[s.detailChip, s.pickupChip]}>{pickup} pickup walk</Text> : null}
            <Text style={s.detailChip}>{stopText}</Text>
          </View>

          <View style={s.row}>
            <Text style={s.place}>{driver}</Text>
            {seatText ? <Text style={[s.seats, seats <= 0 && s.full]}>{seatText}</Text> : null}
          </View>

          {prefs.length > 0 && (
            <View style={s.prefs}>
              {/* Use small symbols for conditions and restrictions without visible words. */}
              {prefs.map(({ key, icon, color, statusIcon: StatusIcon }) => (
                <View key={key} style={[s.pref, { borderColor: color }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <ResultIcon glyph={icon} color={color} size={17} />
                  {StatusIcon && (
                    <View style={s.preferenceStatus}>
                      <StatusIcon size={10} color={color} strokeWidth={2} />
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}

          <View style={s.activityRow}>
            <ActivityCount glyph={ClipboardList} label={requestCount} color={C.primary} />
            <View style={s.activityDivider} />
            <ActivityCount glyph={TicketCheck} label={bookingCount} color={C.successForeground} />
          </View>
        </View>
        <View style={[s.button, navigationPending && s.buttonDisabled]}>
          <Text style={[s.buttonText, navigationPending && s.buttonTextDisabled]}>
            {isNavigating ? 'Opening ride details...' : 'View details'}
          </Text>
          {isNavigating
            ? <ActivityIndicator size="small" color={C.textPrimary} />
            : <ResultIcon glyph={ArrowRight} color={navigationPending ? C.textPrimary : C.surface} />}
        </View>
      </LinearGradient>
    </PressScale>
  );
}

const s = StyleSheet.create(withFont({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grow: { flex: 1, minWidth: 0 },
  circle: { position: 'absolute', width: 180, height: 180, borderRadius: 90 },
  band: { borderRadius: 18, padding: 14, marginBottom: 12, gap: 8 },
  bandTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  bandSub: { color: '#FFFFFF', fontSize: 13 },
  road: { height: 26, borderBottomWidth: 2, borderColor: C.accent },
  car: { position: 'absolute', left: 0, bottom: -3 },
  swap: {
    width: 44, height: 44, borderRadius: 22, marginVertical: -8, marginRight: 16, alignSelf: 'flex-end',
    zIndex: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accent,
    borderWidth: 3, borderColor: '#FFFFFF',
  },
  outer: {
    marginBottom: 16, borderRadius: 20, backgroundColor: C.surface,
    shadowColor: C.textPrimary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08,
    shadowRadius: 9, elevation: 2,
  },
  card: { borderRadius: 20, padding: 16, gap: 12, overflow: 'hidden' },
  journey: { gap: 4 },
  resultIcon: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  dataPanel: {
    padding: 12, gap: 10, borderRadius: 14,
    backgroundColor: withAlpha(C.primary, 0.09),
  },
  detailRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  detailChip: {
    color: C.textSecondary, backgroundColor: C.surface, fontSize: 12, fontWeight: '600',
    borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, overflow: 'hidden', flexShrink: 1,
  },
  tripChip: { color: C.primaryDark, backgroundColor: withAlpha(C.primary, 0.10) },
  pickupChip: { color: C.accentForeground, backgroundColor: withAlpha(C.accent, 0.22) },
  activityRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: withAlpha(C.primary, 0.32),
  },
  activityItem: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  activityDivider: { alignSelf: 'stretch', width: StyleSheet.hairlineWidth, backgroundColor: withAlpha(C.primary, 0.32) },
  activityText: { color: C.textPrimary, fontSize: 12, fontWeight: '600', flexShrink: 1 },
  time: { color: C.primary, fontSize: 22, fontWeight: '800' },
  fare: { backgroundColor: withAlpha(C.accent, 0.34), borderRadius: 12, paddingVertical: 6, paddingHorizontal: 10, alignItems: 'flex-end', maxWidth: '55%' },
  price: { color: C.textPrimary, fontSize: 18, fontWeight: '800' },
  fareNote: { color: C.textPrimary, fontSize: 11 },
  place: { flex: 1, color: C.textPrimary, fontSize: 15, fontWeight: '700' },
  small: { color: C.textSecondary, fontSize: 12, flexShrink: 1 },
  seats: {
    color: C.textPrimary, fontSize: 13, fontWeight: '600', overflow: 'hidden',
    backgroundColor: withAlpha(C.accent, 0.34), borderRadius: 12, paddingVertical: 4, paddingHorizontal: 10,
    flexShrink: 1,
  },
  full: { color: C.dangerForeground, backgroundColor: withAlpha(C.danger, 0.12) },
  prefs: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 8 },
  pref: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  preferenceStatus: { position: 'absolute', right: 0, bottom: 0, backgroundColor: C.surface, borderRadius: 5 },
  button: {
    minHeight: 48, borderRadius: 12, flexDirection: 'row', gap: 8,
    alignItems: 'center', justifyContent: 'center', backgroundColor: C.primary,
  },
  buttonText: { color: C.surface, fontSize: 15, fontWeight: '700', flexShrink: 1 },
  buttonDisabled: { backgroundColor: C.disabled },
  buttonTextDisabled: { color: C.textPrimary },
}));