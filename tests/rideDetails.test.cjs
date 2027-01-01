const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const babel = require('@babel/core');
const jsx = require('react/jsx-runtime');
const React = require('react');
const { loadApi } = require('./apiTestLoader.cjs');

// Render the real screen with controlled ride data and the existing native controls.
function createHarness(ride) {
  const { load } = loadApi();
  const colors = load('theme/colors.js');
  const states = [];
  const navigations = [];
  let cursor = 0;
  const react = {
    Fragment: React.Fragment,
    useEffect() {},
    useMemo: callback => callback(),
    useRef: value => ({ current: value }),
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial;
      return [states[index], value => {
        states[index] = typeof value === 'function' ? value(states[index]) : value;
      }];
    },
  };
  const native = new Proxy({
    StyleSheet: { create: value => value, absoluteFillObject: {} },
    PanResponder: { create: () => ({ panHandlers: {} }) },
    useWindowDimensions: () => ({ width: 390, height: 844, fontScale: 1 }),
  }, { get: (target, key) => target[key] ?? key });
  const modules = {
    react,
    'react/jsx-runtime': jsx,
    'react-native': native,
    'expo-router': {
      useLocalSearchParams: () => ({ ride: JSON.stringify(ride) }),
      useRouter: () => ({ back() {}, push: target => navigations.push(target) }),
    },
    'react-native-maps': { __esModule: true, default: 'MapView', Marker: 'Marker', Polyline: 'Polyline' },
    '@expo/vector-icons': { Ionicons: 'Icon' },
    'lucide-react-native': new Proxy({}, { get: (_, name) => name }),
    'expo-linear-gradient': { LinearGradient: 'LinearGradient' },
    'react-native-safe-area-context': {
      SafeAreaView: 'SafeAreaView',
      useSafeAreaInsets: () => ({ top: 24, bottom: 16, left: 0, right: 0 }),
    },
    '../api/vehicleApi': { getDriverVehicleDetails: async () => ({}) },
    '../theme/colors': colors,
    '../components/ui': { withAlpha: color => color },
    '../theme/ride-details.styles': { __esModule: true, default: {} },
    '../components/ride/rideDesign': { BackgroundCircles: 'BackgroundCircles', useAppFonts: () => true, withFont: value => value },
    '../context/ToastContext': { useToast: () => ({ showToast() {} }) },
    '../components/common/DetailSkeleton': { __esModule: true, default: 'DetailSkeleton' },
    '../hooks/useProfile': { __esModule: true, default: () => ({ driverSummary: { name: 'Driver', verificationStatus: 'verified' }, passengers: [], loading: false }) },
  };
  const { code } = babel.transformSync(fs.readFileSync(path.resolve(__dirname, '../app/ride-details.jsx'), 'utf8'), {
    configFile: false,
    babelrc: false,
    plugins: [['@babel/plugin-transform-react-jsx', { runtime: 'automatic' }], '@babel/plugin-transform-modules-commonjs'],
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', 'setTimeout', code)(name => {
    assert.ok(name in modules, `Unexpected dependency: ${name}`);
    return modules[name];
  }, module, module.exports, () => 1);

  // Reset the hook cursor on each re-render while retaining state.
  return { render() { cursor = 0; return module.exports.default(); }, navigations };
}

// Traverse rendered components and skip closed profile/photo dialogs.
function find(tree, predicate) {
  if (Array.isArray(tree)) {
    for (const child of tree) {
      const match = find(child, predicate);
      if (match) return match;
    }
    return null;
  }
  if (!tree || typeof tree !== 'object' || (tree.type === 'Modal' && !tree.props.visible)) return null;
  if (predicate(tree)) return tree;
  if (typeof tree.type === 'function') return find(tree.type(tree.props), predicate);
  return find(tree.props?.children, predicate);
}

