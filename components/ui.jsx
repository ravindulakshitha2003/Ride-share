import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { colors as C } from '../theme/colors';

export const R = { sm: 12, md: 16, lg: 24, xl: 28, pill: 999 };
export const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
export const MAX_W = 560;

export const SHADOW = Platform.select({
  ios: {
    shadowColor: C.primary,
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
  },
  android: { elevation: 6, shadowColor: C.primary },
  default: {},
});

export function withAlpha(hex, alpha) {
  const digits = hex.replace(/^#/, '');
  const expanded = digits.length === 3
    ? digits.replace(/./g, (digit) => digit + digit)
    : digits;
  const color = Number.parseInt(expanded, 16);
  return `rgba(${(color >> 16) & 255}, ${(color >> 8) & 255}, ${color & 255}, ${alpha})`;
}

export function PressScale({
  children,
  disabled = false,
  label,
  role = 'button',
  state,
  style,
  onPressIn,
  onPressOut,
  ...pressableProps
}) {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (disabled) scale.setValue(1);
    return () => scale.stopAnimation();
  }, [disabled, scale]);

  function animateTo(toValue) {
    Animated.spring(scale, {
      toValue,
      useNativeDriver: Platform.OS !== 'web',
      speed: 40,
      bounciness: 4,
    }).start();
  }

  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ ...state, disabled }}
      {...pressableProps}
      disabled={disabled}
      onPressIn={(event) => {
        animateTo(0.97);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        animateTo(1);
        onPressOut?.(event);
      }}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

export function SkelBox({ width, height, radius = 8, strong = false, color, style }) {
  return (
    <View
      style={[
        { width, height, borderRadius: radius, backgroundColor: color ?? (strong ? C.line : C.border) },
        style,
      ]}
    />
  );
}

export function ShimmerCard({ children, style, highlightColor = C.primary }) {
  const sweep = useRef(new Animated.Value(0)).current;
  const [cardWidth, setCardWidth] = useState(0);
  const hasMeasured = cardWidth > 0;

  useEffect(() => {
    if (!hasMeasured) return;

    const loop = Animated.loop(Animated.timing(sweep, {
      toValue: 1,
      duration: 1300,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    }));
    loop.start();
    return () => loop.stop();
  }, [hasMeasured, sweep]);

  const bandWidth = Math.max(cardWidth * 0.6, 120);
  const clearHighlight = withAlpha(highlightColor, 0);
  const translateX = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-bandWidth, cardWidth + bandWidth],
  });

  return (
    <View
      style={[styles.card, style]}
      onLayout={(event) => setCardWidth(event.nativeEvent.layout.width)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {children}
      {hasMeasured && (
        <Animated.View
          pointerEvents="none"
          style={[styles.sweep, { width: bandWidth, transform: [{ translateX }, { skewX: '-18deg' }] }]}
        >
          <LinearGradient
            colors={[clearHighlight, withAlpha(highlightColor, 0.18), clearHighlight]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.surface,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.borderSubtle,
    marginBottom: SP.lg,
    padding: SP.lg,
    overflow: 'hidden',
    ...SHADOW,
  },
  sweep: { position: 'absolute', top: 0, bottom: 0, left: 0 },
});
