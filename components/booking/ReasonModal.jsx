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

import { colors as C } from '../../theme/colors';
import { withAlpha, R, SP } from './bookingUi';

// Default quick-pick reasons (driver). Pass `quickReasons` to override.
const QUICK_REASONS = ['Car is full', 'Pickup point too far', 'Route changed'];

export default function ReasonModal({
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
              <Icon name="message-alert-outline" size={22} color={C.danger} />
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
                style={[styles.chip, reason === text && styles.chipSelected]}
              >
                <Text style={[styles.chipText, reason === text && styles.chipTextSelected]}>{text}</Text>
              </Pressable>
            ))}
          </View>

          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="Type a reason..."
            placeholderTextColor={C.textMuted}
            maxLength={500} // same limit as the backend validator
            multiline
            style={styles.input}
          />

          <View style={styles.actions}>
            <Pressable onPress={onCancel} disabled={loading} style={styles.secondaryBtn}>
              <Text style={styles.secondaryText}>Back</Text>
            </Pressable>
            <Pressable
              onPress={() => onConfirm(reason.trim())}
              disabled={loading}
              style={[styles.dangerBtn, loading && styles.disabled]}
            >
              {loading ? (
                <ActivityIndicator color={C.white} />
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

const styles = StyleSheet.create({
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
    borderColor: C.border,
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