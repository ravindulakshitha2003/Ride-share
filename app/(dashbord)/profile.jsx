import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';

import useAuth from '../../hooks/useAuth';
import MyReviewsLink from '../../components/review/MyReviewsLink';
import { BackgroundCircles, useAppFonts, withFont } from '../../components/ride/rideDesign';
import { MAX_W, R, SP, withAlpha } from '../../components/ui';
import { dashboardColors as C, freshMobility } from '../../theme/colors';
import { getErrorMessage } from '../../api/client';
import { PROFILE_GENDERS } from '../../utils/profileEditing';

// Format a date-only value without changing the day with timezone conversion.
function formatBirthDate(value) {
  if (!value) return 'Not specified';
  const date = String(value).slice(0, 10);
  const parts = date.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : date;
}

// Display the account role in readable form.
function formatRole(role) {
  if (!role) return 'Not specified';
  return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
}

// Render a personal field with a compact, colored icon and wrapping value.
function InfoRow({ icon, label, value, accent, styles }) {
  return (
    <View style={styles.infoRow}>
      <View style={[styles.iconTile, accent && styles.accentTile]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon name={icon} size={20} color={accent ? freshMobility.warningForeground : C.primaryDark} />
      </View>
      <View style={styles.infoText}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value || 'Not specified'}</Text>
      </View>
    </View>
  );
}

// Keep the same fixed decorative background through every profile state.
function ProfileShell({ children, styles }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <BackgroundCircles />
      {children}
    </SafeAreaView>
  );
}

// Display account information and keep account actions and refresh available.
export default function Profile() {
  const { user, loading, logout, refreshUser } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const styles = useAppFonts() ? outfitStyles : systemStyles;
  const [refreshing, setRefreshing] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const displayName = user?.name || 'My Profile';
  const initial = displayName.charAt(0).toUpperCase();
  const profilePhoto = typeof user?.profilePhotoUrl === 'string' ? user.profilePhotoUrl.trim() : '';

  useEffect(() => {
    // Allow a replacement photo to load after a profile update.
    setImageFailed(false);
  }, [profilePhoto]);

  // Refresh the signed-in account information.
  async function handleRefresh() {
    if (!refreshUser || refreshing) return;
    setRefreshing(true);
    try {
      await refreshUser();
    } catch (error) {
      Alert.alert('Profile refresh failed', getErrorMessage(error));
    } finally {
      setRefreshing(false);
    }
  }

  // Confirm before signing the user out.
  function handleLogout() {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out', style: 'destructive',
        onPress: async () => {
          try {
            await logout();
          } catch (error) {
            Alert.alert('Logout failed', getErrorMessage(error));
          }
        },
      },
    ]);
  }

  if (loading || !user) {
    return (
      <ProfileShell styles={styles}>
        <View style={styles.center}>
          <View style={styles.empty}>
            {loading ? (
              <>
                <ActivityIndicator size="large" color={C.primary} />
                <Text style={styles.emptyDescription}>Loading your profile...</Text>
              </>
            ) : (
              <>
                <Icon name="account-alert-outline" size={42} color={C.primary} />
                <Text style={styles.emptyTitle} accessibilityRole="header">Profile unavailable</Text>
                <Text style={styles.emptyDescription}>We could not find your account information. Please log in again.</Text>
                <Pressable style={styles.editButton} onPress={handleLogout} accessibilityRole="button">
                  <Text style={styles.editText}>Go to login</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </ProfileShell>
    );
  }

  const genderLabel = PROFILE_GENDERS.find(({ value }) => value === user.gender)?.label ?? user.gender;
  return (
    <ProfileShell styles={styles}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={C.primary} colors={[C.primary]} />}
      >
        <View style={styles.header}>
          <Text style={styles.screenTitle} accessibilityRole="header">My profile</Text>
          <Pressable style={styles.refreshButton} onPress={handleRefresh} disabled={refreshing} accessibilityRole="button" accessibilityLabel="Refresh profile" accessibilityState={{ disabled: refreshing, busy: refreshing }}>
            {refreshing ? <ActivityIndicator size="small" color={C.primary} /> : <Icon name="refresh" size={22} color={C.primaryDark} />}
          </Pressable>
        </View>

        <LinearGradient
          colors={[withAlpha(C.primary, 0.17), C.surface, withAlpha(freshMobility.accent, 0.25)]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.identity}>
            <View style={styles.avatarRing}>
              <View style={styles.avatar}>
                {profilePhoto && !imageFailed ? (
                  <Image source={{ uri: profilePhoto }} style={styles.avatarImage} resizeMode="cover" onError={() => setImageFailed(true)} />
                ) : <Text style={styles.avatarText}>{initial}</Text>}
              </View>
            </View>
            <View style={styles.identityCopy}>
              <Text style={styles.name}>{displayName}</Text>
              <Text style={styles.emailSubtitle}>{user.email || '-'}</Text>
              <View style={styles.roleChip}>
                <Icon name="account-check-outline" size={16} color={C.primaryDark} accessible={false} />
                <Text style={styles.roleText}>{formatRole(user.role)}</Text>
              </View>
            </View>
          </View>
          <Pressable onPress={() => router.push('/edit-profile')} accessibilityRole="button" style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}>
            <Icon name="account-edit-outline" size={21} color={C.textPrimary} accessible={false} />
            <Text style={styles.editText}>Edit profile</Text>
          </Pressable>
        </LinearGradient>

        <View style={styles.details}>
          <Text style={styles.sectionTitle} accessibilityRole="header">Personal information</Text>
          <InfoRow icon="phone-outline" label="Mobile number" value={user.mobile} styles={styles} />
          <InfoRow icon="gender-male-female" label="Gender" value={genderLabel} accent styles={styles} />
          <InfoRow icon="calendar-month-outline" label="Date of birth" value={formatBirthDate(user.dateOfBirth)} styles={styles} />
        </View>

        <MyReviewsLink style={styles.reviewsLink} />
        {String(user.role || '').toLowerCase() === 'driver' && (
          <Pressable onPress={() => router.push('/(Driver)/publish-ride')} accessibilityRole="button" style={({ pressed }) => [styles.publishLink, pressed && styles.pressed]}>
            <View style={[styles.iconTile, styles.accentTile]}>
              <Icon name="car-outline" size={21} color={freshMobility.warningForeground} />
            </View>
            <Text style={styles.publishText}>Publish a ride</Text>
            <Icon name="chevron-right" size={21} color={C.primaryDark} />
          </Pressable>
        )}
        <Pressable onPress={handleLogout} accessibilityRole="button" style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}>
          <Icon name="logout" size={20} color={C.danger} />
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
      </ScrollView>
    </ProfileShell>
  );
}

