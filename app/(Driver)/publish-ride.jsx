/**
 * publish-ride.jsx
 * ---------------------------------------------------------------------------
 * Step 1 of publishing a ride: choose pickup, destination and a route.
 * The chosen route is saved in RouteContext and the next page (Rideinfoscreen)
 * sends everything to the backend.
 *
 * Look and feel: same as the Add Vehicle page (gradient background, white
 * cards, rounded buttons, icons).
 * Colours:      every colour comes from ../../theme/colors
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons as Icon } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { dashboardColors as colors } from "../../theme/colors";
import { useRoute } from "../../context/RouteContext";
import { setMapPickerSelectionHandler } from "../../context/mapNavigation";
import PlaceInput from "../../components/map/PlaceInput";

const OSRM_BASE = "https://router.project-osrm.org/route/v1/driving";
const TIMEOUT_MS = 30000;

// ─────────────── Style tokens (same as Add Vehicle) ───────────────

const R = { sm: 12, md: 16, lg: 24, xl: 28, pill: 999 };
const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const SHADOW = Platform.select({
  ios: {
    shadowColor: colors.primary,
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
  },
  android: { elevation: 6, shadowColor: colors.primary },
  default: {},
});
const MAX_W = 560;

// How far (px) the Continue button sits above the system navigation bar.
// Increase this number to lift the button higher.
const BOTTOM_LIFT = 70;
const useBottomSpace = () => {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom, SP.lg) + BOTTOM_LIFT;
};

// ─────────────── Helpers ───────────────

const toMapPoints = (coords) =>
  coords.map(([lng, lat]) => ({ latitude: lat, longitude: lng }));

function formatDuration(min) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

// ─────────────── Screen ───────────────

// Choose and save a driving route before starting the publishing form.
export default function PublishRideScreen() {
  const router = useRouter();
  const mapRef = useRef(null);
  const bottomSpace = useBottomSpace();
  const { saveRoute, clearRoute } = useRoute();

  // ---------- locations ----------
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [originCoordinates, setOriginCoordinates] = useState(null);
  const [destinationCoordinates, setDestinationCoordinates] = useState(null);

  // ---------- routes ----------
  const [status, setStatus] = useState("idle"); // idle | loading | ready | error
  const [errorText, setErrorText] = useState("");
  const [routes, setRoutes] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  // The map starts locked so the page scrolls smoothly. Unlock it to zoom or drag the map.
  const [mapUnlocked, setMapUnlocked] = useState(false);

  const requestUrl = useMemo(() => {
    if (!originCoordinates || !destinationCoordinates) return null;
    return (
      `${OSRM_BASE}/${originCoordinates.longitude},${originCoordinates.latitude};` +
      `${destinationCoordinates.longitude},${destinationCoordinates.latitude}` +
      `?alternatives=true&overview=full&geometries=geojson`
    );
  }, [originCoordinates, destinationCoordinates]);

  // Find routes whenever the places change
  useEffect(() => {
    setRoutes([]);
    setSelectedIndex(0);
    setErrorText("");
    clearRoute(); // previously saved route is no longer valid

    if (!requestUrl) {
      setStatus("idle");
      return;
    }

    if (
      originCoordinates.latitude === destinationCoordinates.latitude &&
      originCoordinates.longitude === destinationCoordinates.longitude
    ) {
      setStatus("error");
      setErrorText("Pickup and destination are the same. Please choose two different places.");
      return;
    }

    setStatus("loading");
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, TIMEOUT_MS);

    (async () => {
      try {
        const res = await fetch(requestUrl, { signal: controller.signal });
        if (!res.ok) throw new Error(`Route service error ${res.status}`);
        const data = await res.json();

        if (data.code !== "Ok" || !data.routes?.length) {
          throw new Error(data.message || `No route found (${data.code})`);
        }

        const parsed = data.routes.map((r, i) => {
          const km = r.distance / 1000;
          return {
            index: i,
            isAlternative: i > 0,
            distanceKm: Number(km.toFixed(1)),
            durationMinutes: Math.round(r.duration / 60),
            points: toMapPoints(r.geometry.coordinates),
            // Raw route values. These are sent to the backend as they are.
            geometry: r.geometry, // GeoJSON LineString [[lng, lat], ...]
            distanceMeters: r.distance,
            durationSeconds: r.duration,
          };
        });

        setRoutes(parsed);
        setSelectedIndex(0);
        setStatus("ready");
      } catch (e) {
        // Cancelled because the places changed: a newer search is already running
        if (e.name === "AbortError" && !timedOut) return;
        console.log("[Route search] Failed:", e.message); // technical detail stays in the log only
        setErrorText(
          timedOut
            ? "This is taking too long. Please check your internet and try again."
            : "We could not find a route between these places. Please try again."
        );
        setStatus("error");
      } finally {
        clearTimeout(timer);
      }
    })();

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [requestUrl, reloadKey, clearRoute]);

  // Put the map back on the route (or on both places if no route yet)
  const resetMap = useCallback(() => {
    const spots = routes.length
      ? routes.flatMap((r) => r.points)
      : [originCoordinates, destinationCoordinates].filter(Boolean);
    if (!spots.length) return;
    mapRef.current?.fitToCoordinates(spots, {
      edgePadding: { top: 50, right: 40, bottom: 50, left: 40 },
      animated: true,
    });
  }, [routes, originCoordinates, destinationCoordinates]);

  // Zoom the map so every route is visible as soon as routes are found
  useEffect(() => {
    if (status !== "ready" || !routes.length) return;
    const t = setTimeout(resetMap, 300);
    return () => clearTimeout(t);
  }, [status, routes, resetMap]);

  // ---------- handlers ----------
  function openMapPicker(type) {
    const isOrigin = type === "origin";
    const setCoords = isOrigin ? setOriginCoordinates : setDestinationCoordinates;
    const setName = isOrigin ? setOrigin : setDestination;

    setMapPickerSelectionHandler((location) => {
      setCoords({ latitude: location.latitude, longitude: location.longitude });
      setName(
        location.placeName ||
          `Selected location (${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)})`
      );
    });

    const initial = isOrigin ? originCoordinates : destinationCoordinates;
    router.push({
      pathname: "/map-picker",
      params: {
        latitude: String(initial?.latitude ?? 6.9934),
        longitude: String(initial?.longitude ?? 81.055),
        placeName: isOrigin ? origin : destination,
      },
    });
  }

  function swapLocations() {
    setOrigin(destination);
    setDestination(origin);
    setOriginCoordinates(destinationCoordinates);
    setDestinationCoordinates(originCoordinates);
  }

  function handleContinue() {
    if (saving) return;

    if (!origin.trim() || !destination.trim()) {
      return Alert.alert("Missing place", "Please choose both pickup and destination.");
    }
    if (!originCoordinates || !destinationCoordinates) {
      return Alert.alert("Choose places from the list", "Please pick both places from the suggestions or on the map.");
    }
    if (status !== "ready" || !selected) {
      return Alert.alert("Route not ready", "Please wait until the route is found.");
    }

    try {
      setSaving(true);

      // Save the chosen route so the next page can use it.
      saveRoute({
        origin: {
          placeName: origin.trim(),
          latitude: Number(originCoordinates.latitude),
          longitude: Number(originCoordinates.longitude),
        },
        destination: {
          placeName: destination.trim(),
          latitude: Number(destinationCoordinates.latitude),
          longitude: Number(destinationCoordinates.longitude),
        },
        geometry: selected.geometry,
        distanceMeters: selected.distanceMeters,
        durationSeconds: selected.durationSeconds,
        distanceKm: selected.distanceKm,
        durationMinutes: selected.durationMinutes,
        savedAt: new Date().toISOString(),
      });

      router.push({
        pathname: "/Rideinfoscreen",
      });
    } catch (e) {
      console.error("Save route error:", e);
      Alert.alert("Could not save the route", "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  // ---------- derived ----------
  const drawOrder = useMemo(
    () => [...routes].sort((a, b) => (a.index === selectedIndex) - (b.index === selectedIndex)),
    [routes, selectedIndex]
  );
  const selected = routes[selectedIndex];
  const bothPicked = !!originCoordinates && !!destinationCoordinates;
  const canContinue = status === "ready" && !saving;

  return (
    <View style={[styles.flex, { backgroundColor: colors.surface }]} >
      <View pointerEvents="none" style={styles.glowA} />
      <View pointerEvents="none" style={styles.glowB} />

      <SafeAreaView edges={["top", "left", "right"]} style={styles.flex}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

        <View style={styles.shell}>
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Header treatment follows the passenger Explore screen. */}
            <View style={styles.headerBanner}>
              <View style={styles.headerTopRow}>
                <Pressable
                  onPress={() => router.back()}
                  accessibilityRole="button"
                  accessibilityLabel="Go back"
                  style={styles.backBtn}
                >
                  <Icon name="arrow-left" size={22} color={colors.white} />
                </Pressable>
                <View style={styles.stepPill}>
                  <Text style={styles.stepText}>STEP 1 OF 3</Text>
                </View>
              </View>
              <Text accessibilityRole="header" style={styles.h1}>Publish a ride</Text>
              <Text style={styles.sub}>Choose your route</Text>
              <View style={styles.roadAccent}>
                <Icon name="car-side" size={19} color={colors.accent} />
                <View style={styles.roadLine} />
              </View>
            </View>

            {/* route fields and preview */}
            <View style={[styles.card, styles.routePanel]}>
              <View style={styles.inputsCard}>
                <PlaceInput
                  appearance="freshMobility"
                  label="Pickup"
                  color={colors.success}
                  value={origin}
                  hasCoords={!!originCoordinates}
                  onChangeText={(t) => {
                    setOrigin(t);
                    setOriginCoordinates(null);
                  }}
                  onSelect={(p) => {
                    setOrigin(p.name);
                    setOriginCoordinates({ latitude: p.latitude, longitude: p.longitude });
                  }}
                  onPickMap={() => openMapPicker("origin")}
                />

                <Pressable
                  style={styles.swapBtn}
                  onPress={swapLocations}
                  accessibilityRole="button"
                  accessibilityLabel="Swap pickup and destination"
                >
                  <Icon name="swap-vertical" size={22} color={colors.primary} />
                </Pressable>

                <PlaceInput
                  appearance="freshMobility"
                  label="Destination"
                  color={colors.error}
                  value={destination}
                  hasCoords={!!destinationCoordinates}
                  onChangeText={(t) => {
                    setDestination(t);
                    setDestinationCoordinates(null);
                  }}
                  onSelect={(p) => {
                    setDestination(p.name);
                    setDestinationCoordinates({ latitude: p.latitude, longitude: p.longitude });
                  }}
                  onPickMap={() => openMapPicker("destination")}
                />
              </View>

              <View style={styles.mapWrap}>
                <MapView
                  ref={mapRef}
                  style={StyleSheet.absoluteFill}
                  initialRegion={{ latitude: 7.5, longitude: 80.7, latitudeDelta: 3, longitudeDelta: 3 }}
                  scrollEnabled={mapUnlocked}
                  zoomEnabled={mapUnlocked}
                  rotateEnabled={mapUnlocked}
                  pitchEnabled={mapUnlocked}
                  toolbarEnabled={false}
                >
                  {originCoordinates && (
                    <Marker coordinate={originCoordinates} title={origin} pinColor={colors.success} />
                  )}
                  {destinationCoordinates && (
                    <Marker coordinate={destinationCoordinates} title={destination} pinColor={colors.error} />
                  )}
                  {drawOrder.map((r) => {
                    const isSelected = r.index === selectedIndex;
                    return (
                      <Polyline
                        key={`${r.index}-${isSelected}`}
                        coordinates={r.points}
                        strokeColor={isSelected ? colors.primary : colors.disabledText}
                        strokeWidth={isSelected ? 5 : 3}
                        tappable
                        onPress={() => setSelectedIndex(r.index)}
                        zIndex={isSelected ? 2 : 1}
                      />
                    );
                  })}
                </MapView>

                {!bothPicked && status === "idle" && (
                  <View pointerEvents="none" style={styles.mapEmptyState}>
                    <Icon name="map-marker-path" size={28} color={colors.primary} />
                    <Text style={styles.mapEmptyText}>Choose both places to preview your route</Text>
                  </View>
                )}

                <View style={styles.mapButtons}>
                  <Pressable
                    onPress={() => setMapUnlocked((v) => !v)}
                    accessibilityRole="button"
                    accessibilityLabel={mapUnlocked ? "Lock map" : "Move map"}
                    style={[styles.mapBtn, mapUnlocked && styles.mapBtnOn]}
                  >
                    <Icon
                      name={mapUnlocked ? "lock-outline" : "cursor-move"}
                      size={16}
                      color={mapUnlocked ? colors.white : colors.primary}
                    />
                    <Text style={[styles.mapBtnText, mapUnlocked && { color: colors.white }]}>
                      {mapUnlocked ? "Lock map" : "Move map"}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={resetMap}
                    accessibilityRole="button"
                    accessibilityLabel="Reset map to the route"
                    style={[styles.mapBtn, { marginTop: SP.sm }]}
                  >
                    <Icon name="crosshairs-gps" size={16} color={colors.primary} />
                    <Text style={styles.mapBtnText}>Reset</Text>
                  </Pressable>
                </View>

                {status === "loading" && (
                  <View style={styles.overlay}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={styles.overlayText}>Finding the best routes...</Text>
                  </View>
                )}
                {status === "error" && (
                  <View style={styles.overlay}>
                    <Icon name="alert-circle-outline" size={28} color={colors.error} />
                    <Text style={styles.errorText}>{errorText}</Text>
                    <TouchableOpacity
                      style={styles.retryBtn}
                      onPress={() => setReloadKey((k) => k + 1)}
                      accessibilityRole="button"
                    >
                      <Text style={styles.retryText}>Try again</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {status === "ready" && selected && (
                <>
                  <View style={styles.summary}>
                    <View style={styles.stat}>
                      <Text style={styles.statLabel}>Distance</Text>
                      <Text style={styles.statValue}>{selected.distanceKm} km</Text>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.stat}>
                      <Text style={styles.statLabel}>Drive time</Text>
                      <Text style={styles.statValue}>{formatDuration(selected.durationMinutes)}</Text>
                    </View>
                  </View>
                  <Text style={styles.priceHint}>Set your per-seat price on the next step.</Text>
                </>
              )}
            </View>

            {!bothPicked && (
              <View style={styles.needed} accessibilityLiveRegion="polite">
                <Icon name="information-outline" size={16} color={colors.textMuted} />
                <Text style={styles.neededText}>
                  Pick a place from the list, or use the pin button, for both places to see routes.
                </Text>
              </View>
            )}

            {/* Route options appear after the selected places return real routes. */}
            {routes.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Route options</Text>
                {routes.map((r) => {
                  const isSelected = r.index === selectedIndex;
                  return (
                    <Pressable
                      key={r.index}
                      style={[styles.routeCard, isSelected && styles.routeCardOn]}
                      onPress={() => setSelectedIndex(r.index)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={r.isAlternative ? `Alternative route ${r.index}` : "Recommended route"}
                    >
                      <View
                        style={[
                          styles.swatch,
                          { backgroundColor: isSelected ? colors.primary : colors.disabledText },
                        ]}
                      />
                      <View style={styles.flex}>
                        <Text style={styles.routeTitle}>
                          {r.isAlternative ? `Alternative route ${r.index}` : "Recommended route"}
                        </Text>
                        <Text style={styles.routeSub}>
                          {r.distanceKm} km  •  {formatDuration(r.durationMinutes)}
                        </Text>
                      </View>
                      <View style={[styles.radio, isSelected && styles.radioOn]}>
                        {isSelected && <Icon name="check" size={16} color={colors.white} />}
                      </View>
                    </Pressable>
                  );
                })}
              </>
            )}
          </ScrollView>

          {/* Continue button, lifted above the system navigation bar */}
          <View style={[styles.bottomBar, { paddingBottom: bottomSpace }]}>
            <Pressable
              onPress={handleContinue}
              disabled={!canContinue}
              accessibilityRole="button"
              accessibilityLabel="Continue"
              accessibilityState={{ disabled: !canContinue }}
              style={[styles.btn, !canContinue && { opacity: 0.45 }]}
            >
              {saving ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <View style={styles.row}>
                  <Text style={styles.btnText}>Continue</Text>
                  <Icon name="arrow-right" size={20} color={colors.white} style={{ marginLeft: SP.sm }} />
                </View>
              )}
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

