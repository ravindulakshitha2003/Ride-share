const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const babel = require('@babel/core');
const jsx = require('react/jsx-runtime');
const { loadApi } = require('./apiTestLoader.cjs');

// Allow async screen fetches to finish without waiting for the polling interval.
const settle = () => new Promise(resolve => setImmediate(resolve));

// Render the actual screen and cards with controlled hooks, native views and API data.
function createHarness(role, { mine = [], received = {} } = {}) {
  const { load } = loadApi();
  const colors = load('theme/colors.js');
  const states = [];
  const calls = [];
  const navigation = [];
  const cancellations = [];
  let cursor = 0;
  let focus;
  let pendingRequest;
  let nextFailure;
  let timer;

  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial;
      return [states[index], value => {
        states[index] = typeof value === 'function' ? value(states[index]) : value;
      }];
    },
    useRef(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = { current: initial };
      return states[index];
    },
    useCallback: callback => callback,
    useMemo: callback => callback(),
  };
  const native = new Proxy({ StyleSheet: { create: value => value, absoluteFill: {} }, Alert: { alert() {} } }, {
    get: (target, key) => target[key] ?? key,
  });
  const ui = { MAX_W: 560, R: { sm: 12, md: 16 }, SP: { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 }, SkelBox: 'SkelBox', withAlpha: color => color };
  const bookingApi = {
    getIncomingRequests: async ({ status }) => {
      calls.push(status);
      return received[status] ?? [];
    },
    getAllPassengerRequests: async () => {
      calls.push('mine');
      if (nextFailure) {
        const error = nextFailure;
        nextFailure = undefined;
        throw error;
      }
      if (pendingRequest) return pendingRequest.promise;
      return mine;
    },
    cancelBooking: async (id, reason) => {
      cancellations.push({ id, reason });
      mine = mine.map(item => (item.booking_id ?? item.bookingId) === id ? { ...item, status: 'CANCELLED' } : item);
    },
  };
  const common = {
    react, 'react/jsx-runtime': jsx, 'react-native': native, '@expo/vector-icons': { MaterialCommunityIcons: 'Icon' },
    'expo-linear-gradient': { LinearGradient: 'LinearGradient' },
    '../../theme/colors': colors, '../../components/ui': ui, './bookingUi': ui,
    '../../components/ride/rideDesign': { BackgroundCircles: 'BackgroundCircles', useAppFonts: () => true, withFont: value => value },
    '../ride/rideDesign': { useAppFonts: () => true, withFont: value => value },
    '../ui': ui, '../../utils/passengerBooking': load('utils/passengerBooking.js'),
    '../../utils/bookingFormat': load('utils/bookingFormat.js'),
  };

  // Compile JSX with automatic runtime, while supplying the same call sites as the app.
  function component(file, imports = {}) {
    const { code } = babel.transformSync(fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8'), {
      configFile: false, babelrc: false,
      plugins: [['@babel/plugin-transform-react-jsx', { runtime: 'automatic' }], '@babel/plugin-transform-modules-commonjs'],
    });
    const modules = { ...common, ...imports };
    const module = { exports: {} };
    new Function('require', 'module', 'exports', 'setInterval', 'clearInterval', code)(name => {
      assert.ok(name in modules, `Unexpected dependency: ${name}`);
      return modules[name];
    }, module, module.exports, callback => { timer = callback; return 1; }, () => { timer = undefined; });
    return module.exports.default;
  }

  const StatusBadge = component('components/booking/StatusBadge.jsx');
  const RequestListCard = component('components/booking/RequestListCard.jsx', { './StatusBadge': StatusBadge });
  const PassengerBookingCard = component('components/booking/PassengerBookingCard.jsx', { './RequestListCard': RequestListCard });
  const useCancelBooking = component('hooks/useCancelBooking.js', { '../api/bookingApi': bookingApi });
  const Screen = component('app/(dashbord)/MyRequestsScreen.jsx', {
    'expo-router': { useFocusEffect: callback => { focus = callback; }, useRouter: () => ({ push: target => navigation.push(target) }) },
    'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView', useSafeAreaInsets: () => ({ bottom: 12 }) },
    '../../components/booking/PassengerBookingCard': PassengerBookingCard, '../../components/booking/RequestListCard': RequestListCard,
    '../../components/booking/CancelBookingModal': 'CancelBookingModal', '../../hooks/useCancelBooking': useCancelBooking,
    '../../hooks/useAuth': () => ({ user: { role } }), '../../api/bookingApi': bookingApi,
  });

  // Get the current screen tree, retaining hook values across renders.
  function render() {
    cursor = 0;
    const tree = Screen();
    return { list: find(tree, node => node.type === 'FlatList').props, cancel: find(tree, node => node.type === 'CancelBookingModal').props.cancel };
  }

  return {
    render, calls, navigation, cancellations,
    focus: () => focus(), poll: () => timer(),
    failNext: () => { nextFailure = new Error('Network unavailable'); },
    holdNext() {
      let resolve;
      const promise = new Promise(done => { resolve = done; });
      pendingRequest = { promise, resolve };
    },
    release(data) {
      const request = pendingRequest;
      pendingRequest = undefined;
      request.resolve(data);
    },
  };
}

