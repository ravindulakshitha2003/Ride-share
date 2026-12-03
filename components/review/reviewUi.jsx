// components/review/reviewUi.jsx
// =============================================================================
// Shared look & feel for the Ratings & Reviews pages ("RouteMate" design).
// Re-uses the tokens, press animation and skeleton pieces from
// components/booking/bookingUi.jsx so every part of the app looks the same.
// Every color comes from theme/colors.js (C.*). No hex values here.
// =============================================================================

import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';

import { colors as C } from '../../theme/colors';
import { MAX_W, PressScale, R, SHADOW, SP, withAlpha } from '../booking/bookingUi';
import { normalizeRole, roleIcon, roleLabel } from '../../utils/reviewFormat';

// Re-export so review screens import everything from one file.
export { MAX_W, PressScale, R, SHADOW, SkelBox, ShimmerCard, SP, withAlpha } from '../booking/bookingUi';

/* -------------------------------------------------------------------------- */
/* Chip tones (background + foreground) used by chips, badges and icon tiles  */
/* -------------------------------------------------------------------------- */
export const TONES = {
  violet: { bg: C.tint, fg: C.primary },
  green: { bg: C.successSoft, fg: C.success },
  amber: { bg: C.warningSoft, fg: C.amber },
  grey: { bg: C.greySoft, fg: C.grey },
  info: { bg: C.infoSoft, fg: C.info },
  danger: { bg: C.dangerSoft, fg: C.danger },
};

/** Color tone for a rating: 4-5 good, 3 okay, 1-2 bad. */
export function ratingTone(rating) {
  if (rating >= 4) return TONES.green;
  if (rating === 3) return TONES.amber;
  return TONES.danger;
}

/* -------------------------------------------------------------------------- */
/* Page shell: gradient background + two soft decor circles                   */
/* -------------------------------------------------------------------------- */
export function PageShell({ children }) {
  return (
    <LinearGradient colors={[C.background, C.gradientEnd]} style={ui.flex}>
      <View pointerEvents="none" style={[ui.glow, ui.glowA]} />
      <View pointerEvents="none" style={[ui.glow, ui.glowB]} />
      {children}
    </LinearGradient>
  );
}

