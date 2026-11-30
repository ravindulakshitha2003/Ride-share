
import Constants from 'expo-constants';

// Change this only if your backend runs on another computer.
const OVERRIDE_IP = null;

// Fallback to your laptop's current Wi-Fi IP.
const FALLBACK_IP = '192.168.8.159';

// Booking service port.
const BOOKING_PORT = 5001;

// Get the IP address from Expo's development host.
const expoHost = Constants.expoConfig?.hostUri?.split(':')[0];

const expoIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(expoHost ?? '')
  ? expoHost
  : null;

// Determine booking server IP.
export const BOOKING_SERVER_IP =
  OVERRIDE_IP || expoIp || FALLBACK_IP;

// Complete API URL.
export const API_BASE_URL =
  `http://${BOOKING_SERVER_IP}:${BOOKING_PORT}/api/v1`;

// D1 polling interval: 10 seconds.
export const REQUESTS_POLL_INTERVAL_MS = 10000;