// Traverse native host nodes and pure presentational components.
function find(tree, predicate) {
  if (Array.isArray(tree)) {
    for (const child of tree) {
      const result = find(child, predicate);
      if (result) return result;
    }
    return null;
  }
  if (!tree || typeof tree !== 'object') return null;
  if (predicate(tree)) return tree;
  if (typeof tree.type === 'function') return find(tree.type(tree.props), predicate);
  return find(tree.props?.children, predicate);
}

// Find a control by its accessible label or visible text.
function control(tree, label) {
  const match = find(tree, node => node.type === 'Pressable' && (
    node.props.accessibilityLabel?.startsWith(label) || find(node.props.children, child => child.type === 'Text' && child.props.children === label)
  ));
  assert.ok(match, `Missing control: ${label}`);
  return match.props;
}

const pending = { booking_id: 'mine-pending', status: 'PENDING', requested_seats: 1, pickup_point_name: 'Home', dropoff_point_name: 'Office', created_at: '2026-12-20T10:00:00Z' };
const completed = { booking_id: 'mine-completed', status: 'COMPLETED', pickup_point_name: 'Town', dropoff_point_name: 'Market', created_at: '2026-12-19T10:00:00Z' };

test('passenger requests load, filter, open details and expose cancellation only on active rides', async () => {
  const screen = createHarness('passenger', { mine: [pending, completed] });
  let { list } = screen.render();
  assert.ok(find(list.ListEmptyComponent(), node => node.type === 'Text' && node.props.children === 'Loading requests...'));
  const blur = screen.focus();
  await settle();
  assert.deepEqual(screen.calls, ['mine']);
  list = screen.render().list;
  assert.equal(list.data.length, 2);
  control(list.ListHeaderComponent, 'Active,').onPress();
  list = screen.render().list;
  assert.deepEqual(list.data.map(item => item.bookingId), ['mine-pending']);
  const activeCard = list.renderItem({ item: list.data[0] });
  control(activeCard, 'View details').onPress();
  assert.deepEqual(screen.navigation.at(-1), { pathname: '/MyRequestDetailsScreen', params: { bookingId: 'mine-pending' } });
  control(activeCard, 'Cancel booking').onPress();
  assert.equal(screen.render().cancel.targetId, 'mine-pending');
  control(screen.render().list.ListHeaderComponent, 'Past,').onPress();
  list = screen.render().list;
  assert.deepEqual(list.data.map(item => item.bookingId), ['mine-completed']);
  assert.equal(find(list.renderItem({ item: list.data[0] }), node => node.type === 'Pressable' && node.props.accessibilityLabel?.startsWith('Cancel booking')), null);
  blur();
});

test('driver inbox loads all statuses, preserves request navigation and resets filters on switching sections', async () => {
  const request = { bookingId: 'received-pending', status: 'PENDING', passengerName: 'Passenger', pickup: { name: 'Home' }, dropoff: { name: 'Office' } };
  const screen = createHarness('DRIVER', { mine: [completed], received: { PENDING: [request], CONFIRMED: [{ bookingId: 'received-confirmed', status: 'CONFIRMED' }] } });
  screen.render();
  const blur = screen.focus();
  await settle();
  assert.deepEqual(screen.calls, ['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED']);
  let { list } = screen.render();
  control(list.ListHeaderComponent, 'Pending,').onPress();
  list = screen.render().list;
  assert.equal(list.data.length, 1);
  control(list.renderItem({ item: list.data[0] }), 'Review request').onPress();
  assert.deepEqual(screen.navigation.at(-1), { pathname: '/(booking)/RequestDetailsScreen', params: { bookingId: request.bookingId, request: JSON.stringify(request) } });
  control(list.ListHeaderComponent, 'My requests').onPress();
  blur();
  screen.render();
  const blurMine = screen.focus();
  await settle();
  list = screen.render().list;
  assert.deepEqual(list.data.map(item => item.bookingId), ['mine-completed']);
  assert.equal(screen.calls.at(-1), 'mine');
  blurMine();
});

test('failed request loading exposes retry and preserves the list when a later refresh fails', async () => {
  const screen = createHarness('passenger', { mine: [pending] });
  screen.failNext();
  screen.render();
  const blur = screen.focus();
  await settle();
  let { list } = screen.render();
  control(list.ListEmptyComponent(), 'Try again').onPress();
  await settle();
  list = screen.render().list;
  assert.equal(list.data.length, 1);
  screen.failNext();
  list.refreshControl.props.onRefresh();
  await settle();
  list = screen.render().list;
  assert.equal(list.data.length, 1);
  assert.ok(find(list.ListHeaderComponent, node => node.type === 'Text' && node.props.children === 'Could not refresh. Showing previous results.'));
  blur();
});

test('cancellation during a pending refresh queues a newer fetch immediately', async () => {
  const screen = createHarness('passenger', { mine: [pending] });
  screen.render();
  const blur = screen.focus();
  await settle();
  screen.holdNext();
  let { list } = screen.render();
  list.refreshControl.props.onRefresh();
  control(list.renderItem({ item: list.data[0] }), 'Cancel booking').onPress();
  await screen.render().cancel.confirm('Change of plans');
  assert.deepEqual(screen.cancellations, [{ id: 'mine-pending', reason: 'Change of plans' }]);
  screen.release([pending]);
  await settle();
  assert.equal(screen.calls.length, 3);
  assert.equal(screen.render().list.data[0].status, 'CANCELLED');
  blur();
});
