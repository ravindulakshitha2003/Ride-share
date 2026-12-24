import client from './client';

// Email verification before registration.
export async function sendSignupCode(email) {
  return (await client.post('/api/auth/send-signup-code', { email })).data;
}

export async function verifySignupCode(email, code) {
  return (await client.post('/api/auth/verify-signup-code', { email, code })).data;
}

// Password recovery.
export async function requestPasswordReset(email) {
  return (await client.post('/api/auth/forgot-password', { email })).data;
}

export async function verifyResetCode(email, code) {
  return (await client.post('/api/auth/verify-reset-code', { email, code })).data;
}

export async function resetPassword(resetToken, newPassword) {
  return (await client.post('/api/auth/reset-password', { resetToken, newPassword })).data;
}