const profileStyles = {
  screen: { flex: 1, backgroundColor: C.surface },
  flex: { flex: 1 },
  content: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', padding: SP.lg, gap: SP.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SP.xxl },
  empty: { alignItems: 'center', padding: SP.lg, backgroundColor: C.surface, borderRadius: R.md, gap: SP.md },
  emptyTitle: { color: C.textPrimary, fontSize: 21, fontWeight: '800', textAlign: 'center' },
  emptyDescription: { color: C.textSecondary, fontSize: 16, textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SP.md },
  screenTitle: { flex: 1, fontSize: 28, fontWeight: '800', color: C.textPrimary },
  refreshButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  hero: { backgroundColor: C.surface, borderRadius: R.md, padding: SP.lg, gap: SP.lg },
  identity: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SP.md },
  avatarRing: { width: 86, height: 86, borderRadius: 43, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 78, height: 78, borderRadius: 39, backgroundColor: C.primaryDark, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { color: C.surface, fontSize: 30, fontWeight: '800' },
  identityCopy: { flexGrow: 1, flexBasis: 150, minWidth: 0, gap: SP.xs },
  name: { color: C.textPrimary, fontSize: 25, fontWeight: '800' },
  emailSubtitle: { color: C.textSecondary, fontSize: 15 },
  roleChip: { flexDirection: 'row', alignSelf: 'flex-start', maxWidth: '100%', alignItems: 'center', gap: SP.xs, backgroundColor: C.surface, paddingHorizontal: SP.sm, paddingVertical: SP.xs, borderRadius: R.sm },
  roleText: { color: C.primaryDark, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  editButton: { minHeight: 48, backgroundColor: freshMobility.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SP.sm, padding: SP.md, borderRadius: R.sm },
  editText: { color: C.textPrimary, fontSize: 17, fontWeight: '800', flexShrink: 1, textAlign: 'center' },
  details: { padding: SP.md, backgroundColor: C.surface, gap: SP.md },
  sectionTitle: { color: C.textPrimary, fontSize: 21, fontWeight: '800' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: SP.md },
  iconTile: { width: 40, height: 40, borderRadius: 20, backgroundColor: withAlpha(C.primary, 0.11), alignItems: 'center', justifyContent: 'center' },
  accentTile: { backgroundColor: freshMobility.warningSurface },
  infoText: { flex: 1, minWidth: 0, gap: 2 },
  infoLabel: { color: C.textSecondary, fontSize: 14, fontWeight: '600' },
  infoValue: { color: C.textPrimary, fontSize: 17, fontWeight: '700' },
  reviewsLink: { marginTop: 0, borderWidth: 0, shadowOpacity: 0, elevation: 0, borderRadius: R.sm },
  publishLink: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: SP.md, padding: SP.md, borderRadius: R.sm, backgroundColor: C.surface },
  publishText: { flex: 1, color: C.textPrimary, fontSize: 17, fontWeight: '700' },
  logoutButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: SP.md, gap: SP.sm, borderRadius: R.sm, backgroundColor: C.dangerSurface },
  logoutText: { color: C.danger, fontSize: 17, fontWeight: '800' },
  pressed: { opacity: 0.75 },
};

const systemStyles = StyleSheet.create(profileStyles);
const outfitStyles = StyleSheet.create(withFont(profileStyles));