// Match visible text without relying on a screen snapshot or hardcoded layout coordinates.
function textNode(tree, label) {
  return find(tree, node => node.type === 'Text' && node.props.children === label);
}

// Find actionable disclosure or booking buttons by their accessible label or visible contents.
function button(tree, label) {
  const node = find(tree, item => item.type === 'TouchableOpacity' && (
    item.props.accessibilityLabel?.startsWith(label) || textNode(item.props.children, label)
  ));
  assert.ok(node, `Missing control: ${label}`);
  return node.props;
}

const ride = {
  route_id: 'ride-1', driver_id: 'driver-1', vehicle_id: 'vehicle-1',
  origin_name: 'Driver start', destination_name: 'Driver end',
  departure_at: '2027-01-12T08:30:00+05:30', currency: 'LKR', price_per_seat: 1250,
  available_seats: 3, ride_distance_meters: 115000, full_route_distance_meters: 130000,
  full_route_duration_seconds: 10800, pickup_distance_meters: 350, dropoff_distance_meters: 200,
  suggested_pickup: { name: 'Station entrance', latitude: 6.9, longitude: 79.9 },
  suggested_dropoff: { name: 'Main junction', latitude: 7.1, longitude: 80.0 },
  matched_route_segment: { type: 'LineString', coordinates: [[79.9, 6.9], [80.0, 7.1]] },
  ride_preferences: { smoking: 'not_allowed', pets: 'allowed', food: 'ask_first' },
  max_passenger_waiting_minutes: 5,
  intermediate_stops: [{ stopId: 'one', location: 'Rest stop' }],
};

test('ride summary shows important information and keeps maps and secondary details collapsed', () => {
  const screen = createHarness(ride);
  let tree = screen.render();
  for (const label of ['LKR 1,250', '3 seats available', '115.0 km', 'Station entrance', 'Main junction', '350 m walk', '200 m walk', 'Not allowed', 'Ask first', '5 min', 'Continue to booking']) {
    assert.ok(textNode(tree, label), `Missing summary value: ${label}`);
  }
  assert.equal(find(tree, node => node.type === 'MapView'), null);
  assert.equal(textNode(tree, 'Rest stop'), null);
  assert.equal(textNode(tree, 'Allowed'), null);
  assert.equal(textNode(tree, '130.0 km'), null);

  button(tree, 'Drop-off, Main junction').onPress();
  tree = screen.render();
  const map = find(tree, node => node.type === 'MapView');
  assert.deepEqual(map.props.initialRegion, { latitude: 7.1, longitude: 80, latitudeDelta: 0.025, longitudeDelta: 0.025 });
  button(tree, 'Hide meeting point map').onPress();
  tree = screen.render();
  assert.equal(find(tree, node => node.type === 'MapView'), null);

  button(tree, '1 planned stop').onPress();
  tree = screen.render();
  assert.ok(textNode(tree, 'Rest stop'));
  button(tree, 'Show all 4 preferences').onPress();
  tree = screen.render();
  assert.ok(textNode(tree, 'Allowed'));
  button(tree, 'More ride details').onPress();
  tree = screen.render();
  assert.ok(textNode(tree, '130.0 km'));
  assert.ok(find(tree, node => node.type === 'MapView'));
  button(tree, 'Continue to booking').onPress();
  assert.equal(screen.navigations[0].pathname, '/booking');
  assert.deepEqual(JSON.parse(screen.navigations[0].params.ride), { ...ride, driver: ride.driver_id });
});

test('missing matched distance uses a correctly labeled full-route value and a full ride blocks booking', () => {
  const screen = createHarness({ ...ride, ride_distance_meters: null, available_seats: 0, pickup_distance_meters: null });
  const tree = screen.render();
  assert.ok(textNode(tree, 'Full route distance'));
  assert.ok(textNode(tree, '130.0 km'));
  assert.ok(textNode(tree, 'Walking distance unavailable'));
  assert.equal(button(tree, 'No seats available').disabled, true);
});
