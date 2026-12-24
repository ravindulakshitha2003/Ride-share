import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { MaterialCommunityIcons as Icon } from "@expo/vector-icons";

import { colors as C, dashboardColors as F, legacyPlaceInputColors } from "../../theme/colors";

// Photon = free OpenStreetMap search. No API key.
const PHOTON_URL = "https://photon.komoot.io/api/";
// Sri Lanka bounding box: minLng,minLat,maxLng,maxLat
const SL_BBOX = "79.4,5.8,82.0,9.95";
// Sri Lanka centre for location bias
const SL_LAT = 7.8;
const SL_LON = 80.7;
const MIN_CHARS = 3;
const DEBOUNCE_MS = 400;
const FETCH_TIMEOUT_MS = 8000;

// Photon feature -> { id, name, detail, latitude, longitude }
function toPlace(feature) {
  const p = feature.properties || {};
  const [lng, lat] = feature.geometry.coordinates; // Photon is [lng, lat]
  const name = p.name || p.street || p.city || "Unnamed place";
  const detail = [p.district || p.city, p.state]
    .filter((v, i, arr) => v && v !== name && arr.indexOf(v) === i)
    .join(", ");
  return {
    id: `${p.osm_type}${p.osm_id}`,
    name,
    detail,
    latitude: lat,
    longitude: lng,
  };
}

/**
 * Props
 *  label        "Pickup" / "Destination"
 *  color        dot colour
 *  value        text shown in the box (owned by the parent)
 *  onChangeText called when the user types (parent should clear its coordinates)
 *  onSelect     called with { name, latitude, longitude } when a suggestion is tapped
 *  onPickMap    called when the pin button is tapped
 *  hasCoords    true when the parent has coordinates for the current text
 *  appearance   "freshMobility" opts into the revised visual treatment
 */
