// components/booking/bookingUi.jsx
// Shared look & feel for the booking screens (same tokens as the Results screen).
// Every color comes from theme/colors.js.

import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { dashboardColors as C } from '../../theme/colors';

export const R = { sm: 12, md: 16, lg: 24, xl: 28, pill: 999 };
export const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
export const MAX_W = 560;

export const SHADOW = Platform.select({
  ios: {
    shadowColor: C.primary,
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  android: { elevation: 1, shadowColor: C.primary },
  default: {},
});

// '#5B4BDB' + 0.3 -> 'rgba(91, 75, 219, 0.3)'
export function withAlpha(hex, alpha) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/* ---------- Press animation (same as Results screen) ---------- */
export function PressScale({ onPress, disabled, style, children, label, role = 'button' }) {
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
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/* ---------- Loading skeleton pieces ---------- */
export function SkelBox({ width, height, radius = 8, strong = false, style }) {
  return (
    <View
      style={[
        { width, height, borderRadius: radius, backgroundColor: strong ? C.line : C.border },
        style,
      ]}
    />
  );
}

// A white card with a purple shimmer that sweeps across it.
export function ShimmerCard({ children, style }) {
  const sweep = useRef(new Animated.Value(0)).current;
  const [cardWidth, setCardWidth] = useState(0);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(sweep, {
        toValue: 1,
        duration: 1300,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [sweep]);

  const bandWidth = Math.max(cardWidth * 0.6, 120);
  const translateX = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-bandWidth, cardWidth + bandWidth],
  });

  return (
    <View
      style={[skel.card, style]}
      onLayout={(e) => setCardWidth(e.nativeEvent.layout.width)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {children}
      <Animated.View
        pointerEvents="none"
        style={[skel.sweep, { width: bandWidth, transform: [{ translateX }, { skewX: '-18deg' }] }]}
      >
        <LinearGradient
          colors={[withAlpha(C.primary, 0), withAlpha(C.primary, 0.28), withAlpha(C.primary, 0)]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

// Same shape as <RequestCard />
export function RequestCardSkeleton() {
  return (
    <ShimmerCard>
      <View style={skel.row}>
        <SkelBox width={92} height={26} radius={13} strong />
        <View style={{ flex: 1 }} />
        <SkelBox width={64} height={12} radius={5} />
      </View>

      <View style={{ marginTop: SP.xl }}>
        <View style={skel.row}>
          <SkelBox width={16} height={16} radius={8} strong />
          <View style={{ marginLeft: SP.md, flex: 1 }}>
            <SkelBox width={44} height={9} radius={4} />
            <SkelBox width="55%" height={16} radius={6} style={{ marginTop: 6 }} />
          </View>
        </View>
        <View style={[skel.row, { marginTop: SP.lg }]}>
          <SkelBox width={16} height={16} radius={8} strong />
          <View style={{ marginLeft: SP.md, flex: 1 }}>
            <SkelBox width={56} height={9} radius={4} />
            <SkelBox width="68%" height={16} radius={6} style={{ marginTop: 6 }} />
          </View>
        </View>
      </View>

      <View style={[skel.row, { marginTop: SP.lg }]}>
        <SkelBox width={84} height={30} radius={15} style={{ marginRight: SP.sm }} />
        <SkelBox width={96} height={30} radius={15} />
      </View>

      <SkelBox width="100%" height={46} radius={R.md} strong style={{ marginTop: SP.lg }} />
    </ShimmerCard>
  );
}

const skel = StyleSheet.create({
  card: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    padding: SP.lg,
    marginBottom: SP.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: C.borderSubtle,
    ...SHADOW,
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  sweep: { position: 'absolute', top: 0, bottom: 0, left: 0 },
});