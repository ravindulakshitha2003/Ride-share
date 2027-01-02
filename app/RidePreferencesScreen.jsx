
import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute } from '../context/RouteContext';
import { publishRide } from '../api/rideApi';
import { getErrorMessage } from '../api/client';

import { dashboardColors as THEME } from '../theme/colors';

const createStop = () => ({
  id: `${Date.now()}-${Math.random()}`,
  location: '',
  reason: '',
  arrivalTime: '',
  durationMinutes: '15',
  description: '',
  flexibleTime: false,
});


const DEFAULT_PREFERENCES = {
  pets: 'ask_first',
  gender: 'any',
  minAge: '',
  maxAge: '',
  smoking: 'not_allowed',
  food: 'allowed',
  music: 'allowed',
  luggage: 'standard',
};

export default function RidePreferencesScreen() {
  const router = useRouter();
  const { routeData, rideDetails, rideOptions, saveRideOptions, clearRoute } = useRoute();

  const [stops, setStops] = useState(() =>
    (rideOptions?.intermediateStops ?? []).map((stop, index) => ({
      ...stop,
      id: stop.id ?? `saved-${index}-${Date.now()}`,
      durationMinutes: String(stop.durationMinutes ?? 15),
    }))
  );
  const [preferences, setPreferences] = useState(() => ({
    ...DEFAULT_PREFERENCES,
    ...(rideOptions?.preferences ?? {}),
    minAge: rideOptions?.preferences?.minAge == null
      ? ''
      : String(rideOptions.preferences.minAge),
    maxAge: rideOptions?.preferences?.maxAge == null
      ? ''
      : String(rideOptions.preferences.maxAge),
  }));
  const [maxWaitingMinutes, setMaxWaitingMinutes] = useState(
    rideOptions?.maxPassengerWaitingMinutes ?? 10
  );
  const [expandedStopDetails, setExpandedStopDetails] = useState({});
  const [publishing, setPublishing] = useState(false);

  function updatePreference(key, value) {
    setPreferences((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function updateStop(id, key, value) {
    setStops((current) =>
      current.map((stop) =>
        stop.id === id ? { ...stop, [key]: value } : stop
      )
    );
  }

  function addStop() {
    const stop = createStop();
    setStops((current) => [...current, stop]);
    setExpandedStopDetails((current) => ({ ...current, [stop.id]: true }));
  }

  function removeStop(id) {
    setStops((current) => current.filter((stop) => stop.id !== id));
    setExpandedStopDetails((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  function toggleStopDetails(id) {
    setExpandedStopDetails((current) => ({
      ...current,
      [id]: !current[id],
    }));
  }

  function buildRideOptions(useDefaults = false) {
    if (useDefaults) {
      return {
        intermediateStops: [],
        preferences: { ...DEFAULT_PREFERENCES, minAge: null, maxAge: null },
        maxPassengerWaitingMinutes: 10,
      };
    }

    const validStops = stops
      .filter((stop) => stop.location.trim())
      .map(({ id, ...stop }) => {
        const duration = Number(stop.durationMinutes);
        return {
          ...stop,
          location: stop.location.trim(),
          reason: stop.reason.trim(),
          description: stop.description.trim(),
          durationMinutes:
            Number.isFinite(duration) && duration > 0 ? duration : 15,
        };
      });

    const minAge = preferences.minAge.trim()
      ? Number(preferences.minAge)
      : null;
    const maxAge = preferences.maxAge.trim()
      ? Number(preferences.maxAge)
      : null;

    if (
      (minAge !== null && (!Number.isFinite(minAge) || minAge < 0)) ||
      (maxAge !== null && (!Number.isFinite(maxAge) || maxAge < 0))
    ) {
      Alert.alert('Invalid age', 'Enter a valid age or leave the field empty.');
      return null;
    }

    if (minAge !== null && maxAge !== null && minAge > maxAge) {
      Alert.alert(
        'Invalid age range',
        'Minimum age cannot be greater than maximum age.'
      );
      return null;
    }

    return {
      intermediateStops: validStops,
      preferences: { ...preferences, minAge, maxAge },
      maxPassengerWaitingMinutes: maxWaitingMinutes,
    };
  }

  async function handlePublish(useDefaults = false) {
    if (publishing) return;

    if (!routeData?.geometry?.coordinates?.length) {
      return Alert.alert('Missing route', 'Please go back and select your route again.');
    }

    if (!rideDetails?.vehicleId && !rideDetails?.vehicle?.id) {
      return Alert.alert('Missing vehicle', 'Please go back and select a vehicle.');
    }

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(rideDetails?.departureDate ?? '') ||
      !/^\d{2}:\d{2}$/.test(rideDetails?.departureTime ?? '')
    ) {
      return Alert.alert('Missing ride details', 'Please go back and check the departure date and time.');
    }

    const availableSeats = Number(rideDetails?.availableSeats);
    const pricePerSeat = Number(rideDetails?.pricePerSeat);

    if (!Number.isInteger(availableSeats) || availableSeats < 1 || availableSeats > 8) {
      return Alert.alert('Invalid seats', 'Please go back and choose between 1 and 8 seats.');
    }

    if (!Number.isFinite(pricePerSeat) || pricePerSeat <= 0) {
      return Alert.alert('Invalid price', 'Please go back and enter a valid price.');
    }

    const options = buildRideOptions(useDefaults);
    if (!options) return;

    const payload = {
      vehicleId: rideDetails.vehicleId ?? rideDetails.vehicle.id,
      origin: routeData.origin,
      destination: routeData.destination,
      geometry: routeData.geometry,
      distanceMeters: routeData.distanceMeters,
      durationSeconds: routeData.durationSeconds,
      departureDate: rideDetails.departureDate,
      departureTime: rideDetails.departureTime,
      availableSeats,
      pricePerSeat,
      intermediateStops: options.intermediateStops,
      ridePreferences: options.preferences,
      maxPassengerWaitingMinutes: options.maxPassengerWaitingMinutes,
    };

    try {
      setPublishing(true);
      saveRideOptions(options);
      await publishRide(payload);

      Alert.alert('Ride published!', 'Your ride is now live.', [
        {
          text: 'OK',
          onPress: () => {
            clearRoute();
            router.replace('/(dashbord)/resultsScreen');
          },
        },
      ]);
    } catch (error) {
      console.error('Publish ride error:', error);
      Alert.alert('Could not publish ride', getErrorMessage(error));
    } finally {
      setPublishing(false);
    }
  }

  function handleSave() {
    handlePublish(false);
  }

  function handleSkip() {
    handlePublish(true);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View pointerEvents="none" style={styles.glowA} />
      <View pointerEvents="none" style={styles.glowB} />
      <StatusBar
        barStyle="dark-content"
        backgroundColor={THEME.background}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.pageHeaderRow}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={22} color={THEME.textPrimary} />
          </TouchableOpacity>
          <View style={styles.progressPill}>
            <Text style={styles.progressText}>STEP 3 OF 3</Text>
          </View>
        </View>

        <Text style={styles.title}>Ride preferences</Text>
        <Text style={styles.subtitle}>Set up your stops and passenger rules.</Text>

        <SectionHeader
          icon="location-outline"
          title="Intermediate stops"
          subtitle="Add places where you plan to stop"
        />

        {stops.length === 0 && (
          <View style={styles.emptyStops}>
            <Ionicons name="navigate-outline" size={20} color={THEME.primary} />
            <Text style={styles.emptyStopsText}>No stops added yet. This section is optional.</Text>
          </View>
        )}

        {stops.map((stop, index) => (
          <View key={stop.id} style={styles.card}>
            <View style={styles.stopHeader}>
              <View style={styles.stopNumber}>
                <Text style={styles.stopNumberText}>{index + 1}</Text>
              </View>
              <Text style={styles.stopTitle}>Stop {index + 1}</Text>
              <TouchableOpacity
                onPress={() => removeStop(stop.id)}
                style={styles.removeButton}
                accessibilityRole="button"
                accessibilityLabel={`Remove stop ${index + 1}`}
              >
                <Ionicons name="trash-outline" size={19} color={THEME.danger} />
              </TouchableOpacity>
            </View>

            <FieldLabel>Location</FieldLabel>
            <TextInput
              style={styles.input}
              placeholder="Add stop location"
              placeholderTextColor={THEME.textSecondary}
              value={stop.location}
              onChangeText={(value) => updateStop(stop.id, 'location', value)}
            />

            <FieldLabel>Reason for stop</FieldLabel>
            <OptionGroup
              value={stop.reason}
              onChange={(value) => updateStop(stop.id, 'reason', value)}
              options={[
                { label: 'Break', value: 'Break' },
                { label: 'Pickup', value: 'Pickup' },
                { label: 'Drop-off', value: 'Drop-off' },
                { label: 'Other', value: 'Other' },
              ]}
            />
            {(stop.reason === 'Other' || (stop.reason && !['Break', 'Pickup', 'Drop-off'].includes(stop.reason))) && (
              <TextInput
                style={[styles.input, styles.reasonInput]}
                placeholder="Enter another reason"
                placeholderTextColor={THEME.textSecondary}
                value={stop.reason === 'Other' ? '' : stop.reason}
                onChangeText={(value) => updateStop(stop.id, 'reason', value)}
              />
            )}

            <TouchableOpacity
              style={styles.detailsToggle}
              onPress={() => toggleStopDetails(stop.id)}
              accessibilityRole="button"
              accessibilityState={{ expanded: !!expandedStopDetails[stop.id] }}
            >
              <Text style={styles.detailsToggleText}>
                {expandedStopDetails[stop.id] ? 'Hide timing and notes' : 'Timing and notes'}
              </Text>
              <Ionicons
                name={expandedStopDetails[stop.id] ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={THEME.primary}
              />
            </TouchableOpacity>

            {expandedStopDetails[stop.id] && (
              <View style={styles.stopDetails}>
                <View style={styles.twoColumns}>
                  <View style={styles.column}>
                    <FieldLabel>Arrival time</FieldLabel>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. 10:30 AM"
                      placeholderTextColor={THEME.textSecondary}
                      value={stop.arrivalTime}
                      onChangeText={(value) => updateStop(stop.id, 'arrivalTime', value)}
                    />
                  </View>
                  <View style={styles.column}>
                    <FieldLabel>Duration (minutes)</FieldLabel>
                    <TextInput
                      style={styles.input}
                      placeholder="15"
                      keyboardType="numeric"
                      placeholderTextColor={THEME.textSecondary}
                      value={stop.durationMinutes}
                      onChangeText={(value) => updateStop(stop.id, 'durationMinutes', value)}
                    />
                  </View>
                </View>

                <FieldLabel>Description (optional)</FieldLabel>
                <TextInput
                  style={[styles.input, styles.multilineInput]}
                  placeholder="Add more details about this stop..."
                  placeholderTextColor={THEME.textSecondary}
                  multiline
                  value={stop.description}
                  onChangeText={(value) => updateStop(stop.id, 'description', value)}
                />

                <View style={styles.switchRow}>
                  <View style={styles.switchTextContainer}>
                    <Text style={styles.switchTitle}>Flexible arrival time</Text>
                    <Text style={styles.switchSubtitle}>Allow some variation in arrival time</Text>
                  </View>
                  <Switch
                    value={stop.flexibleTime}
                    onValueChange={(value) => updateStop(stop.id, 'flexibleTime', value)}
                    trackColor={{ false: THEME.disabled, true: THEME.primary }}
                    thumbColor={THEME.white}
                  />
                </View>
              </View>
            )}
          </View>
        ))}

        <TouchableOpacity style={styles.addButton} onPress={addStop} accessibilityRole="button">
          <Ionicons name="add-circle-outline" size={21} color={THEME.primary} />
          <Text style={styles.addButtonText}>Add a stop</Text>
        </TouchableOpacity>

        <SectionHeader
          icon="shield-checkmark-outline"
          title="Ride rules"
          subtitle="Choose what works for your ride"
        />

        <PreferenceRow
          icon="paw-outline"
          title="Pets"
          subtitle="Can passengers bring pets?"
        >
          <OptionGroup
            value={preferences.pets}
            onChange={(value) => updatePreference('pets', value)}
            options={[
              { label: 'Allowed', value: 'allowed' },
              { label: 'Not allowed', value: 'not_allowed' },
              { label: 'Ask first', value: 'ask_first' },
            ]}
          />
        </PreferenceRow>

        <PreferenceRow
          icon="people-outline"
          title="Passenger gender"
          subtitle="Preferred passenger group"
        >
          <OptionGroup
            value={preferences.gender}
            onChange={(value) => updatePreference('gender', value)}
            options={[
              { label: 'Anyone', value: 'any' },
              { label: 'Women only', value: 'women_only' },
              { label: 'Men only', value: 'men_only' },
            ]}
          />
        </PreferenceRow>

        <PreferenceRow
          icon="calendar-outline"
          title="Passenger age range"
          subtitle="Optional minimum and maximum age"
        >
          <View style={styles.twoColumns}>
            <View style={styles.column}>
              <Text style={styles.smallLabel}>Minimum age</Text>
              <TextInput
                style={styles.input}
                placeholder="No minimum"
                placeholderTextColor={THEME.textSecondary}
                keyboardType="numeric"
                value={preferences.minAge}
                onChangeText={(value) => updatePreference('minAge', value)}
              />
            </View>
            <View style={styles.column}>
              <Text style={styles.smallLabel}>Maximum age</Text>
              <TextInput
                style={styles.input}
                placeholder="No maximum"
                placeholderTextColor={THEME.textSecondary}
                keyboardType="numeric"
                value={preferences.maxAge}
                onChangeText={(value) => updatePreference('maxAge', value)}
              />
            </View>
          </View>
        </PreferenceRow>

        <PreferenceRow
          icon="ban-outline"
          title="Smoking"
          subtitle="Smoking policy during the ride"
        >
          <OptionGroup
            value={preferences.smoking}
            onChange={(value) => updatePreference('smoking', value)}
            options={[
              { label: 'Not allowed', value: 'not_allowed' },
              { label: 'Allowed', value: 'allowed' },
            ]}
          />
        </PreferenceRow>

        <PreferenceRow
          icon="restaurant-outline"
          title="Food and drinks"
          subtitle="Can passengers eat during the ride?"
        >
          <OptionGroup
            value={preferences.food}
            onChange={(value) => updatePreference('food', value)}
            options={[
              { label: 'Allowed', value: 'allowed' },
              { label: 'Not allowed', value: 'not_allowed' },
            ]}
          />
        </PreferenceRow>

        <PreferenceRow
          icon="musical-notes-outline"
          title="Music"
          subtitle="Music preference during the journey"
        >
          <OptionGroup
            value={preferences.music}
            onChange={(value) => updatePreference('music', value)}
            options={[
              { label: 'Music allowed', value: 'allowed' },
              { label: 'Quiet ride', value: 'quiet' },
            ]}
          />
        </PreferenceRow>

        <PreferenceRow
          icon="briefcase-outline"
          title="Luggage"
          subtitle="What luggage can passengers bring?"
        >
          <OptionGroup
            value={preferences.luggage}
            onChange={(value) => updatePreference('luggage', value)}
            options={[
              { label: 'Standard', value: 'standard' },
              { label: 'Small only', value: 'small_only' },
              { label: 'Large allowed', value: 'large_allowed' },
            ]}
          />
        </PreferenceRow>

        <SectionHeader
          icon="time-outline"
          title="Passenger waiting time"
          subtitle="How long will you wait if a passenger is late?"
        />

        <View style={styles.card}>
          <Text style={styles.waitingTitle}>Maximum waiting time</Text>
          <Text style={styles.waitingDescription}>
            Choose the maximum time you are willing to wait at the pickup location.
          </Text>
          <View style={styles.waitingOptions}>
            {[5, 10, 15, 20, 30].map((minutes) => {
              const selected = maxWaitingMinutes === minutes;
              return (
                <TouchableOpacity
                  key={minutes}
                  style={[styles.waitingOption, selected && styles.waitingOptionSelected]}
                  onPress={() => setMaxWaitingMinutes(minutes)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.waitingOptionText, selected && styles.waitingOptionTextSelected]}>
                    {minutes} min
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <View style={styles.actionFooter}>
        <TouchableOpacity
          style={[styles.saveButton, publishing && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={publishing}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Text style={styles.saveButtonText}>
            {publishing ? 'Publishing ride...' : 'Publish ride'}
          </Text>
          <Ionicons name="arrow-forward" size={19} color={THEME.white} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.skipButton}
          onPress={handleSkip}
          disabled={publishing}
          accessibilityRole="button"
        >
          <Text style={styles.skipButtonText}>Publish without preferences</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// ------------------------------------
// Reusable UI components
// ------------------------------------

function SectionHeader({ icon, title, subtitle }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionIcon}>
        <Ionicons
          name={icon}
          size={21}
          color={THEME.primary}
        />
      </View>

      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.sectionSubtitle}>{subtitle}</Text>
      </View>
    </View>
  );
}

function FieldLabel({ children }) {
  return <Text style={styles.fieldLabel}>{children}</Text>;
}

function PreferenceRow({ icon, title, subtitle, children }) {
  return (
    <View style={styles.preferenceCard}>
      <View style={styles.preferenceIcon}>
        <Ionicons name={icon} size={19} color={THEME.primaryDark} />
      </View>
      <View style={styles.preferenceContent}>
        <Text style={styles.preferenceTitle}>{title}</Text>
        <Text style={styles.preferenceSubtitle}>{subtitle}</Text>
        <View style={styles.preferenceControl}>{children}</View>
      </View>
    </View>
  );
}

function OptionGroup({ value, onChange, options }) {
  return (
    <View style={styles.optionGroup}>
      {options.map((option) => {
        const selected = value === option.value;

        return (
          <TouchableOpacity
            key={option.value}
            style={[
              styles.option,
              selected && styles.optionSelected,
            ]}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
          >
            <Text
              style={[
                styles.optionText,
                selected && styles.optionTextSelected,
              ]}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ------------------------------------
// Styles
// ------------------------------------

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  glowA: {
    position: 'absolute',
    top: -90,
    right: -110,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: '#FFB45B',
    opacity: 0.72,
  },
  glowB: {
    position: 'absolute',
    bottom: 80,
    left: -165,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: THEME.primary,
    opacity: 0.92,
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 18,
  },

  scrollView: {
    flex: 1,
  },

  pageHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },

  progressPill: {
    backgroundColor: THEME.subtleSurface,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },

  progressText: {
    color: THEME.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: THEME.white,
    borderWidth: 1,
    borderColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 0,
  },

  title: {
    fontSize: 27,
    fontWeight: '800',
    color: THEME.text,
  },

  subtitle: {
    fontSize: 13,
    lineHeight: 20,
    color: THEME.textSecondary,
    marginTop: 7,
    marginBottom: 25,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 22,
    marginBottom: 14,
    gap: 11,
  },

  sectionIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: THEME.subtleSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sectionHeading: {
    flex: 1,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.text,
  },

  sectionSubtitle: {
    fontSize: 11,
    color: THEME.textSecondary,
    marginTop: 4,
    lineHeight: 16,
  },

  card: {
    backgroundColor: THEME.white,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 16,
    marginBottom: 12,
  },

  emptyStops: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: THEME.subtleSurface,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 13,
    marginBottom: 12,
  },

  emptyStopsText: {
    flex: 1,
    color: THEME.textSecondary,
    fontSize: 12,
  },

  stopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 17,
  },

  stopNumber: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: THEME.subtleSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },

  stopNumberText: {
    color: THEME.primary,
    fontWeight: '800',
  },

  stopTitle: {
    flex: 1,
    marginLeft: 10,
    fontSize: 15,
    fontWeight: '800',
    color: THEME.text,
  },

  removeButton: {
    padding: 7,
  },

  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.text,
    marginBottom: 7,
    marginTop: 12,
  },

  reasonInput: {
    marginTop: 10,
  },

  detailsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
  },

  detailsToggleText: {
    color: THEME.primary,
    fontSize: 12,
    fontWeight: '800',
  },

  stopDetails: {
    marginTop: 4,
  },

  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: THEME.primary,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: THEME.text,
    backgroundColor: THEME.surface,
    fontSize: 13,
  },

  multilineInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },

  twoColumns: {
    flexDirection: 'row',
    gap: 10,
  },

  column: {
    flex: 1,
  },

  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    paddingTop: 13,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
  },

  switchTextContainer: {
    flex: 1,
  },

  switchTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.text,
  },

  switchSubtitle: {
    fontSize: 11,
    color: THEME.textSecondary,
    marginTop: 4,
  },

  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.subtleSurface,
    borderRadius: 14,
    minHeight: 48,
    paddingVertical: 12,
    gap: 8,
  },

  addButtonText: {
    color: THEME.primary,
    fontSize: 13,
    fontWeight: '800',
  },

  preferenceCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: THEME.subtleSurface,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: THEME.line,
    padding: 12,
    marginBottom: 10,
  },

  preferenceIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: '#E3EFEC',
    alignItems: 'center',
    justifyContent: 'center',
  },

  preferenceContent: {
    flex: 1,
    minWidth: 0,
  },

  preferenceTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.text,
  },

  preferenceSubtitle: {
    fontSize: 11,
    color: THEME.textSecondary,
    marginTop: 4,
  },

  preferenceControl: {
    marginTop: 10,
  },

  optionGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },

  option: {
    borderWidth: 1,
    borderColor: THEME.textSecondary,
    borderRadius: 11,
    minHeight: 38,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.white,
  },

  optionSelected: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },

  optionText: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.textSecondary,
  },

  optionTextSelected: {
    color: THEME.white,
    fontWeight: '800',
  },

  smallLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: THEME.textSecondary,
    marginBottom: 7,
  },

  waitingTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.text,
  },

  waitingDescription: {
    fontSize: 12,
    color: THEME.textSecondary,
    lineHeight: 18,
    marginTop: 6,
  },

  waitingOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
    marginTop: 18,
  },

  waitingOption: {
    borderWidth: 1,
    borderColor: THEME.textSecondary,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: THEME.white,
  },

  waitingOptionSelected: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },

  waitingOptionText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textSecondary,
  },

  waitingOptionTextSelected: {
    color: THEME.white,
  },

  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: THEME.success,
    borderRadius: 16,
    minHeight: 52,
    paddingVertical: 14,
  },

  actionFooter: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
    backgroundColor: 'transparent',
    borderTopWidth: 1,
    borderTopColor: THEME.line,
  },

  saveButtonDisabled: {
    opacity: 0.7,
  },

  saveButtonText: {
    color: THEME.white,
    fontSize: 15,
    fontWeight: '800',
  },

  skipButton: {
    alignItems: 'center',
    paddingVertical: 9,
  },

  skipButtonText: {
    color: THEME.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
});
