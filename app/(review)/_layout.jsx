// app/(review)/_layout.jsx
// =============================================================================
// Stack navigator for the Ratings & Reviews pages. The "(review)" folder name
// is a route GROUP, so it does not appear in the URL:
//   /reviews          -> app/(review)/reviews.jsx         (list: received / written)
//   /write-review     -> app/(review)/write-review.jsx    (create or edit a review)
//   /review-details   -> app/(review)/review-details.jsx  (one review, full page)
//
// AuthGate sends logged-out users to the login page.
// The root layout already has <AuthProvider>, so useAuth() works here.
// =============================================================================

import { Stack } from 'expo-router';

import AuthGate from '../../components/AuthGate';
import { dashboardColors as C } from '../../theme/colors';

export default function ReviewLayout() {
  return (
    <AuthGate>
      <Stack
        screenOptions={{
          headerShown: true,
          headerStyle: { backgroundColor: C.background },
          headerTintColor: C.textPrimary,
          headerTitleStyle: { color: C.textPrimary, fontWeight: '800' },
          headerShadowVisible: false,
          headerBackTitle: 'Back',
        }}
      >
        {/* The list page draws its own big header, so the bar has no title. */}
        <Stack.Screen name="reviews" options={{ title: '' }} />
        <Stack.Screen name="write-review" options={{ title: 'Rate your trip' }} />
        <Stack.Screen name="review-details" options={{ title: 'Review' }} />
      </Stack>
    </AuthGate>
  );
}
