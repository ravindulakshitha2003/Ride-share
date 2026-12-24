
import React, { useState, useRef } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";

import { completeMapPickerSelection } from "../context/mapNavigation";
import { searchPlaces } from "../api/mapApi";

import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Keyboard,
} from "react-native";

import { WebView } from "react-native-webview";
import { SafeAreaView } from "react-native-safe-area-context";
import { dashboardColors as C } from "../theme/colors";


const INITIAL_LAT = 9.6615;
const INITIAL_LNG = 80.0255;

function createMapHtml(latitude, longitude) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport"
    content="width=device-width, initial-scale=1.0, maximum-scale=1.0">

  <link
    rel="stylesheet"
    href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
  />

  <style>
    html, body, #map {
      height: 100%;
      width: 100%;
      margin: 0;
      padding: 0;
    }
  </style>
</head>

<body>
  <div id="map"></div>

  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>

  <script>
    const initialLat = ${Number(latitude)};
    const initialLng = ${Number(longitude)};

    const map = L.map("map").setView(
      [initialLat, initialLng],
      12
    );

    L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors"
      }
    ).addTo(map);

    let marker = L.marker(
      [initialLat, initialLng],
      { draggable: true }
    ).addTo(map);

    function sendLocation(lat, lng) {
      window.ReactNativeWebView.postMessage(
        JSON.stringify({
          type: "locationSelected",
          latitude: lat,
          longitude: lng
        })
      );
    }

    map.on("click", function(event) {
      marker.setLatLng(event.latlng);

      sendLocation(
        event.latlng.lat,
        event.latlng.lng
      );
    });

    marker.on("dragend", function(event) {
      const position = event.target.getLatLng();

      sendLocation(
        position.lat,
        position.lng
      );
    });

    window.moveMapTo = function(lat, lng) {
      const position = [lat, lng];

      marker.setLatLng(position);
      map.setView(position, 15);

      sendLocation(lat, lng);
    };

    window.ReactNativeWebView.postMessage(
      JSON.stringify({ type: "mapReady" })
    );
  </script>
