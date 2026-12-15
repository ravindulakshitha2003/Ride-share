
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { TOKEN_KEY } from './client';

// Booking service
export const BOOKING_BASE_URL = 'http://192.168.8.159:5001';

const bookingClient = axios.create({
  baseURL: BOOKING_BASE_URL,
  timeout: 15000,
});

// Helper to extract user ID from JWT
function getUserIdFromToken(token) {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;

    let base64 = parts[1]
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    while (base64.length % 4) {
      base64 += '=';
    }

    const decoded = atob(base64);
    const parsed = JSON.parse(decoded);

    return parsed.sub || parsed.id || parsed.userId || null;
  } catch (err) {
    console.error('JWT decode error:', err.message);
    return null;
  }
}

// Request interceptor
bookingClient.interceptors.request.use(
  async (config) => {
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;

        const userId = getUserIdFromToken(token);

        if (userId) {
          config.headers['x-passenger-id'] = userId;
          config.headers['x-user-id'] = userId;
        }

        console.log('Booking API: Token attached');
      } else {
        console.warn('Booking API: No access token found');
      }

      console.log('Booking API URL:', config.baseURL + config.url);

      return config;
    } catch (error) {
      console.error('Booking interceptor error:', error);
      throw error;
    }
  },
  (error) => {
    console.error('Booking request interceptor failed:', error);
    return Promise.reject(error);
  }
);

export function getBookingErrorMessage(error) {
  const status = error.response?.status;

  console.error('Booking API Error:', {
    message: error.message,
    status,
    response: error.response?.data,
    code: error.code,
  });

  if (status === 401 || status === 403) {
    return 'Your session has expired. Please log in again.';
  }

  if (status === 409) {
    return error.response?.data?.message ||
      'Booking conflict. Please try again.';
  }

  if (error.response?.data) {
    const { message, errors } = error.response.data;

    if (Array.isArray(errors) && errors.length > 0) {
      return `${message}: ${errors.map((e) => e.message).join(', ')}`;
    }

    if (message) return message;

    return `Server error ${status}`;
  }

  if (error.code === 'ECONNABORTED') {
    return 'Request timed out. Check your connection and try again.';
  }

  if (error.request) {
    return `Cannot reach booking server at ${BOOKING_BASE_URL}`;
  }

  return error.message || 'Something went wrong.';
}

export default bookingClient;