export default function PlaceInput({
  label,
  color = legacyPlaceInputColors.blue,
  value,
  onChangeText,
  onSelect,
  onPickMap,
  hasCoords,
  appearance,
}) {
  const useFreshMobility = appearance === "freshMobility";
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [noResults, setNoResults] = useState(false);
  const [focused, setFocused] = useState(false);

  const timer = useRef(null);
  const controller = useRef(null);
  const cache = useRef({});

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      controller.current?.abort();
    },
    []
  );

  function search(text) {
    clearTimeout(timer.current);
    controller.current?.abort();

    const q = text.trim();
    if (q.length < MIN_CHARS) {
      setResults([]);
      setLoading(false);
      setNoResults(false);
      return;
    }

    if (cache.current[q]) {
      setResults(cache.current[q]);
      setNoResults(cache.current[q].length === 0);
      setLoading(false);
      return;
    }

    timer.current = setTimeout(async () => {
      const c = new AbortController();
      controller.current = c;

      // Auto-abort after FETCH_TIMEOUT_MS so the spinner doesn't hang forever
      const timeout = setTimeout(() => c.abort(), FETCH_TIMEOUT_MS);

      setLoading(true);
      try {
        const url = `${PHOTON_URL}?q=${encodeURIComponent(q)}&limit=6&lang=en&bbox=${SL_BBOX}&lat=${SL_LAT}&lon=${SL_LON}&zoom=8`;
        console.log("[PlaceInput] fetching:", url);
        const res = await fetch(url, { signal: c.signal });
        if (!res.ok) throw new Error(`Search error ${res.status}`);
        const data = await res.json();

        const seen = new Set();
        const places = (data.features || [])
          .map(toPlace)
          .filter((p) => (seen.has(p.id) ? false : seen.add(p.id)));

        console.log("[PlaceInput]", q, "→", places.length, "results");
        cache.current[q] = places;
        setResults(places);
        setNoResults(places.length === 0);
      } catch (e) {
        if (e.name !== "AbortError") {
          console.log("[PlaceInput] search failed:", e.message);
        } else {
          console.log("[PlaceInput] request aborted/timed-out for:", q);
        }
        setResults([]);
        setNoResults(true);
      } finally {
        clearTimeout(timeout);
        if (!c.signal.aborted) setLoading(false);
      }
    }, DEBOUNCE_MS);
  }

  function handleChange(text) {
    onChangeText?.(text);
    search(text);
  }

  function handleSelect(place) {
    onSelect?.({
      name: place.name,
      latitude: place.latitude,
      longitude: place.longitude,
    });
    setResults([]);
    setNoResults(false);
    Keyboard.dismiss();
  }

  const showList = focused && (loading || results.length > 0 || noResults);

  return (
    <View>
      <View style={[
        styles.box,
        useFreshMobility && freshMobilityStyles.box,
        focused && { borderColor: useFreshMobility ? F.primary : color },
      ]}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <View style={styles.inputWrap}>
          <Text style={[styles.label, useFreshMobility && freshMobilityStyles.label]}>{label}</Text>
          <TextInput
            style={[styles.input, useFreshMobility && freshMobilityStyles.input]}
            accessibilityLabel={useFreshMobility ? label : undefined}
            value={value}
            onChangeText={handleChange}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 600)}
            placeholder="Search a place"
            placeholderTextColor={useFreshMobility ? F.textSecondary : legacyPlaceInputColors.placeholder}
            autoCorrect={false}
            returnKeyType="search"
          />
        </View>

        {loading ? (
          <ActivityIndicator size="small" color={useFreshMobility ? F.primary : color} style={styles.right} />
        ) : hasCoords ? (
          <Text style={[styles.check, useFreshMobility && freshMobilityStyles.check]}>✓</Text>
        ) : null}

        <TouchableOpacity
          style={[styles.pinBtn, useFreshMobility && freshMobilityStyles.pinBtn]}
          onPress={onPickMap}
          accessibilityRole="button"
          accessibilityLabel={`Pick ${label} on map`}
        >
          {useFreshMobility ? (
            <Icon name="map-marker-outline" size={22} color={F.primary} />
          ) : (
            <Text style={styles.pin}>📍</Text>
          )}
        </TouchableOpacity>
      </View>

      {showList && (
        <View style={[styles.list, useFreshMobility && freshMobilityStyles.list]}>
          {loading && results.length === 0 && (
            <Text style={[styles.hint, useFreshMobility && freshMobilityStyles.hint]}>Searching...</Text>
          )}
          {noResults && !loading && (
            <Text style={[styles.hint, useFreshMobility && freshMobilityStyles.hint]}>No places found. Try another name or use the map.</Text>
          )}
          {results.map((p, i) => (
            <TouchableOpacity
              key={p.id}
              style={[
                styles.item,
                useFreshMobility && freshMobilityStyles.item,
                i > 0 && (useFreshMobility ? freshMobilityStyles.itemBorder : styles.itemBorder),
              ]}
              accessibilityRole={useFreshMobility ? "button" : undefined}
              onPress={() => handleSelect(p)}
              activeOpacity={0.7}
            >
              <Text style={[styles.itemName, useFreshMobility && freshMobilityStyles.itemName]}
                numberOfLines={useFreshMobility ? undefined : 1}>
                {p.name}
              </Text>
              {!!p.detail && (
                <Text style={[styles.itemDetail, useFreshMobility && freshMobilityStyles.itemDetail]}
                  numberOfLines={useFreshMobility ? undefined : 1}>
                  {p.detail}
                </Text>
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: legacyPlaceInputColors.border,
    paddingLeft: 14,
    paddingRight: 6,
    minHeight: 58,
  },
  dot: { width: 12, height: 12, borderRadius: 6, marginRight: 12 },
  inputWrap: { flex: 1, paddingVertical: 6 },
  label: { fontSize: 11, fontWeight: "600", color: legacyPlaceInputColors.muted },
  input: { fontSize: 16, fontWeight: "600", color: legacyPlaceInputColors.text, paddingVertical: 2 },
  right: { marginRight: 6 },
  check: { color: legacyPlaceInputColors.success, fontSize: 16, fontWeight: "800", marginRight: 6 },
  pinBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: legacyPlaceInputColors.control,
    alignItems: "center",
    justifyContent: "center",
  },
  pin: { fontSize: 18 },

  list: {
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: legacyPlaceInputColors.border,
    marginTop: 6,
    overflow: "hidden",
  },
  hint: { padding: 14, fontSize: 13, color: legacyPlaceInputColors.muted },
  item: { paddingVertical: 11, paddingHorizontal: 14 },
  itemBorder: { borderTopWidth: 1, borderTopColor: legacyPlaceInputColors.divider },
  itemName: { fontSize: 15, fontWeight: "700", color: legacyPlaceInputColors.text },
  itemDetail: { fontSize: 12, color: legacyPlaceInputColors.muted, marginTop: 2 },
});

const freshMobilityStyles = StyleSheet.create({
  box: {
    backgroundColor: F.surface,
    borderColor: F.border,
    borderRadius: 12,
    minHeight: 56,
  },
  label: { fontSize: 12, color: F.textSecondary },
  input: { color: F.textPrimary },
  check: { color: F.success },
  pinBtn: {
    width: 44,
    height: 44,
    backgroundColor: F.secondary,
    marginVertical: 4,
  },
  list: { backgroundColor: F.surface, borderColor: F.border },
  hint: { color: F.textSecondary },
  item: { minHeight: 48, justifyContent: "center" },
  itemBorder: { borderTopWidth: 1, borderTopColor: F.border },
  itemName: { color: F.textPrimary },
  itemDetail: { color: F.textSecondary },
});
