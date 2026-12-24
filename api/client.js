import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { API_URLS } from '../config/apiConfig';

export const TOKEN_KEY = 'access_token';

export class ApiError extends Error {
  constructor(message, status = 0, code, response) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.response = response;
  }
}

// Authenticate each request with the current session, including after account changes.
function createClient(baseURL, timeout, authenticated = true) {
  const client = axios.create({ baseURL, timeout });
  if (authenticated) {
    client.interceptors.request.use(async (config) => {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (config.requiresAuth && !token) {
        throw new ApiError('Your session has expired. Please log in again.', 401, 'MISSING_TOKEN');
      }
      if (token) config.headers.Authorization = `Bearer ${token}`;
      return config;
    });
  }
  return client;
}

export const identityClient = createClient(API_URLS.identity, 60000);
export const rideClient = createClient(API_URLS.rides, 15000);
export const bookingClient = createClient(API_URLS.bookings, 15000);
export const notificationClient = createClient(API_URLS.notifications, 15000);
export const mapClient = createClient(API_URLS.map, 15000, false);

export function getErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  const data = error.response?.data;
  const details = data?.errors ?? data?.fields;
  if (Array.isArray(details) && details.length) {
    return [data.message, ...details.map(item => typeof item === 'string' ? item : item.message).filter(Boolean)].filter(Boolean).join(': ');
  }
  if (typeof data?.message === 'string') return data.message;
  if (typeof data?.error === 'string') return data.error;
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') return 'The request timed out. Please try again.';
  if (error.request && !error.response) return 'Cannot reach the server. Check your connection.';
  return error.message || 'Something went wrong. Please try again.';
}

// Use for endpoints returning { success, data }; raw-response APIs keep their envelope.
export async function requestData(client, url, { method = 'GET', body, query, timeout } = {}) {
  try {
    const response = await client.request({ url, method, data: body, params: query, timeout: timeout ?? client.defaults.timeout, requiresAuth: true });
    if (!response.data?.success) {
      throw new ApiError(response.data?.message || 'Invalid server response.', response.status, response.data?.code, response);
    }
    return response.data.data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    const status = error.response?.status ?? 0;
    throw new ApiError(status === 401 ? 'Your session has expired. Please log in again.' : getErrorMessage(error), status, error.response?.data?.code ?? (status ? undefined : 'NETWORK_ERROR'), error.response);
  }
}

export default identityClient;
