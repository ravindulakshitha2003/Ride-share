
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
// Reads JWT saved during login.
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
//
// GET /api/v1/bookings/driver/requests?status=PENDING
// GET /api/v1/bookings/driver/requests?status=ALL
//
// Driver receives booking requests sent by passengers.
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
// D2 - Get all passenger requests
//
// GET /api/v1/bookings/passenger
//
// Gets requests made by the authenticated user.
// Works for passengers and drivers acting as passengers.
// ---------------------------------------------------------------------------

export function getAllPassengerRequests() {
  return request('/passenger');
}

// ---------------------------------------------------------------------------
// D3 - Get booking details
//
// GET /api/v1/bookings/driver/requests/:bookingId
// ---------------------------------------------------------------------------

export function getRequestDetails(bookingId) {
  if (!bookingId) {
    return Promise.reject(
      new ApiError(
        'bookingId is required.',
        400,
        'MISSING_BOOKING_ID',
      ),
    );
  }

  return request(
    `/driver/requests/${encodeURIComponent(bookingId)}`
  );
}

// ---------------------------------------------------------------------------
// D4 - Passenger cancels their own booking
//
// PATCH /api/v1/bookings/:bookingId/cancel
// Body: { reason }
// ---------------------------------------------------------------------------

export function cancelBookingAsPassenger(bookingId, reason) {
  if (!bookingId) {
    return Promise.reject(
      new ApiError(
        'bookingId is required to cancel a booking.',
        400,
        'MISSING_BOOKING_ID',
      ),
    );
  }

  const trimmed =
    typeof reason === 'string' ? reason.trim() : '';

  return request(
    `/${encodeURIComponent(bookingId)}/cancel`,
    {
      method: 'PATCH',
      body: {
        reason: trimmed || null,
      },
    }
  );
}

// ---------------------------------------------------------------------------
// D5 - Accept booking
//
// PATCH /api/v1/bookings/:bookingId/accept
// ---------------------------------------------------------------------------

export function acceptRequest(bookingId) {
  if (!bookingId) {
    return Promise.reject(
      new ApiError(
        'bookingId is required.',
        400,
        'MISSING_BOOKING_ID',
      ),
    );
  }

  return request(
    `/${encodeURIComponent(bookingId)}/accept`,
    {
      method: 'PATCH',
    }
  );
}

// ---------------------------------------------------------------------------
// D6 - Reject booking
//
// PATCH /api/v1/bookings/:bookingId/reject
// ---------------------------------------------------------------------------

export function rejectRequest(bookingId, reason) {
  if (!bookingId) {
    return Promise.reject(
      new ApiError(
        'bookingId is required.',
        400,
        'MISSING_BOOKING_ID',
      ),
    );
  }

  return request(
    `/${encodeURIComponent(bookingId)}/reject`,
    {
      method: 'PATCH',
      body: {
        reason: reason || null,
      },
    }
  );
}

// ---------------------------------------------------------------------------
// D7 - Cancel booking as driver
//
// PATCH /api/v1/bookings/:bookingId/cancel
// ---------------------------------------------------------------------------

export function cancelBookingAsDriver(bookingId, reason) {
  if (!bookingId) {
    return Promise.reject(
      new ApiError(
        'bookingId is required.',
        400,
        'MISSING_BOOKING_ID',
      ),
    );
  }

  return request(
    `/${encodeURIComponent(bookingId)}/cancel`,
    {
      method: 'PATCH',
      body: {
        reason: reason || null,
      },
    }
  );
}

// ---------------------------------------------------------------------------
// D8 - Complete booking
//
// PATCH /api/v1/bookings/:bookingId/complete
// ---------------------------------------------------------------------------

export function completeBooking(bookingId) {
  if (!bookingId) {
    return Promise.reject(
      new ApiError(
        'bookingId is required.',
        400,
        'MISSING_BOOKING_ID',
      ),
    );
  }

  return request(
    `/${encodeURIComponent(bookingId)}/complete`,
    {
      method: 'PATCH',
    }
  );
}

// ---------------------------------------------------------------------------
// D9 - Get passenger booking by ID
//
// Uses existing passenger booking list.
// ---------------------------------------------------------------------------

export async function getPassengerBookingById(bookingId) {
  if (!bookingId) {
    throw new ApiError(
      'bookingId is required.',
      400,
      'MISSING_BOOKING_ID',
    );
  }

  const rows = await getAllPassengerRequests();

  const list = Array.isArray(rows) ? rows : [];

  const row = list.find(
    (item) =>
      String(item.booking_id ?? item.bookingId) ===
      String(bookingId),
  );

  if (!row) {
    throw new ApiError(
      'This booking could not be found.',
      404,
      'BOOKING_NOT_FOUND',
    );
  }

  return row;
}
