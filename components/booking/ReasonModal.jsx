// =============================================================================
// ReasonModal - popup asking for an optional reason (used for Reject / Cancel).
//
// Why not Alert.prompt? It only works on iOS. A Modal + TextInput works on
// both Android and iOS.
//
// Props:
//   visible, title, confirmLabel, loading
//   subtitle, quickReasons (optional - defaults are for the driver)
//   onConfirm(reasonText)   onCancel()
// =============================================================================

import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';

import { colors as C, dashboardColors as F } from '../../theme/colors';
import { withAlpha, R, SP } from './bookingUi';

// Default quick-pick reasons (driver). Pass `quickReasons` to override.
const QUICK_REASONS = ['Car is full', 'Pickup point too far', 'Route changed'];

// Collect an optional reason and keep the destructive submit action distinct from dismissal.
export default function ReasonModal({
  appearance,
  visible,
  title,
  confirmLabel,
  loading,
  subtitle = 'Reason (optional) - the passenger will see this.',
  quickReasons = QUICK_REASONS,
  onConfirm,
  onCancel,
}) {
  const [reason, setReason] = useState('');
  const fresh = appearance === 'freshMobility';
  const palette = fresh ? freshPalette : C;
  const styles = fresh ? freshStyles : legacyStyles;

  // Clear the text every time the modal opens.
  useEffect(() => {
    if (visible) setReason('');
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      {/* KeyboardAvoidingView pushes the box up when the keyboard opens */}
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.box}>
          <View style={styles.titleRow}>
            <View style={styles.titleIcon}>
              <Icon name="message-alert-outline" size={22} color={palette.danger} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.subtitle}>{subtitle}</Text>
            </View>
          </View>

          <View style={styles.chips}>
            {quickReasons.map((text) => (
              <Pressable
                key={text}
                onPress={() => setReason(text)}
                accessibilityRole="button"
                accessibilityState={{ selected: reason === text }}
                style={[styles.chip, reason === text && styles.chipSelected]}
              >
                <Text style={[styles.chipText, reason === text && styles.chipTextSelected]}>{text}</Text>
              </Pressable>
            ))}
          </View>

          <TextInput
            accessibilityLabel="Cancellation or rejection reason"
            value={reason}
            onChangeText={setReason}
            placeholder="Type a reason..."
            placeholderTextColor={palette.textMuted}
            maxLength={500} // same limit as the backend validator
            multiline
            style={styles.input}
          />

          <View style={styles.actions}>
            <Pressable onPress={onCancel} disabled={loading} accessibilityRole="button" accessibilityState={{ disabled: !!loading }} style={styles.secondaryBtn}>
              <Text style={styles.secondaryText}>Back</Text>
            </Pressable>
            <Pressable
              onPress={() => onConfirm(reason.trim())}
              disabled={loading}
              accessibilityRole="button"
              accessibilityState={{ disabled: !!loading, busy: !!loading }}
              style={[styles.dangerBtn, loading && styles.disabled]}
            >
              {loading ? (
                <ActivityIndicator color={palette.white} />
              ) : (
                <Text style={styles.dangerText}>{confirmLabel}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// Adapt the fresh theme to the existing dialog's semantic style keys.
const freshPalette = {
  ...C,
  primary: F.primary,
  secondary: F.textPrimary,
  surface: F.surface,
  background: F.secondary,
  border: F.subtleSurface,
  inputBorder: F.primary,
  text: F.textPrimary,
  textMuted: F.textSecondary,
  danger: F.dangerForeground,
  dangerSoft: F.dangerSurface,
  white: F.surface,
};

// Build shared dialog styles for both the legacy and Fresh Mobility consumers.
function createStyles(C) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: withAlpha(C.secondary, 0.55),
      justifyContent: 'center',
      padding: SP.xxl,
    },
    box: { backgroundColor: C.surface, borderRadius: R.lg, padding: SP.xl },
    titleRow: { flexDirection: 'row', alignItems: 'center' },
    titleIcon: {
      width: 42,
      height: 42,
      borderRadius: R.sm,
      backgroundColor: C.dangerSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: SP.md,
    },
    title: { fontSize: 18, fontWeight: '800', color: C.secondary },
    subtitle: { fontSize: 13, color: C.textMuted, marginTop: 2 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', marginTop: SP.lg },
    chip: {
      borderWidth: 1,
      borderColor: C.border,
      backgroundColor: C.background,
      borderRadius: R.pill,
      paddingHorizontal: SP.md,
      paddingVertical: 7,
      marginRight: SP.sm,
      marginBottom: SP.sm,
    },
    chipSelected: { backgroundColor: C.primary, borderColor: C.primary },
    chipText: { fontSize: 13, fontWeight: '600', color: C.text },
    chipTextSelected: { color: C.white },
    input: {
      borderWidth: 1,
      borderColor: C.inputBorder ?? C.border,
      backgroundColor: C.background,
      borderRadius: R.sm,
      padding: SP.md,
      minHeight: 84,
      marginTop: SP.xs,
      color: C.text,
      textAlignVertical: 'top', // Android: start text at the top
    },
    actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: SP.lg },
    secondaryBtn: { paddingHorizontal: SP.lg, paddingVertical: SP.md, marginRight: SP.sm },
    secondaryText: { fontSize: 15, color: C.secondary, fontWeight: '700' },
    dangerBtn: {
      backgroundColor: C.danger,
      borderRadius: R.sm,
      paddingHorizontal: SP.xl,
      paddingVertical: SP.md,
      minWidth: 110,
      alignItems: 'center',
    },
    dangerText: { color: C.white, fontSize: 15, fontWeight: '800' },
    disabled: { opacity: 0.6 },
  });
}

const legacyStyles = createStyles(C);
const freshStyles = createStyles(freshPalette);
