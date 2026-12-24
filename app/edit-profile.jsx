import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, usePreventRemove } from 'expo-router';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';

import AuthGate from '../components/AuthGate';
import { BackgroundCircles, useAppFonts, withFont } from '../components/ride/rideDesign';
import { MAX_W, R, SP, withAlpha } from '../components/ui';
import { dashboardColors as C, freshMobility } from '../theme/colors';
import { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import useAuth from '../hooks/useAuth';
import { formatDate } from '../utils/date';
import {
  PROFILE_GENDERS, MIN_PROFILE_BIRTH_DATE, adultProfileBirthDate, createProfileDraft,
  getProfileChanges, parseProfileBirthDate, prepareProfilePhoto, validateProfileChanges,
} from '../utils/profileEditing';

// Keep input labels and validation readable at large font sizes.
function EditField({ label, icon, error, styles, children }) {
  return (
    <View style={styles.field}>
      <View style={styles.fieldLabelRow}>
        <Icon name={icon} size={18} color={C.primaryDark} accessible={false} />
        <Text style={styles.fieldLabel}>{label}</Text>
      </View>
      {children}
      {error ? <Text accessibilityRole="alert" style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

// Edit a local draft and commit it only after the authenticated update succeeds.
function EditProfileForm() {
  const { user, updateProfile } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();
  const styles = useAppFonts() ? outfitStyles : systemStyles;
  const [original] = useState(() => createProfileDraft(user));
  const [draft, setDraft] = useState(original);
  const [photo, setPhoto] = useState(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [picking, setPicking] = useState(false);
  const submitting = useRef(false);
  const pickingPhoto = useRef(false);
  const photoUri = photo?.uri || user.profilePhotoUrl;
  const changes = getProfileChanges(original, draft, photo);
  const hasChanges = Object.keys(changes).length > 0;
  const maxBirthDate = adultProfileBirthDate();
  const pickedBirthDate = parseProfileBirthDate(draft.dateOfBirth);
  const datePickerValue = pickedBirthDate && pickedBirthDate >= MIN_PROFILE_BIRTH_DATE && pickedBirthDate <= maxBirthDate
    ? pickedBirthDate : maxBirthDate;
  const locked = saving || picking || saved;

  // Keep the editor open until saving completes, including hardware back and swipe gestures.
  const disablePrevention = usePreventRemove(saving, () => {});

  // Return to the original profile, including entry through a direct URL.
  const closeEditor = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/(dashbord)/profile');
  }, [router]);

  useEffect(() => {
    if (saved && !saving) {
      disablePrevention();
      closeEditor();
    }
  }, [saved, saving, disablePrevention, closeEditor]);

  // Clear validation for the field being corrected.
  function changeField(key, value) {
    setDraft(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: undefined }));
    setSaveError('');
  }

  // Format typed birth dates without converting to UTC.
  function changeBirthDate(text) {
    const digits = text.replace(/\D/g, '').slice(0, 8);
    const value = [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6, 8)].filter(Boolean).join('-');
    changeField('dateOfBirth', value);
  }

  // Keep only a confirmed calendar selection and close the picker on Android.
  function handleDatePicked(event, date) {
    if (Platform.OS !== 'ios') setShowDatePicker(false);
    if (event.type === 'set' && date) changeField('dateOfBirth', formatDate(date));
  }

  // Select and preview a new photo without uploading until Save changes is pressed.
  async function pickPhoto(camera) {
    if (submitting.current || pickingPhoto.current) return;
    pickingPhoto.current = true;
    setPicking(true);
    setErrors(current => ({ ...current, photo: undefined }));
    try {
      if (camera && Platform.OS !== 'web') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) throw new Error('Camera permission is required to take a photo.');
      }
      const options = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 };
      const result = camera
        ? await ImagePicker.launchCameraAsync({ ...options, cameraType: 'front' })
        : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled || !result.assets?.[0]) return;
      setPhoto(prepareProfilePhoto(result.assets[0]));
      setImageFailed(false);
      setSaveError('');
    } catch (error) {
      setErrors(current => ({ ...current, photo: error.message || 'Unable to open the photo picker.' }));
    } finally {
      pickingPhoto.current = false;
      setPicking(false);
    }
  }

  // Restore the current account photo when the replacement is discarded.
  function discardPhoto() {
    setPhoto(null);
    setImageFailed(false);
    setErrors(current => ({ ...current, photo: undefined }));
  }

  // Save changed fields once and retain the draft if the service rejects the request.
  async function saveProfile() {
    if (submitting.current || pickingPhoto.current || !hasChanges) return;
    const validation = validateProfileChanges(changes);
    setErrors(current => ({ ...validation, photo: current.photo }));
    setSaveError('');
    if (Object.keys(validation).length) return;

    submitting.current = true;
    setSaving(true);
    try {
      await updateProfile(changes);
      showToast({ type: 'success', title: 'Profile updated', message: 'Your changes have been saved.' });
      setSaved(true);
    } catch (error) {
      if (error.response?.status === 409 && changes.mobile !== undefined) {
        setErrors(current => ({ ...current, mobile: getErrorMessage(error) }));
      }
      setSaveError(error.response?.status === 401 || error.status === 401
        ? 'Your session has expired. Please log in again.' : getErrorMessage(error));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <BackgroundCircles />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable style={styles.back} onPress={closeEditor} disabled={locked} accessibilityRole="button" accessibilityLabel="Go back" accessibilityState={{ disabled: locked }}>
            <Icon name="arrow-left" color={C.primaryDark} size={23} />
          </Pressable>
          <Text style={styles.title} accessibilityRole="header">Edit profile</Text>
        </View>
        <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <LinearGradient colors={[withAlpha(C.primary, 0.14), C.surface, withAlpha(freshMobility.accent, 0.22)]} style={styles.hero}>
            <View style={styles.avatar}>
              {photoUri && !imageFailed ? (
                <Image source={{ uri: photoUri }} style={styles.photo} onError={() => setImageFailed(true)} />
              ) : <Text style={styles.avatarText}>{(draft.name || 'U').trim().charAt(0).toUpperCase() || 'U'}</Text>}
            </View>
            <View style={styles.photoControls}>
              <Text style={styles.photoTitle}>Profile photo</Text>
              <View style={styles.buttonRow}>
                <Pressable disabled={locked} onPress={() => pickPhoto(false)} style={styles.photoButton} accessibilityRole="button" accessibilityLabel="Choose profile photo from gallery">
                  <Icon name="image-outline" size={19} color={freshMobility.warningForeground} />
                  <Text style={styles.photoButtonText}>Gallery</Text>
                </Pressable>
                <Pressable disabled={locked} onPress={() => pickPhoto(true)} style={styles.photoButton} accessibilityRole="button" accessibilityLabel="Take a profile photo">
                  <Icon name="camera-outline" size={19} color={freshMobility.warningForeground} />
                  <Text style={styles.photoButtonText}>Camera</Text>
                </Pressable>
              </View>
              {photo && <Pressable disabled={locked} onPress={discardPhoto} style={styles.photoButton} accessibilityRole="button"><Text style={styles.photoButtonText}>Undo photo change</Text></Pressable>}
              {errors.photo && <Text accessibilityRole="alert" style={styles.fieldError}>{errors.photo}</Text>}
            </View>
          </LinearGradient>

          <View style={styles.form}>
            <EditField label="Full name" icon="account-outline" error={errors.name} styles={styles}>
              <TextInput value={draft.name} onChangeText={value => changeField('name', value)} style={[styles.input, errors.name && styles.inputError]} accessibilityLabel="Full name" autoCapitalize="words" maxLength={100} editable={!locked} />
            </EditField>
            <EditField label="Mobile number" icon="phone-outline" error={errors.mobile} styles={styles}>
              <TextInput value={draft.mobile} onChangeText={value => changeField('mobile', value)} style={[styles.input, errors.mobile && styles.inputError]} accessibilityLabel="Mobile number" keyboardType="phone-pad" editable={!locked} />
            </EditField>
            <EditField label="Gender" icon="gender-male-female" error={errors.gender} styles={styles}>
              <View style={styles.buttonRow} accessibilityRole="radiogroup">
                {PROFILE_GENDERS.map(({ value, label }) => (
                  <Pressable key={value} disabled={locked} onPress={() => changeField('gender', value)} accessibilityRole="radio" accessibilityState={{ checked: draft.gender === value, disabled: locked }} style={[styles.choice, draft.gender === value && styles.selectedChoice]}>
                    <Text style={[styles.choiceText, draft.gender === value && styles.selectedChoiceText]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            </EditField>
            <EditField label="Date of birth" icon="calendar-month-outline" error={errors.dateOfBirth} styles={styles}>
              <View style={[styles.dateRow, errors.dateOfBirth && styles.inputError]}>
                <TextInput style={styles.dateInput} value={draft.dateOfBirth} onChangeText={changeBirthDate} placeholder="YYYY-MM-DD" placeholderTextColor={C.textSecondary} accessibilityLabel="Date of birth in year, month, day format" keyboardType="number-pad" maxLength={10} editable={!locked} />
                {Platform.OS !== 'web' && <Pressable style={styles.back} onPress={() => setShowDatePicker(value => !value)} disabled={locked} accessibilityLabel="Choose date of birth" accessibilityRole="button"><Icon name="calendar" size={21} color={C.primaryDark} /></Pressable>}
              </View>
              {showDatePicker && <DateTimePicker value={datePickerValue} mode="date" display={Platform.OS === 'ios' ? 'inline' : 'default'} minimumDate={MIN_PROFILE_BIRTH_DATE} maximumDate={maxBirthDate} onChange={handleDatePicked} />}
            </EditField>
            <EditField label="Email" icon="email-lock-outline" styles={styles}>
              <Text style={styles.readOnly}>{user.email || '-'}</Text>
            </EditField>
            <EditField label="Account role" icon="shield-account-outline" styles={styles}>
              <Text style={[styles.readOnly, styles.roleText]}>{user.role || '-'}</Text>
            </EditField>
            {saveError ? <Text style={styles.saveError} accessibilityRole="alert">{saveError}</Text> : null}
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <Pressable disabled={locked || !hasChanges} onPress={saveProfile} accessibilityRole="button" accessibilityState={{ disabled: locked || !hasChanges, busy: saving }} style={[styles.saveButton, (locked || !hasChanges) && styles.disabledSave]}>
            {saving ? <ActivityIndicator color={C.textSecondary} /> : <Icon name="check" size={22} color={locked || !hasChanges ? C.textSecondary : C.surface} />}
            <Text style={[styles.saveText, (locked || !hasChanges) && styles.disabledSaveText]}>{saving ? 'Saving changes...' : 'Save changes'}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// Guard direct links and show the shared background while the session restores.
export default function EditProfileScreen() {
  const { loading } = useAuth();
  if (loading) return <SafeAreaView style={systemStyles.screen}><BackgroundCircles /><View style={systemStyles.loading}><ActivityIndicator color={C.primary} accessibilityLabel="Loading profile" /></View></SafeAreaView>;
  return <AuthGate><EditProfileForm /></AuthGate>;
}

const editStyles = {
  screen: { flex: 1, backgroundColor: C.surface },
  flex: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: SP.lg, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: SP.md },
  back: { width: 44, height: 44, borderRadius: R.sm, backgroundColor: C.secondary, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, color: C.textPrimary, fontSize: 24, fontWeight: '800' },
  content: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', padding: SP.lg, gap: SP.lg },
  hero: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SP.lg, borderRadius: R.md, backgroundColor: C.surface, padding: SP.lg },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: C.primaryDark, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
  avatarText: { color: C.surface, fontSize: 30, fontWeight: '800' },
  photoControls: { flexGrow: 1, flexBasis: 146, gap: SP.xs, minWidth: 0 },
  photoTitle: { color: C.textPrimary, fontSize: 19, fontWeight: '800' },
  buttonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm },
  photoButton: { minHeight: 44, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: SP.xs, paddingHorizontal: SP.sm },
  photoButtonText: { color: freshMobility.warningForeground, fontSize: 15, fontWeight: '700', flexShrink: 1 },
  form: { backgroundColor: C.surface, padding: SP.sm, gap: SP.lg },
  field: { gap: SP.xs },
  fieldLabelRow: { flexDirection: 'row', alignItems: 'center', gap: SP.sm },
  fieldLabel: { color: C.textPrimary, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  input: { minHeight: 48, paddingHorizontal: SP.md, paddingVertical: SP.sm, borderRadius: R.sm, backgroundColor: C.secondary, color: C.textPrimary, fontSize: 17, borderWidth: 1, borderColor: C.secondary },
  inputError: { borderColor: C.danger },
  fieldError: { color: C.danger, fontSize: 14 },
  choice: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SP.md, paddingVertical: SP.sm, borderRadius: R.sm, backgroundColor: C.secondary, maxWidth: '100%' },
  selectedChoice: { backgroundColor: freshMobility.accent },
  choiceText: { color: C.textPrimary, fontSize: 15, fontWeight: '600' },
  selectedChoiceText: { fontWeight: '800' },
  dateRow: { minHeight: 48, borderRadius: R.sm, borderWidth: 1, borderColor: C.secondary, backgroundColor: C.secondary, flexDirection: 'row', alignItems: 'center' },
  dateInput: { flex: 1, minWidth: 0, color: C.textPrimary, fontSize: 17, paddingHorizontal: SP.md, paddingVertical: SP.sm },
  readOnly: { color: C.textSecondary, fontSize: 15, paddingVertical: SP.sm, paddingHorizontal: SP.md },
  roleText: { textTransform: 'capitalize' },
  saveError: { color: C.danger, backgroundColor: C.dangerSurface, padding: SP.md, borderRadius: R.sm, fontSize: 15 },
  footer: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', padding: SP.lg, backgroundColor: C.surface },
  saveButton: { minHeight: 48, backgroundColor: C.success, borderRadius: R.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SP.sm, padding: SP.md },
  saveText: { color: C.surface, fontWeight: '800', fontSize: 18, flexShrink: 1, textAlign: 'center' },
  disabledSave: { backgroundColor: C.secondary },
  disabledSaveText: { color: C.textSecondary },
};

const systemStyles = StyleSheet.create(editStyles);
const outfitStyles = StyleSheet.create(withFont(editStyles));
