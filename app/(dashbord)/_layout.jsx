import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { dashboardColors as C } from '../../theme/colors';
import { useNotifications } from '../../context/notificationContext';
import AuthGate from '../../components/AuthGate';

const TABS = [
  { name: 'MyRequestsScreen', title: 'My Rides', icon: 'car' },
  { name: 'resultsScreen', title: 'Explore', icon: 'compass' },
  { name: 'NotificationScreen', title: 'Alerts', icon: 'notifications' },
  { name: 'profile', title: 'Profile', icon: 'person-circle' },
];

// Keep dashboard navigation consistent and leave journey/detail screens accessible only from their flows.
export default function DashboardLayout() {
  const { unreadCount } = useNotifications();

  return (
    <AuthGate>
      <Tabs screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.primary,
        tabBarInactiveTintColor: C.textSecondary,
        tabBarStyle: {
          position: 'absolute', bottom: 14, left: 16, right: 16,
          height: 72, paddingVertical: 8, paddingHorizontal: 8,
          backgroundColor: C.surface, borderRadius: 22, borderTopWidth: 0,
          borderWidth: 1, borderColor: C.border, elevation: 3,
          shadowColor: C.textPrimary, shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06, shadowRadius: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', marginTop: 3 },
        tabBarItemStyle: { borderRadius: 14, paddingVertical: 2 },
        tabBarHideOnKeyboard: true,
        tabBarBadgeStyle: { backgroundColor: C.danger, color: C.surface },
      }}>
        {TABS.map(({ name, title, icon }) => (
          <Tabs.Screen key={name} name={name} options={{
            title,
            tabBarIcon: ({ focused, color }) => <Ionicons name={focused ? icon : icon + '-outline'} size={24} color={color} />,
            tabBarBadge: name === 'NotificationScreen' && unreadCount ? (unreadCount > 99 ? '99+' : unreadCount) : undefined,
          }} />
        ))}
        <Tabs.Screen name="rideDetailsScreen" options={{ href: null, tabBarStyle: { display: 'none' } }} />
        <Tabs.Screen name="request-ride" options={{ href: null, tabBarStyle: { display: 'none' } }} />
      </Tabs>
    </AuthGate>
  );
}
