const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const babel = require('@babel/core');
const jsx = require('react/jsx-runtime');
const { loadApi } = require('./apiTestLoader.cjs');

const { code } = babel.transformSync(fs.readFileSync(path.join(__dirname, '../components/booking/TripVerificationCard.jsx'), 'utf8'), {
  babelrc: false, configFile: false,
  plugins: [['@babel/plugin-transform-react-jsx', { runtime: 'automatic' }], '@babel/plugin-transform-modules-commonjs'],
});

// Render the real component with a controlled hook state and API boundary.
function createHarness({ driver, completeBooking, revealCompletionCode, onCompleted }) {
  const { load } = loadApi();
  const states = [];
  let cursor = 0;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = initial;
      return [states[index], value => { states[index] = typeof value === 'function' ? value(states[index]) : value; }];
    },
    useRef(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = { current: initial };
      return states[index];
    },
    useCallback: callback => callback,
    useEffect: () => {},
  };
  const native = new Proxy({ StyleSheet: { create: styles => styles }, Platform: { OS: 'android' } }, {
    get: (target, name) => target[name] ?? name,
  });
  const modules = {
    react, 'react/jsx-runtime': jsx, 'react-native': native,
    'expo-router': { useFocusEffect() {} }, '@expo/vector-icons': { MaterialCommunityIcons: 'Icon' },
    'expo-linear-gradient': { LinearGradient: 'LinearGradient' }, 'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
    '../../api/bookingApi': { completeBooking, revealCompletionCode }, '../../theme/colors': load('theme/colors.js'),
    '../ride/rideDesign': { useAppFonts: () => true, withFont: styles => styles }, '../ui': { withAlpha: color => color },
  };
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(name in modules, name);
    return modules[name];
  }, module, module.exports);
  return () => { cursor = 0; return module.exports.default({ bookingId: 'ride-booking', driver, onCompleted }); };
}

// Find a native host control in the rendered tree.
function find(tree, predicate) {
  if (Array.isArray(tree)) {
    for (const child of tree) {
      const match = find(child, predicate);
      if (match) return match;
    }
    return null;
  }
  if (!tree || typeof tree !== 'object') return null;
  if (predicate(tree)) return tree;
  return find(tree.props?.children, predicate);
}

function modal(tree) { return find(tree, node => node.type === 'Modal'); }
function button(tree, label) {
  return find(tree, node => node.type === 'Pressable' && (node.props.accessibilityLabel === label || find(node.props.children, child => child.type === 'Text' && child.props.children === label)));
}

test('driver opens verification popup, validates six digits, retries an error and closes only after success', async () => {
  const calls = [];
  let resolveSuccess;
  let completed;
  const render = createHarness({ driver: true, completeBooking: async (id, code) => {
    calls.push({ id, code });
    if (calls.length === 1) throw new Error('Incorrect verification code');
    return new Promise(resolve => { resolveSuccess = resolve; });
  }, onCompleted: booking => { completed = booking; } });

  assert.equal(modal(render()).props.visible, false);
  button(render(), 'Enter verification code').props.onPress();
  let dialog = modal(render());
  assert.equal(dialog.props.visible, true);
  assert.equal(calls.length, 0);
  assert.equal(button(dialog, 'Verify & complete').props.disabled, true);

  find(dialog, node => node.type === 'TextInput').props.onChangeText('12a3456');
  dialog = modal(render());
  assert.equal(find(dialog, node => node.type === 'TextInput').props.value, '123456');
  await button(dialog, 'Verify & complete').props.onPress();
  dialog = modal(render());
  assert.equal(dialog.props.visible, true);
  assert.ok(find(dialog, node => node.type === 'Text' && node.props.children === 'Incorrect verification code'));

  const pending = button(dialog, 'Verify & complete').props.onPress();
  dialog = modal(render());
  assert.equal(button(dialog, 'Back').props.disabled, true);
  dialog.props.onRequestClose();
  assert.equal(modal(render()).props.visible, true);
  const booking = { bookingId: 'ride-booking', status: 'COMPLETED' };
  resolveSuccess(booking);
  await pending;
  assert.equal(modal(render()).props.visible, false);
  assert.equal(completed, booking);
  assert.deepEqual(calls, [{ id: 'ride-booking', code: '123456' }, { id: 'ride-booking', code: '123456' }]);
});

test('passenger still reveals the private completion code without a driver dialog', async () => {
  const calls = [];
  const render = createHarness({ driver: false, revealCompletionCode: async id => {
    calls.push(id);
    return { code: '654321', expiresAt: new Date(Date.now() + 60000).toISOString() };
  } });
  assert.equal(modal(render()), null);
  await button(render(), 'Show completion code').props.onPress();
  assert.deepEqual(calls, ['ride-booking']);
  assert.ok(find(render(), node => node.type === 'Text' && node.props.children === '654321'));
});
