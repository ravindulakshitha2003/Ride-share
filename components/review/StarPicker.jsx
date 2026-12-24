// components/review/StarPicker.jsx
// =============================================================================
// Big tappable 1-5 star input with a small "pop" animation and a label
// ("Excellent", "Poor" ...) under it.
// Usage: <StarPicker value={rating} onChange={setRating} disabled={busy} />
// =============================================================================

import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { dashboardColors as C } from '../../theme/colors';
import { RATING_ICONS, RATING_LABELS } from '../../config/reviewConfig';
import { ratingTone, SP } from './reviewUi';

// One star that scales up and back when it becomes selected.
function Star({ index, selected, onPress, disabled, size }) {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!selected) return;
    Animated.sequence([
      Animated.spring(scale, { toValue: 1.25, useNativeDriver: true, speed: 40, bounciness: 10 }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 40, bounciness: 6 }),
    ]).start();
  }, [selected, scale]);

  return (
    <Pressable
      onPress={() => onPress(index)}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`Rate ${index} star${index > 1 ? 's' : ''}`}
      accessibilityState={{ selected, disabled: !!disabled }}
      style={styles.starHit}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <Icon name={selected ? 'star' : 'star-outline'} size={size} color={selected ? C.star : C.line} />
      </Animated.View>
    </Pressable>
  );
}

export default function StarPicker({ value = 0, onChange, disabled, size = 46 }) {
  // Light vibration on tap (ignored on devices/web that do not support it).
  function handlePress(next) {
    Haptics.selectionAsync().catch(() => {});
    onChange?.(next);
  }

  const tone = value ? ratingTone(value) : null;

  return (
    <View style={styles.wrap}>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} index={i} selected={value >= i} onPress={handlePress} disabled={disabled} size={size} />
        ))}
      </View>

      {/* Label under the stars */}
      {value ? (
        <View style={[styles.label, { backgroundColor: tone.bg }]}>
          <Icon name={RATING_ICONS[value]} size={18} color={tone.fg} />
          <Text style={[styles.labelText, { color: tone.fg }]}>{RATING_LABELS[value]}</Text>
        </View>
      ) : (
        <Text style={styles.hint}>Tap a star to rate</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  stars: { flexDirection: 'row', justifyContent: 'center' },
  starHit: { paddingHorizontal: 4 },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 32,
    borderRadius: 999,
    paddingHorizontal: SP.md,
    marginTop: SP.md,
  },
  labelText: { fontSize: 13, fontWeight: '800', marginLeft: 5 },
  hint: { marginTop: SP.md, fontSize: 13, color: C.textMuted, fontWeight: '700', height: 32, lineHeight: 32 },
});
