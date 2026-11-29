
import * as SecureStore from 'expo-secure-store';
import { TOKEN_KEY } from './client';
import { API_BASE_URL } from '../config/bookingConfig';

const BOOKINGS_URL = `${API_BASE_URL}/bookings`;
const TIMEOUT_MS = 10000;

// ---------------------------------------------------------------------------
// Custom API error
// ---------------------------------------------------------------------------
export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// Authentication
// Reads the JWT saved during login.
// No driver ID headers are sent.
// ---------------------------------------------------------------------------
async function authHeaders() {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);

  if (!token) {
    throw new ApiError(
      'Your session has expired. Please log in again.',
      401,
      'MISSING_TOKEN',
    );
  }

  return {
    Authorization: `Bearer ${token}`,
  };
}

// ---------------------------------------------------------------------------
// Generic request helper
// ---------------------------------------------------------------------------
async function request(path, { method = 'GET', body } = {}) {
  const controller = new AbortController();

  const timer = setTimeout(() => {
    controller.abort();
  }, TIMEOUT_MS);

  let response;

  try {
    const headers = {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(await authHeaders()),
    };

    response = await fetch(`${BOOKINGS_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    throw new ApiError(
      error.name === 'AbortError'
        ? 'The server took too long to respond.'
        : 'Cannot reach the booking server. Check your connection.',
      0,
      'NETWORK_ERROR',
    );
  } finally {
    clearTimeout(timer);
  }

  // Read server response.
  let json = null;

  try {
    json = await response.json();
  } catch {
    // Handle invalid or non-JSON responses below.
  }

  if (!response.ok || !json?.success) {
    throw new ApiError(
      json?.message || `Request failed (${response.status})`,
      response.status,
      json?.code,
    );
  }

  return json.data;
}

// ---------------------------------------------------------------------------
// D1 - Get incoming driver requests
// ---------------------------------------------------------------------------
export function getIncomingRequests({
  status = 'PENDING',
  rideId,
} = {}) {
  const params = new URLSearchParams({ status });

  if (rideId) {
    params.append('rideId', rideId);
  }

  return request(`/driver/requests?${params.toString()}`);
}

// ---------------------------------------------------------------------------
// D2 - Get booking details
// ---------------------------------------------------------------------------
export function getRequestDetails(bookingId) {
  return request(`/driver/requests/${bookingId}`);
}

// ---------------------------------------------------------------------------
// Accept booking
// ---------------------------------------------------------------------------
export function acceptRequest(bookingId) {
  return request(`/${bookingId}/accept`, {
    method: 'PATCH',
  });
}

// ---------------------------------------------------------------------------
// Reject booking
// ---------------------------------------------------------------------------
export function rejectRequest(bookingId, reason) {
  return request(`/${bookingId}/reject`, {
    method: 'PATCH',
    body: {
      reason: reason || null,
    },
  });
}

// ---------------------------------------------------------------------------
// Cancel booking as driver
// ---------------------------------------------------------------------------
export function cancelBookingAsDriver(bookingId, reason) {
  return request(`/${bookingId}/cancel`, {
    method: 'PATCH',
    body: {
      reason: reason || null,
    },
  });
}

// ---------------------------------------------------------------------------
// Complete booking
// ---------------------------------------------------------------------------
export function completeBooking(bookingId) {
  return request(`/${bookingId}/complete`, {
    method: 'PATCH',
  });
}
