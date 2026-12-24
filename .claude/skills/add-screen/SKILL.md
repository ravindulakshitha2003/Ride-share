---
name: add-screen
description: Recipe for adding a new screen or route group to the Share-Ride Expo Router app (file placement, _layout, AuthGate, navigation, params, theme colours, StyleSheet, loading/empty/error states, toasts). Use whenever creating or redesigning a screen in Ride-share_1.
---

# Adding a screen

## 1. Pick the place
- Belongs to an existing area → put it in that group: `app/(review)/`, `app/(booking)/`, `app/(Driver)/`, `app/(dashbord)/`, `app/(auth)/`.
- New feature with several screens → new group `app/(feature)/` with its own `_layout.jsx`.
- File name = URL: `app/(review)/write-review.jsx` → `router.push('/write-review')`.
- Only screens go in `app/`. Components, hooks and helpers go in `components/`, `hooks/`, `utils/`.

## 2. Protect it
Logged-in screens must be inside `AuthGate` (`components/AuthGate.jsx`). Best: wrap the whole group in its `_layout.jsx`:
```jsx
// app/(feature)/_layout.jsx
import { Stack } from 'expo-router';
import AuthGate from '../../components/AuthGate';
import { colors as C } from '../../theme/colors';

export default function FeatureLayout() {
  return (
    <AuthGate /* allowedRoles={['driver']} for driver-only areas */>
      <Stack screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: C.background },
        headerTintColor: C.secondary,
        headerTitleStyle: { color: C.secondary, fontWeight: '800' },
        headerShadowVisible: false,
        headerBackTitle: 'Back',
      }}>
        <Stack.Screen name="feature-list" options={{ title: 'Feature' }} />
      </Stack>
    </AuthGate>
  );
}
```
**Never** wrap `(auth)` in AuthGate (the login page would redirect to itself forever).
Roles are lowercase: `'driver'` / `'passenger'`.

## 3. Screen skeleton
```jsx
// app/(feature)/feature-list.jsx
// =============================================================================
// What this screen shows and where it is opened from.
// =============================================================================
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { colors as C } from '../../theme/colors';
import useFeature from '../../hooks/useFeature';   // logic lives in a hook

export default function FeatureListScreen() {
  const { bookingId } = useLocalSearchParams();     // params always arrive as strings
  const { data, loading, error, reload } = useFeature(bookingId);

  if (loading) return <View style={styles.center}><ActivityIndicator color={C.primary} /></View>;
  if (error)   return <View style={styles.center}><Text style={styles.error}>{error}</Text></View>;
  return (/* ... */);
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.background },
  error:  { color: C.error },
});
```

## 4. Rules
- **Keep the screen for UI only.** Loading, validation and saving go in a `hooks/useXxx.jsx` hook (see `hooks/useReviewForm.jsx`).
- **Colours only from `theme/colors.js`** (`primary #5B4BDB`, `secondary`, `background`, `surface`, `border`, `text`, `textMuted`, `success`, `warning`, `error`, `info` + `*Soft` tints). No hex codes in screens.
- Styles with `StyleSheet.create` at the bottom of the file.
- Icons: `@expo/vector-icons` (`Ionicons`, `MaterialCommunityIcons`) or `lucide-react-native` — already installed; don't add another icon library.
- Show all states: **loading** (`components/common/CardSkeleton`, `DetailSkeleton`, `SkeletonBox`), **empty**, **error with retry**, and pull-to-refresh on lists.
- Buttons that send a request: `components/common/DebouncedPressable` or a `submitting` flag, so a double tap can't send twice.
- Feedback: `const { showToast } = useToast();` → `showToast({ type: 'success' | 'error' | 'warning' | 'info', title, message })`.
- Navigation: `router.push('/path')`, `router.replace('/path')` (no back), `router.push({ pathname: '/write-review', params: { bookingId } })`. Going back safely: `router.canGoBack() ? router.back() : router.replace('/...')`.
- Refresh data when coming back to a screen: `useFocusEffect(useCallback(() => { reload(); }, [reload]))` from `expo-router`.
- Respect the floating tab bar in `(dashbord)` — add bottom padding (~100) to scroll content.
- Never show another user's email or phone unless the feature needs it (use `utils/maskEmail.js`).

## 5. Register it
- New tab in the dashboard → add a `<Tabs.Screen>` in `app/(dashbord)/_layout.jsx`.
- New top-level group → add `<Stack.Screen name="(feature)" />` in `app/_layout.jsx` if you need custom options (Expo Router finds it anyway).

## 6. Check
Run `npx expo start`, open the screen on a phone or emulator, and check it while logged out (it should redirect), on a slow network, and with an empty list.