// ─────────────── Styles ───────────────

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center" },
  shell: { flex: 1, width: "100%", maxWidth: MAX_W, alignSelf: "center", paddingHorizontal: 20 },
  content: { paddingTop: SP.xs, paddingBottom: SP.xl },

  // soft background circles (same as Add Vehicle)
  glowA: {
    position: "absolute",
    top: -90,
    right: -110,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "#FFB45B",
    opacity: 0.72,
  },
  glowB: {
    position: "absolute",
    bottom: 80,
    left: -165,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: colors.primary,
    opacity: 0.92,
  },

  // Explore-matched teal publish header
  headerBanner: {
    backgroundColor: colors.primary,
    borderRadius: 22,
    padding: SP.lg,
    marginTop: SP.xs,
    marginBottom: SP.lg,
    minHeight: 158,
    overflow: "hidden",
  },
  headerTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: SP.sm },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FFFFFF22",
    alignItems: "center",
    justifyContent: "center",
  },
  stepPill: { backgroundColor: colors.surface, borderRadius: R.pill, paddingHorizontal: SP.md, paddingVertical: SP.xs + 1 },
  stepText: { color: colors.primary, fontSize: 11, fontWeight: "800", letterSpacing: 0.3 },
  h1: { fontSize: 24, lineHeight: 29, fontWeight: "800", color: colors.white, letterSpacing: -0.3 },
  sub: { fontSize: 14, lineHeight: 19, color: colors.white, marginTop: 2, opacity: 0.94 },
  roadAccent: { flexDirection: "row", alignItems: "center", marginTop: SP.md },
  roadLine: { height: 2, flex: 1, backgroundColor: colors.accent, marginLeft: SP.sm },

  // cards
  card: { backgroundColor: colors.surface, borderRadius: R.lg, padding: SP.md, borderWidth: 1, borderColor: colors.border },
  routePanel: { zIndex: 5 },
  inputsCard: { zIndex: 5 }, // keeps the suggestion list above the map
  swapBtn: {
    alignSelf: "flex-end",
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.tint,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: SP.xs,
    zIndex: 2,
  },

  // helper text
  needed: { flexDirection: "row", alignItems: "flex-start", marginTop: SP.lg, paddingHorizontal: SP.xs },
  neededText: { flex: 1, marginLeft: SP.sm, fontSize: 13, color: colors.textMuted },

  // map
  mapWrap: {
    height: 178,
    borderRadius: R.md,
    overflow: "hidden",
    marginTop: SP.md,
    backgroundColor: colors.tint,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  mapButtons: { position: "absolute", top: SP.md, right: SP.md, alignItems: "flex-end" },
  mapEmptyState: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SP.xxl,
    backgroundColor: "#FFFFFF99",
  },
  mapEmptyText: { color: colors.textSecondary, fontSize: 12, fontWeight: "700", textAlign: "center", marginTop: SP.xs },
  mapBtn: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 34,
    paddingHorizontal: SP.sm,
    borderRadius: R.pill,
    backgroundColor: colors.surface,
  },
  mapBtnOn: { backgroundColor: colors.primary },
  mapBtnText: { marginLeft: 5, fontSize: 11, fontWeight: "700", color: colors.primary },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: `${colors.background}E6`,
    alignItems: "center",
    justifyContent: "center",
    padding: SP.xl,
  },
  overlayText: { marginTop: SP.md, fontSize: 14, fontWeight: "600", color: colors.text },
  errorText: {
    marginTop: SP.sm,
    fontSize: 14,
    lineHeight: 20,
    color: colors.error,
    fontWeight: "700",
    textAlign: "center",
  },
  retryBtn: {
    marginTop: SP.md,
    backgroundColor: colors.text,
    paddingHorizontal: SP.xxl,
    minHeight: 44,
    justifyContent: "center",
    borderRadius: R.md,
  },
  retryText: { color: colors.white, fontWeight: "700", fontSize: 15 },

  // route summary
  summary: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.secondary,
    borderRadius: R.md,
    paddingVertical: SP.sm,
    paddingHorizontal: SP.xs,
    marginTop: SP.md,
  },
  stat: { flex: 1, alignItems: "center", paddingHorizontal: 2 },
  statValue: { fontSize: 12, fontWeight: "800", color: colors.text, marginTop: 2, textAlign: "center" },
  statLabel: { fontSize: 10, color: colors.textMuted, textAlign: "center" },
  statDivider: { width: 1, height: 30, backgroundColor: colors.border },
  priceHint: { color: colors.textMuted, fontSize: 11, marginTop: SP.sm, textAlign: "center" },

  // route choices
  sectionTitle: { marginTop: SP.lg, marginBottom: SP.xs, fontSize: 16, fontWeight: "800", color: colors.text },
  routeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: R.md,
    padding: SP.md,
    marginTop: SP.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  routeCardOn: { backgroundColor: colors.surface, borderColor: colors.primary },
  swatch: { width: 4, height: 34, borderRadius: 2, marginRight: SP.md },
  routeTitle: { fontSize: 14, fontWeight: "700", color: colors.text },
  routeSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOn: { backgroundColor: colors.primary, borderColor: colors.primary },

  // bottom button (same as Add Vehicle "Next" button)
  bottomBar: { paddingTop: SP.md },
  btn: {
    height: 52,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 44,
  },
  btnText: { color: colors.white, fontSize: 16, fontWeight: "700" },
});