</body>
</html>
`;
}

// Allow a place to be selected using search or the interactive map.
export default function MapPickerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const mapRef = useRef(null);

  const initialLat = Number(params.latitude);
  const initialLng = Number(params.longitude);

  const [location, setLocation] = useState(() => ({
    latitude: Number.isFinite(initialLat)
      ? initialLat
      : INITIAL_LAT,

    longitude: Number.isFinite(initialLng)
      ? initialLng
      : INITIAL_LNG,

    placeName: params.placeName || "",
  }));

  const [searchText, setSearchText] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [searchError, setSearchError] = useState("");

  // Search places through backend.
  async function searchPlaces() {
    const query = searchText.trim();

    if (query.length < 3) {
      setSearchError("Enter at least 3 characters.");
      setResults([]);
      return;
    }

    Keyboard.dismiss();

    try {
      setSearching(true);
      setSearchError("");
      setResults([]);

      const places = await searchPlaces(query);
      setResults(places);

      if (places.length === 0) {
        setSearchError("No matching places found.");
      }

    } catch (error) {
      console.error("Place search error:", error);

      setSearchError(
        error.message || "Unable to search places."
      );

    } finally {
      setSearching(false);
    }
  }

  // Select a search result.
  function selectPlace(place) {
    const latitude = Number(place.latitude);
    const longitude = Number(place.longitude);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      setSearchError("Invalid location coordinates.");
      return;
    }

    const selectedLocation = {
      latitude,
      longitude,
      placeName: place.placeName || "",
    };

    setLocation(selectedLocation);
    setSearchText(selectedLocation.placeName);
    setResults([]);
    setSearchError("");

    Keyboard.dismiss();

    const javascript = `
      if (window.moveMapTo) {
        window.moveMapTo(
          ${latitude},
          ${longitude}
        );
      }
      true;
    `;

    mapRef.current?.injectJavaScript(javascript);
  }

  // Receive messages from Leaflet.
  function handleMapMessage(event) {
    try {
      const data = JSON.parse(event.nativeEvent.data);

      if (data.type === "mapReady") {
        setMapReady(true);
        return;
      }

      if (
        data.type === "locationSelected" &&
        Number.isFinite(data.latitude) &&
        Number.isFinite(data.longitude)
      ) {
        setLocation({
          latitude: data.latitude,
          longitude: data.longitude,
          placeName: "",
        });
      }

    } catch (error) {
      console.warn("Map message error:", error);
    }
  }

  // Confirm selected location.
  function confirmLocation() {
    if (!mapReady) return;

    completeMapPickerSelection(location);
    router.back();
  }

  return (
    <SafeAreaView
      style={styles.container}
      edges={["top", "bottom"]}
    >

      {/* Search section */}
      <View style={styles.searchPanel}>

        <Text style={styles.title}>
          Search your location
        </Text>

        <View style={styles.searchRow}>

          <TextInput
            style={styles.searchInput}
            placeholder="Search Jaffna, Colombo, Vavuniya..."
            value={searchText}
            onChangeText={(text) => {
              setSearchText(text);
              setSearchError("");
              setResults([]);
            }}
            onSubmitEditing={searchPlaces}
            returnKeyType="search"
          />

          <TouchableOpacity
            style={styles.searchButton}
            onPress={searchPlaces}
            disabled={searching}
          >
            {searching ? (
              <ActivityIndicator color={C.surface} />
            ) : (
              <Text style={styles.searchButtonText}>
                Search
              </Text>
            )}
          </TouchableOpacity>

        </View>

        {!!searchError && (
          <Text style={styles.errorText}>
            {searchError}
          </Text>
        )}

        {/* Search results */}
        {results.length > 0 && (
          <FlatList
            data={results}
            keyExtractor={(item, index) =>
              `${item.latitude}-${item.longitude}-${index}`
            }
            style={styles.resultsList}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.resultItem}
                onPress={() => selectPlace(item)}
              >
                <Text style={styles.resultTitle}>
                  {item.placeName}
                </Text>

                <Text style={styles.resultCoordinates}>
                  {Number(item.latitude).toFixed(5)},
                  {" "}
                  {Number(item.longitude).toFixed(5)}
                </Text>
              </TouchableOpacity>
            )}
          />
        )}

      </View>

      {/* Leaflet map */}
      <View style={styles.mapContainer}>

        <WebView
          ref={mapRef}
          style={styles.map}
          originWhitelist={["*"]}
          source={{
            html: createMapHtml(
              location.latitude,
              location.longitude
            ),
          }}
          javaScriptEnabled
          domStorageEnabled
          onMessage={handleMapMessage}
        />

      </View>

      {/* Confirmation panel */}
      <View style={styles.bottomPanel}>

        <Text style={styles.confirmTitle}>
          Confirm your location
        </Text>

        {!!location.placeName && (
          <Text
            style={styles.placeName}
            numberOfLines={2}
          >
            {location.placeName}
          </Text>
        )}

        <Text style={styles.coordinates}>
          Latitude: {location.latitude.toFixed(5)}
          {"\n"}
          Longitude: {location.longitude.toFixed(5)}
        </Text>

        <TouchableOpacity
          style={[
            styles.confirmButton,
            !mapReady && styles.disabledButton,
          ]}
          onPress={confirmLocation}
          disabled={!mapReady}
        >
          <Text style={styles.confirmButtonText}>
            {mapReady
              ? "Confirm location"
              : "Loading map..."}
          </Text>
        </TouchableOpacity>

      </View>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.surface,
  },

  searchPanel: {
    padding: 14,
    backgroundColor: C.surface,
    zIndex: 2,
  },

  title: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 10,
    color: C.textPrimary,
  },

  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  searchInput: {
    flex: 1,
    height: 46,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
    color: C.textPrimary,
  },

  searchButton: {
    height: 46,
    paddingHorizontal: 16,
    backgroundColor: C.primary,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },

  searchButtonText: {
    color: C.surface,
    fontWeight: "700",
  },

  resultsList: {
    maxHeight: 180,
    marginTop: 8,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
  },

  resultItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },

  resultTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: C.textPrimary,
  },

  resultCoordinates: {
    marginTop: 4,
    fontSize: 11,
    color: C.textSecondary,
  },

  errorText: {
    marginTop: 8,
    color: C.danger,
    fontSize: 12,
  },

  mapContainer: {
    flex: 1,
    overflow: "hidden",
  },

  map: {
    flex: 1,
  },

  bottomPanel: {
    padding: 16,
    backgroundColor: C.surface,
  },

  confirmTitle: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 6,
    color: C.textPrimary,
  },

  placeName: {
    fontSize: 12,
    color: C.primary,
    marginBottom: 8,
  },

  coordinates: {
    fontSize: 13,
    lineHeight: 21,
    marginBottom: 12,
    color: C.textSecondary,
  },

  confirmButton: {
    backgroundColor: C.primary,
    padding: 15,
    borderRadius: 12,
    alignItems: "center",
  },

  disabledButton: {
    opacity: 0.6,
  },

  confirmButtonText: {
    color: C.surface,
    fontWeight: "700",
  },
});
