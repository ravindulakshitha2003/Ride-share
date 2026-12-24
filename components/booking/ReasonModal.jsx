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
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors as C, dashboardColors as F, freshMobility } from '../../theme/colors';
import { withAlpha, R, SP } from './bookingUi';
import { useAppFonts, withFont } from '../ride/rideDesign';

// Default quick-pick reasons (driver). Pass `quickReasons` to override.
const QUICK_REASONS = ['Car is full', 'Pickup point too far', 'Route changed'];

// Show a semantic confirmation with an optional reason for destructive actions.
export default function ReasonModal({
  appearance,
  visible,
  title,
  confirmLabel,
  loading,
  subtitle = 'Reason (optional) - the passenger will see this.',
  quickReasons = QUICK_REASONS,
  positive = false,
  collectReason = true,
  icon = 'close-circle',
  onConfirm,
  onCancel,
}) {
  const [reason, setReason] = useState('');
  const fresh = appearance === 'freshMobility';
  const fontsReady = useAppFonts();
  const palette = fresh ? freshPalette : C;
  const styles = fresh ? (fontsReady ? freshOutfitStyles : freshStyles) : legacyStyles;
  const actionColor = positive ? F.successForeground : palette.danger;

  // Clear the text every time the modal opens.
  useEffect(() => {
    if (visible) setReason('');
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => { if (!loading) onCancel(); }}>
      <SafeAreaView style={styles.backdrop}>
        <KeyboardAvoidingView
          style={styles.keyboard}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView contentContainerStyle={styles.dialogArea} keyboardShouldPersistTaps="handled" bounces={false}>
            <View style={styles.box} accessibilityViewIsModal>
              {fresh && (
                <LinearGradient
                  colors={[withAlpha(F.primary, 0.14), F.surface, withAlpha(freshMobility.accent, 0.18)]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                  pointerEvents="none"
                  accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
                />
              )}
              <View style={styles.titleRow}>
                <View style={[styles.titleIcon, positive && { backgroundColor: F.successSurface }]}>
                  <Icon name={icon} size={30} color={actionColor} accessible={false} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.title, { color: actionColor }]} accessibilityRole="header">{title}</Text>
                  <Text style={styles.subtitle}>{subtitle}</Text>
                </View>
              </View>

              {collectReason && (
                <>
                  <View style={styles.chips}>
                    {quickReasons.map((text) => (
                      <Pressable
                        key={text}
                        onPress={() => setReason(text)}
                        disabled={loading}
                        accessibilityRole="button"
                        accessibilityState={{ selected: reason === text, disabled: !!loading }}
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
                    editable={!loading}
                    multiline
                    style={styles.input}
                  />
                </>
              )}

              <View style={styles.actions}>
                <Pressable onPress={onCancel} disabled={loading} accessibilityRole="button" accessibilityState={{ disabled: !!loading }} style={styles.secondaryBtn}>
                  <Text style={styles.secondaryText}>Back</Text>
                </Pressable>
                <Pressable
                  onPress={() => onConfirm(reason.trim())}
                  disabled={loading}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !!loading, busy: !!loading }}
                  style={[styles.dangerBtn, { backgroundColor: actionColor }, loading && styles.disabled]}
                >
                  {loading ? (
                    <ActivityIndicator color={palette.white} />
                  ) : (
                    <>
                      <Icon name={icon} size={20} color={palette.white} accessible={false} />
                      <Text style={styles.dangerText}>{confirmLabel}</Text>
                    </>
                  )}
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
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
  selectedChip: freshMobility.accent,
  selectedChipText: F.textPrimary,
  backText: F.primary,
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
    },
    keyboard: { flex: 1 },
    dialogArea: {
      flexGrow: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: SP.xl,
    },
    box: { width: '100%', maxWidth: 420, backgroundColor: C.surface, borderRadius: R.lg, padding: SP.xl, overflow: 'hidden' },
    titleRow: { flexDirection: 'row', alignItems: 'center' },
    titleIcon: {
      width: 52,
      height: 52,
      borderRadius: 26,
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
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: SP.md,
      paddingVertical: 7,
      marginRight: SP.sm,
      marginBottom: SP.sm,
    },
    chipSelected: { backgroundColor: C.selectedChip ?? C.primary, borderColor: C.selectedChip ?? C.primary },
    chipText: { fontSize: 13, fontWeight: '600', color: C.text },
    chipTextSelected: { color: C.selectedChipText ?? C.white },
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
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm, justifyContent: 'flex-end', marginTop: SP.lg },
    secondaryBtn: { minHeight: 44, paddingHorizontal: SP.lg, paddingVertical: SP.md, justifyContent: 'center' },
    secondaryText: { fontSize: 15, color: C.backText ?? C.secondary, fontWeight: '700' },
    dangerBtn: {
      backgroundColor: C.danger,
      borderRadius: R.sm,
      paddingHorizontal: SP.xl,
      paddingVertical: SP.md,
      minWidth: 110,
      minHeight: 48,
      flexDirection: 'row',
      justifyContent: 'center',
      gap: SP.sm,
      alignItems: 'center',
    },
    dangerText: { color: C.white, fontSize: 15, fontWeight: '800', flexShrink: 1 },
    disabled: { opacity: 0.6 },
  });
}

const legacyStyles = createStyles(C);
const freshStyles = createStyles(freshPalette);
const freshOutfitStyles = StyleSheet.create(withFont(freshStyles));
