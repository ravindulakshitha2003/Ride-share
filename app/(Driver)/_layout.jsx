import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { dashboardColors as colors } from '../../theme/colors';
import AuthGate from '../../components/AuthGate';


// Preserve driver-only navigation with the shared dashboard color palette.
export default function DashboardLayout() {
  return (
      <AuthGate allowedRoles={['driver']}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: colors.primary,
            tabBarInactiveTintColor: colors.textSecondary,

            tabBarStyle: {
              position: 'absolute',
              bottom: 14,
              left: 16,
              right: 16,
              height: 72,
              paddingTop: 9,
              paddingBottom: 9,
              paddingHorizontal: 8,
              backgroundColor: colors.white,
              borderRadius: 24,
              borderTopWidth: 0,
              borderWidth: 1,
              borderColor: colors.border,
              elevation: 3,
              shadowColor: colors.textSecondary,
              shadowOffset: { width: 0, height: 5 },
              shadowOpacity: 0.06,
              shadowRadius: 8,
            },

            tabBarLabelStyle: {
              fontSize: 11,
              fontWeight: '700',
              marginTop: 3,
            },

            tabBarItemStyle: {
              borderRadius: 16,
              paddingVertical: 2,
            },

            tabBarHideOnKeyboard: true,
          }}
        >
          {/* My Rides */}
          <Tabs.Screen
            name="Addvehical"
            options={{
              title: 'Addvehical',
              tabBarIcon: ({ focused, color }) => (
             
                <Ionicons
                  name={focused ? 'add-circle' : 'add-circle-outline'}
                  size={25}
                  color={color}
                />
              ),
            }}
          />


  
          

          {/* vehical details */}
          <Tabs.Screen
            name="Vehicle"
            options={{
              title: 'Vehicle',
              tabBarIcon: ({ focused, color }) => (
                <Ionicons
                  name={
                    focused
                      ? 'car'
                      : 'car-outline'
                  }
                  size={25}
                  color={color}
                />
              ),
            }}
          />
         
          {/* Publish Ride */}
          <Tabs.Screen
            name="publish-ride"
            options={{
              title: 'Publish Ride',
              tabBarIcon: ({ focused, color }) => (
                <Ionicons
                  name={
                    focused
                      ? 'add-circle'
                      : 'add-circle-outline'
                  }
                  size={25}
                  color={color}
                />
              ),
            }}
          />

          {/* Hidden screen - still navigable */}
          
        </Tabs>
    </AuthGate>
  );
}
