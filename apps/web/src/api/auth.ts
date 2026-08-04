import { apiFetch, setStoredToken } from './client';
import type { LoginRequest, LoginResponse, MeResponse } from './types';

export function login(body: LoginRequest) {
  return apiFetch<LoginResponse>('/auth/login', { method: 'POST', body, token: null });
}

export function me() {
  return apiFetch<MeResponse>('/auth/me');
}

export async function logout(): Promise<void> {
  try {
    await apiFetch<void>('/auth/logout', { method: 'POST' });
  } finally {
    setStoredToken(null);
  }
}
