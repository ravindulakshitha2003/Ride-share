const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const babel = require('@babel/core');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { NavigationContext } = require('expo-router/build/react-navigation/core/NavigationContext');
const { ScreenRemovalPreventionSetterContext } = require('expo-router/build/global-state/removalPrevention');
const { usePreventRemove } = require('expo-router/build/react-navigation/core/usePreventRemove');
const { loadApi } = require('./apiTestLoader.cjs');

// Render native layout primitives as simple DOM nodes for the screen-opening test.
function Container({ children }) {
  return React.createElement('div', null, children);
}

function Input({ value, accessibilityLabel }) {
  return React.createElement('input', { value, readOnly: true, 'aria-label': accessibilityLabel });
}

// Load the actual JSX modules while substituting native views and session data.
function loadComponent(relativePath, modules) {
  const filename = path.resolve(__dirname, '..', relativePath);
  const { code } = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
    configFile: false, babelrc: false,
    plugins: ['@babel/plugin-transform-react-jsx', '@babel/plugin-transform-modules-commonjs'],
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    // Reproduce the original SDK 58 mismatch if the screen imports the external hook again.
    if (name === '@react-navigation/native') {
      const core = path.dirname(require.resolve('@react-navigation/core/package.json'));
      return require(path.join(core, 'lib/module/usePreventRemove.js'));
    }
    assert.ok(name in modules, `Unexpected dependency: ${name}`);
    return modules[name];
  }, module, module.exports);
  return module.exports.default;
}

test('Edit Profile opens under Expo Router navigation contexts and displays the current account', () => {
  const { load } = loadApi();
  const colors = load('theme/colors.js');
  const user = {
    id: 'u1', name: 'Test User', mobile: '+94771234567', gender: 'female',
    dateOfBirth: '2000-01-01', email: 'test@example.invalid', role: 'passenger',
  };
  const native = {
    ActivityIndicator: Container, Image: Container, KeyboardAvoidingView: Container,
    Platform: { OS: 'android' }, Pressable: Container, ScrollView: Container,
    StyleSheet: { create: styles => styles }, Text: Container, TextInput: Input, View: Container,
  };
  const router = { useRouter: () => ({}), usePreventRemove, Redirect: Container };
  const useAuth = () => ({ user, loading: false, updateProfile: async () => user });
  const authGate = loadComponent('components/AuthGate.jsx', {
    react: React, 'react-native': native, 'expo-router': router,
    '../hooks/useAuth': useAuth, '../theme/colors': colors,
  });
  const EditProfileScreen = loadComponent('app/edit-profile.jsx', {
    react: React, 'react-native': native, 'expo-router': router,
    'react-native-safe-area-context': { SafeAreaView: Container },
    '@expo/vector-icons': { MaterialCommunityIcons: Container },
    'expo-linear-gradient': { LinearGradient: Container },
    'expo-image-picker': {}, '@react-native-community/datetimepicker': Container,
    '../components/AuthGate': authGate,
    '../components/ride/rideDesign': { BackgroundCircles: Container, useAppFonts: () => false, withFont: styles => styles },
    '../components/ui': { MAX_W: 560, R: { sm: 12, md: 16 }, SP: { xs: 4, sm: 8, md: 12, lg: 16 }, withAlpha: color => color },
    '../theme/colors': colors, '../api/client': { getErrorMessage: error => error.message },
    '../context/ToastContext': { useToast: () => ({ showToast() {} }) },
    '../hooks/useAuth': useAuth, '../utils/date': load('utils/date.js'),
    '../utils/profileEditing': load('utils/profileEditing.js'),
  });

  // Supply Expo Router's real contexts, without an external NavigationContainer.
  const navigation = { addListener: () => () => {} };
  const tree = React.createElement(NavigationContext.Provider, { value: navigation },
    React.createElement(ScreenRemovalPreventionSetterContext.Provider, { value: () => {} },
      React.createElement(EditProfileScreen)));

  const markup = renderToStaticMarkup(tree);
  assert.match(markup, /Edit profile/);
  assert.match(markup, /value="Test User"/);
  assert.match(markup, /value="\+94771234567"/);
  assert.match(markup, /test@example\.invalid/);
  assert.match(markup, /Save changes/);
});
