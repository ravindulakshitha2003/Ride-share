import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { completeBooking, revealCompletionCode } from '../../api/bookingApi';
import { dashboardColors as C, freshMobility } from '../../theme/colors';
import { useAppFonts, withFont } from '../ride/rideDesign';
import { withAlpha } from '../ui';

export default function TripVerificationCard({ bookingId, driver = false, onRefresh, onCompleted, disabled = false }) {
  const dialogStyles = useAppFonts() ? outfitDriverStyles : systemDriverStyles;
  const [code, setCode] = useState('');
  const [expiresAt, setExpiresAt] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const inFlight = useRef(false);
  const codeInput = useRef(null);
  const remaining = expiresAt ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 1000)) : 0;

  useEffect(() => {
    if (!expiresAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  useFocusEffect(useCallback(() => {
    if (driver) return;
    const timer = setInterval(() => onRefresh?.(), 10000);
    return () => clearInterval(timer);
  }, [driver, onRefresh]));

  // Open a fresh verification dialog without starting a completion request.
  function openVerification() {
    if (inFlight.current || disabled) return;
    setCode('');
    setError('');
    setModalOpen(true);
  }

  // Dismiss the dialog and clear the code unless submission is in progress.
  function closeVerification() {
    if (inFlight.current) return;
    setModalOpen(false);
    setCode('');
    setError('');
  }

  // Submit the driver's six-digit code or reveal the existing passenger code.
  async function submit() {
    if (inFlight.current || disabled || (driver && (!modalOpen || code.length !== 6))) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      if (driver) {
        const booking = await completeBooking(bookingId, code);
        setCode('');
        setModalOpen(false);
        onCompleted?.(booking);
      } else {
        const result = await revealCompletionCode(bookingId);
        setCode(result.code);
        setExpiresAt(result.expiresAt);
        setNow(Date.now());
      }
    } catch (err) {
      setError(err.message || 'Could not verify the trip. Try again.');
      if (err.status === 409 && err.code !== 'OTP_EXPIRED') onRefresh?.();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const blocked = disabled || busy || (driver && code.length !== 6);
  if (driver) {
    return (
      <>
        <LinearGradient
          colors={[withAlpha(C.primary, 0.14), C.surface, withAlpha(freshMobility.accent, 0.18)]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={dialogStyles.card}
        >
          <View style={dialogStyles.cardHeading}>
            <View style={dialogStyles.cardIcon}>
              <Icon name="shield-check-outline" size={23} color={C.primary} accessible={false} />
            </View>
            <Text style={dialogStyles.cardTitle} accessibilityRole="header">Trip verification</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Enter verification code"
            accessibilityState={{ disabled: disabled || busy, busy }}
            disabled={disabled || busy}
            onPress={openVerification}
            style={[dialogStyles.button, dialogStyles.openButton, (disabled || busy) && dialogStyles.disabledButton]}
          >
            <Icon name="dialpad" size={20} color={disabled || busy ? C.textSecondary : C.surface} accessible={false} />
            <Text style={[dialogStyles.buttonText, (disabled || busy) && dialogStyles.disabledText]}>Enter code</Text>
            <Icon name="chevron-right" size={20} color={disabled || busy ? C.textSecondary : C.surface} accessible={false} />
          </Pressable>
        </LinearGradient>

        <Modal visible={modalOpen} transparent animationType="fade" onRequestClose={closeVerification} onShow={() => codeInput.current?.focus()}>
          <SafeAreaView style={dialogStyles.backdrop}>
            <KeyboardAvoidingView style={dialogStyles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
              <ScrollView contentContainerStyle={dialogStyles.dialogArea} keyboardShouldPersistTaps="handled" bounces={false}>
                <View style={dialogStyles.dialog} accessibilityViewIsModal>
                  <LinearGradient
                    colors={[withAlpha(C.primary, 0.14), C.surface, withAlpha(freshMobility.accent, 0.18)]}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                    pointerEvents="none"
                    accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
                  />
                  <View style={dialogStyles.dialogHeading}>
                    <View style={dialogStyles.dialogIcon}>
                      <Icon name="shield-check" size={32} color={C.successForeground} accessible={false} />
                    </View>
                    <View style={dialogStyles.headingCopy}>
                      <Text style={dialogStyles.title} accessibilityRole="header">Verify trip</Text>
                      <Text style={dialogStyles.body}>Enter the passenger's six-digit code after drop-off.</Text>
                    </View>
                  </View>

                  <Text style={dialogStyles.inputLabel}>Verification code</Text>
                  <TextInput
                    ref={codeInput}
                    value={code}
                    onChangeText={value => { setCode(value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
                    keyboardType="number-pad"
                    maxLength={6}
                    placeholder="000000"
                    placeholderTextColor={C.textSecondary}
                    accessibilityLabel="Passenger completion code"
                    editable={!busy && !disabled}
                    style={[dialogStyles.input, error && dialogStyles.inputError]}
                  />
                  {error ? <Text accessibilityRole="alert" style={dialogStyles.error}>{error}</Text> : null}

                  <View style={dialogStyles.actions}>
                    <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={closeVerification} style={dialogStyles.dismissButton}>
                      <Text style={dialogStyles.dismissText}>Back</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityState={{ disabled: blocked, busy }} disabled={blocked} onPress={submit} style={[dialogStyles.button, dialogStyles.completeButton, blocked && dialogStyles.disabledButton]}>
                      {busy ? <ActivityIndicator color={C.textSecondary} /> : <Icon name="check-circle" size={21} color={blocked ? C.textSecondary : C.surface} accessible={false} />}
                      <Text style={[dialogStyles.buttonText, blocked && dialogStyles.disabledText]}>{busy ? 'Verifying...' : 'Verify & complete'}</Text>
                    </Pressable>
                  </View>
                </View>
              </ScrollView>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </Modal>
      </>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Icon name="shield-check-outline" size={24} color={C.primary} />
        <Text style={styles.title}>Trip verification</Text>
      </View>
      <Text style={styles.body}>Share your private code with the driver only after your trip ends.</Text>
      {remaining > 0 ? (
        <View style={styles.codeBox}>
          <Text style={styles.code} selectable>{code}</Text>
          <Text style={styles.body}>Expires in {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</Text>
        </View>
      ) : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {remaining === 0 && (
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: blocked, busy }} disabled={blocked} onPress={submit} style={[styles.button, blocked && styles.disabled]}>
          {busy && <ActivityIndicator color={C.surface} />}
          <Text style={styles.buttonText}>{expiresAt ? 'Generate new code' : 'Show completion code'}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, borderRadius: 16, padding: 16, gap: 12, marginBottom: 16 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, color: C.textPrimary, fontSize: 18, fontWeight: '700' },
  body: { color: C.textSecondary, fontSize: 15, lineHeight: 22 },
  codeBox: { backgroundColor: C.subtleSurface, padding: 16, borderRadius: 12, alignItems: 'center', gap: 8 },
  code: { fontSize: 30, fontWeight: '800', color: C.textPrimary, letterSpacing: 4, textAlign: 'center' },
  button: { minHeight: 48, backgroundColor: C.primary, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 12, gap: 8 },
  buttonText: { flexShrink: 1, fontWeight: '700', fontSize: 15, color: C.surface, textAlign: 'center' },
  disabled: { backgroundColor: C.disabled },
  error: { color: C.danger, fontSize: 14 },
});

const driverStyles = {
  card: { backgroundColor: C.surface, borderRadius: 16, padding: 14, gap: 12, marginBottom: 16 },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { flex: 1, color: C.textPrimary, fontSize: 21, fontWeight: '800' },
  button: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, padding: 12 },
  openButton: { backgroundColor: C.primary },
  buttonText: { flexShrink: 1, color: C.surface, fontWeight: '800', fontSize: 17, textAlign: 'center' },
  backdrop: { flex: 1, backgroundColor: withAlpha(C.textPrimary, 0.55) },
  keyboard: { flex: 1 },
  dialogArea: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  dialog: { width: '100%', maxWidth: 420, backgroundColor: C.surface, padding: 20, borderRadius: 20, gap: 12, overflow: 'hidden' },
  dialogHeading: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  dialogIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.successSurface, alignItems: 'center', justifyContent: 'center' },
  headingCopy: { flex: 1, minWidth: 0, gap: 4 },
  title: { color: C.textPrimary, fontSize: 23, fontWeight: '800' },
  body: { color: C.textSecondary, fontSize: 16 },
  inputLabel: { color: C.textPrimary, fontSize: 15, fontWeight: '700' },
  input: { minHeight: 62, borderColor: C.primary, borderWidth: 1.5, borderRadius: 12, backgroundColor: C.surface, padding: 12, color: C.textPrimary, fontSize: 30, fontWeight: '800', letterSpacing: 5, textAlign: 'center' },
  inputError: { borderColor: C.dangerForeground },
  error: { color: C.dangerForeground, fontWeight: '700', fontSize: 15 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  dismissButton: { minHeight: 48, padding: 12, justifyContent: 'center', alignItems: 'center', borderRadius: 12, backgroundColor: C.secondary },
  dismissText: { color: C.textPrimary, fontSize: 16, fontWeight: '700' },
  completeButton: { flexGrow: 1, flexBasis: 150, backgroundColor: C.successForeground },
  disabledButton: { backgroundColor: C.secondary },
  disabledText: { color: C.textSecondary },
};

const systemDriverStyles = StyleSheet.create(driverStyles);
const outfitDriverStyles = StyleSheet.create(withFont(driverStyles));
