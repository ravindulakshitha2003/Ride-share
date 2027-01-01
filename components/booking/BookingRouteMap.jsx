import { useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { dashboardColors as C } from '../../theme/colors';

// Convert real coordinates without replacing missing values with zero.
function coordinate(point) {
  if (point?.latitude == null || point?.longitude == null) return null;
  const latitude = Number(point.latitude);
  const longitude = Number(point.longitude);
  return Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
    ? { latitude, longitude } : null;
}

// Render the published route and distinct booking markers, with a readable text fallback.
export default function BookingRouteMap({ booking }) {
  const [expanded, setExpanded] = useState(false);
  const map = useRef(null);
  const route = useMemo(() => {
    const geometry = booking.ride?.routeGeometry;
    if (geometry?.type !== 'LineString' || !Array.isArray(geometry.coordinates)) return [];
    const points = geometry.coordinates.filter(Array.isArray).map(([longitude, latitude]) => coordinate({ latitude, longitude })).filter(Boolean);
    const step = Math.max(1, Math.ceil(points.length / 1000));
    return points.filter((_, index) => index % step === 0 || index === points.length - 1);
  }, [booking.ride?.routeGeometry]);
  const markers = [
    ['Driver origin', booking.ride?.origin, C.primary],
    ['Driver destination', booking.ride?.destination, C.primary],
    ['Pickup', booking.pickup, C.success],
    ['Drop-off', booking.dropoff, C.accent],
    ['Passenger origin', booking.passengerJourney?.origin, C.grey],
    ['Passenger destination', booking.passengerJourney?.destination, C.grey],
  ].reduce((items, [title, point, color]) => {
    const position = coordinate(point);
    if (!position) return items;
    const existing = items.find(item => item.position.latitude === position.latitude && item.position.longitude === position.longitude);
    if (existing) existing.title += ' / ' + title;
    else items.push({ title, position, color, name: point.name });
    return items;
  }, []);
  const points = [...route, ...markers.map(marker => marker.position)];
  // Fit both the published route and all available booking locations.
  const fit = () => {
    if (points.length > 1) map.current?.fitToCoordinates(points, { edgePadding: { top: 32, bottom: 32, left: 32, right: 32 }, animated: false });
  };
  if (!points.length) return <Text style={styles.meta}>Map unavailable. Review the location details above.</Text>;
  const mapContent = (
    <MapView ref={map} style={expanded ? styles.fullMap : styles.map} onMapReady={fit}
      initialRegion={{ ...points[0], latitudeDelta: 0.04, longitudeDelta: 0.04 }}>
      {route.length > 1 && <Polyline coordinates={route} strokeColor={C.primary} strokeWidth={4} />}
      {markers.map(marker => <Marker key={marker.title} coordinate={marker.position} title={marker.title}
        description={marker.name} pinColor={marker.color} />)}
    </MapView>
  );
  return (
    <View style={styles.container}>
      {!expanded && mapContent}
      <Text style={styles.meta}>Teal: driver route | Green: pickup | Orange: drop-off | Grey: passenger points</Text>
      {route.length < 2 && <Text style={styles.meta}>Published route geometry unavailable</Text>}
      <Pressable onPress={() => setExpanded(true)} accessibilityRole="button" style={styles.button}>
        <Text style={styles.link}>Expand map</Text>
      </Pressable>
      <Modal visible={expanded} onRequestClose={() => setExpanded(false)}>
        <SafeAreaView style={styles.full}>
          <Pressable onPress={() => setExpanded(false)} accessibilityRole="button" style={styles.button}>
            <Text style={styles.link}>Close map</Text>
          </Pressable>
          {expanded && mapContent}
        </SafeAreaView>
      </Modal>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { marginTop: 12 },
  map: { height: 220, borderRadius: 12 },
  full: { flex: 1, backgroundColor: C.surface },
  fullMap: { flex: 1 },
  meta: { color: C.textSecondary, fontSize: 12, marginTop: 8 },
  button: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  link: { color: C.primary, fontWeight: '700' },
});