/* -------------------------------------------------------------------------- */
/* List page header: icon tile + title/subtitle + optional count badge        */
/* -------------------------------------------------------------------------- */
export function PageHeader({ icon, title, subtitle, count }) {
  return (
    <View style={ui.headerRow}>
      <View style={ui.headerTile}>
        <Icon name={icon} size={26} color={C.primary} />
      </View>
      <View style={ui.flex}>
        <Text style={ui.title} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={ui.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        )}
      </View>
      {typeof count === 'number' && count > 0 && (
        <View style={ui.countBadge} accessibilityLabel={`${count} reviews`}>
          <Text style={ui.countText}>{count > 99 ? '99+' : count}</Text>
        </View>
      )}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* "Loading reviews..." pill shown above skeleton cards                       */
/* -------------------------------------------------------------------------- */
export function LoadingPill({ text = 'Loading...' }) {
  return (
    <View style={ui.loadingPill} accessibilityRole="progressbar" accessibilityLabel={text}>
      <ActivityIndicator size="small" color={C.primary} />
      <Text style={ui.loadingText}>{text}</Text>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Empty / error state (centered icon circle + title + message [+ button])    */
/* -------------------------------------------------------------------------- */
export function StateView({ type = 'empty', icon, title, message, actionLabel, actionIcon, onAction }) {
  const isError = type === 'error';
  return (
    <View style={ui.state}>
      <View style={[ui.stateIcon, { backgroundColor: isError ? C.dangerSoft : C.tint }]}>
        <Icon
          name={icon ?? (isError ? 'alert-circle-outline' : 'star-outline')}
          size={34}
          color={isError ? C.danger : C.primary}
        />
      </View>
      <Text style={[ui.stateTitle, { color: isError ? C.danger : C.secondary }]}>{title}</Text>
      {!!message && <Text style={ui.stateMessage}>{message}</Text>}
      {!!onAction && (
        <PressScale onPress={onAction} style={ui.stateButton} label={actionLabel ?? 'Try again'}>
          <Icon name={actionIcon ?? 'refresh'} size={20} color={C.white} />
          <Text style={ui.stateButtonText}>{actionLabel ?? 'Try again'}</Text>
        </PressScale>
      )}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Soft warning banner (e.g. a background refresh failed)                     */
/* -------------------------------------------------------------------------- */
export function WarningBanner({ message }) {
  if (!message) return null;
  return (
    <View style={ui.warning} accessibilityRole="alert">
      <Icon name="alert-outline" size={16} color={C.amber} />
      <Text style={ui.warningText}>{message}</Text>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Avatar circle with a role icon (no photos/names -> privacy friendly)       */
/* -------------------------------------------------------------------------- */
export function Avatar({ role, size = 44 }) {
  return (
    <View style={[ui.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Icon name={normalizeRole(role) === 'DRIVER' ? 'steering' : 'account'} size={size * 0.5} color={C.white} />
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Read-only stars (supports halves for averages like 4.5)                    */
/* -------------------------------------------------------------------------- */
export function StarRow({ rating = 0, size = 16, color = C.star, style }) {
  const stars = [];
  for (let i = 1; i <= 5; i += 1) {
    let name = 'star-outline';
    if (rating >= i) name = 'star';
    else if (rating >= i - 0.5) name = 'star-half-full';
    stars.push(<Icon key={i} name={name} size={size} color={color} style={{ marginRight: 2 }} />);
  }
  return (
    <View style={[ui.row, style]} accessibilityLabel={`${rating} out of 5 stars`}>
      {stars}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Chip (height 32, pill, icon 16 + 13px bold text)                           */
/* -------------------------------------------------------------------------- */
export function Chip({ icon, label, tone = 'violet', style }) {
  const t = TONES[tone] ?? TONES.violet;
  return (
    <View style={[ui.chip, { backgroundColor: t.bg }, style]}>
      {!!icon && <Icon name={icon} size={16} color={t.fg} />}
      <Text style={[ui.chipText, { color: t.fg, marginLeft: icon ? 5 : 0 }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Chip that says "Driver" or "Passenger" with the matching icon. */
export function RoleChip({ role, style }) {
  return <Chip icon={roleIcon(role)} label={roleLabel(role)} tone="violet" style={style} />;
}

/* -------------------------------------------------------------------------- */
/* Two-stop route timeline (ring dot -> rail -> map marker)                   */
/* -------------------------------------------------------------------------- */
export function RouteTimeline({ from, to, fromLabel = 'Pickup', toLabel = 'Drop-off' }) {
  if (!from && !to) return null;
  return (
    <View style={ui.timeline}>
      <View pointerEvents="none" style={ui.rail} />
      <View style={ui.stop}>
        <View style={ui.stopMarker}>
          <View style={ui.ringDot} />
        </View>
        <View style={ui.flex}>
          <Text style={ui.eyebrow}>{fromLabel}</Text>
          <Text style={ui.place} numberOfLines={1}>
            {from || '—'}
          </Text>
        </View>
      </View>
      <View style={[ui.stop, { marginTop: SP.md }]}>
        <View style={ui.stopMarker}>
          <Icon name="map-marker" size={22} color={C.primary} />
        </View>
        <View style={ui.flex}>
          <Text style={ui.eyebrow}>{toLabel}</Text>
          <Text style={ui.place} numberOfLines={1}>
            {to || '—'}
          </Text>
        </View>
      </View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Small helpers                                                              */
/* -------------------------------------------------------------------------- */
export function SectionTitle({ children, style }) {
  return <Text style={[ui.sectionTitle, style]}>{children}</Text>;
}

// White card container (radius 24, border, shadow).
export function Card({ children, style }) {
  return <View style={[ui.card, style]}>{children}</View>;
}

/* -------------------------------------------------------------------------- */
/* Styles (exported so screens can reuse some, e.g. ui.content)               */
/* -------------------------------------------------------------------------- */
export const ui = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  content: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: SP.lg },

  glow: { position: 'absolute' },
  glowA: {
    top: -80,
    right: -70,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: withAlpha(C.accent, 0.25),
  },
  glowB: {
    top: 320,
    left: -90,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: withAlpha(C.primary, 0.08),
  },

  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: SP.xl },
  headerTile: {
    width: 50,
    height: 50,
    borderRadius: R.md,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SP.md,
    ...SHADOW,
  },
  title: { fontSize: 23, fontWeight: '800', color: C.secondary },
  subtitle: { fontSize: 14, color: C.textSecondary, marginTop: 2 },
  countBadge: {
    minWidth: 34,
    height: 34,
    paddingHorizontal: SP.sm,
    borderRadius: R.pill,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: SP.sm,
  },
  countText: { color: C.white, fontWeight: '800', fontSize: 14 },

  loadingPill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.tint,
    borderRadius: R.pill,
    paddingHorizontal: SP.lg,
    paddingVertical: SP.sm,
    marginBottom: SP.lg,
  },
  loadingText: { marginLeft: SP.sm, fontSize: 13, fontWeight: '800', color: C.primary },

  state: { alignItems: 'center', paddingVertical: SP.xxxl, paddingHorizontal: SP.xl },
  stateIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SP.lg,
  },
  stateTitle: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  stateMessage: {
    fontSize: 14,
    color: C.textSecondary,
    textAlign: 'center',
    marginTop: SP.sm,
    lineHeight: 20,
  },
  stateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    paddingHorizontal: SP.xxl,
    borderRadius: R.md,
    backgroundColor: C.primary,
    marginTop: SP.xl,
  },
  stateButtonText: { color: C.white, fontWeight: '800', fontSize: 15, marginLeft: SP.sm },

  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.warningSoft,
    borderRadius: R.sm,
    paddingHorizontal: SP.md,
    paddingVertical: SP.sm,
    marginBottom: SP.lg,
  },
  warningText: { flex: 1, marginLeft: SP.sm, fontSize: 12, color: C.amber, fontWeight: '700' },

  avatar: { backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },

  chip: {
    height: 32,
    borderRadius: R.pill,
    paddingHorizontal: SP.md,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  chipText: { fontSize: 13, fontWeight: '700' },

  timeline: { position: 'relative' },
  rail: { position: 'absolute', left: 10, top: 14, bottom: 14, width: 2, backgroundColor: C.line },
  stop: { flexDirection: 'row', alignItems: 'center' },
  stopMarker: { width: 22, alignItems: 'center', marginRight: SP.md },
  ringDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: C.primary,
    backgroundColor: C.white,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: C.textMuted,
    textTransform: 'uppercase',
  },
  place: { fontSize: 16, fontWeight: '800', color: C.text, marginTop: 1 },

  sectionTitle: { fontSize: 16, fontWeight: '800', color: C.secondary, marginBottom: SP.md },

  card: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    padding: SP.lg,
    marginBottom: SP.lg,
    borderWidth: 1,
    borderColor: C.borderSubtle,
    ...SHADOW,
  },
});
