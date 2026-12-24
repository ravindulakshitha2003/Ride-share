import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { completeBooking, revealCompletionCode } from '../../api/bookingApi';
import { dashboardColors as C } from '../../theme/colors';

export default function TripVerificationCard({ bookingId, driver = false, onRefresh, onCompleted, disabled = false }) {
  const [code, setCode] = useState('');
  const [expiresAt, setExpiresAt] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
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

  async function submit() {
    if (inFlight.current || disabled || (driver && code.length !== 6)) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      if (driver) {
        const booking = await completeBooking(bookingId, code);
        setCode('');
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
  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Icon name="shield-check-outline" size={24} color={C.primary} />
        <Text style={styles.title}>Trip verification</Text>
      </View>
      <Text style={styles.body}>{driver ? 'Enter the passenger’s six-digit code after dropping them off.' : 'Share your private code with the driver only after your trip ends.'}</Text>
      {driver ? (
        <TextInput value={code} onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" maxLength={6} placeholder="000000" placeholderTextColor={C.textSecondary} accessibilityLabel="Passenger completion code" style={styles.input} editable={!busy && !disabled} />
      ) : remaining > 0 ? (
        <View style={styles.codeBox}>
          <Text style={styles.code} selectable>{code}</Text>
          <Text style={styles.body}>Expires in {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</Text>
        </View>
      ) : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {(driver || remaining === 0) && (
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: blocked, busy }} disabled={blocked} onPress={submit} style={[styles.button, driver && styles.completeButton, blocked && styles.disabled]}>
          {busy && <ActivityIndicator color={C.surface} />}
          <Text style={styles.buttonText}>{driver ? 'Verify & complete trip' : expiresAt ? 'Generate new code' : 'Show completion code'}</Text>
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
  input: { borderColor: C.primary, borderWidth: 1, borderRadius: 12, padding: 12, color: C.textPrimary, fontSize: 24, letterSpacing: 4, textAlign: 'center' },
  button: { minHeight: 48, backgroundColor: C.primary, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 12, gap: 8 },
  completeButton: { backgroundColor: C.success },
  buttonText: { flexShrink: 1, fontWeight: '700', fontSize: 15, color: C.surface, textAlign: 'center' },
  disabled: { backgroundColor: C.disabled },
  error: { color: C.danger, fontSize: 14 },
});
