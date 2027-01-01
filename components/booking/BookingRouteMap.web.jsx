import { Text } from 'react-native';
import { dashboardColors as C } from '../../theme/colors';

// Web builds keep the route's textual location details and external Maps action available.
export default function BookingRouteMap() {
  return <Text style={{ color: C.textSecondary, marginVertical: 12 }}>Embedded map unavailable on web. Open the route in Maps below.</Text>;
}
