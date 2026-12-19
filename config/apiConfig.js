import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Direct service addresses for development; set the gateway URL when Nginx is ready.
const expoHost = Constants.expoConfig?.hostUri?.split(':')[0];
const lanHost = /^\d{1,3}(\.\d{1,3}){3}$/.test(expoHost ?? '') ? expoHost : '192.168.8.159';
const host = process.env.EXPO_PUBLIC_API_HOST || (Platform.OS === 'web' ? 'localhost' : lanHost);
const gateway = process.env.EXPO_PUBLIC_GATEWAY_URL?.replace(/\/+$/, '');

export const API_URLS = {
  identity: gateway || `http://${host}:4001`,
  rides: gateway || `http://${host}:4002`,
  notifications: gateway || `http://${host}:4003`,
  bookings: gateway || `http://${host}:5001`,
  map: process.env.EXPO_PUBLIC_MAP_API_URL || process.env.EXPO_PUBLIC_API_URL || `http://${host}:5000`,
};
