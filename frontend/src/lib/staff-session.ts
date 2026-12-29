import { useQuery } from '@tanstack/react-query';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

export interface StaffProfile {
  id: string;
  email: string;
  fullName: string;
  permissions: string[];
}

interface StaffSessionResponse {
  accessToken: string;
  profile: StaffProfile;
}

interface StaffErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

export class StaffApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'StaffApiError';
  }
}

let staffAccessToken: string | null = null;

export function getStaffAccessToken(): string | null {
  return staffAccessToken;
}

export async function fetchStaffApi<T>(
  path: string,
  init: RequestInit = {},
  extraHeaders: Record<string, string> = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  for (const [name, value] of Object.entries(extraHeaders)) {
    headers.set(name, value);
  }
  if (staffAccessToken) {
    headers.set('Authorization', `Bearer ${staffAccessToken}`);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });
  if (response.status === 204) return undefined as T;

  const body: unknown = await response.json();
  if (!response.ok) {
    const error = body && typeof body === 'object' && 'error' in body
      ? (body as StaffErrorBody).error
      : undefined;
    throw new StaffApiError(
      response.status,
      error?.code ?? 'REQUEST_FAILED',
      error?.message ?? `Request failed with status ${response.status}`,
    );
  }
  return body as T;
}

export async function loginStaff(email: string, password: string): Promise<StaffProfile> {
  const session = await fetchStaffApi<StaffSessionResponse>('/auth/staff/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  staffAccessToken = session.accessToken;
  return session.profile;
}

export async function loadStaffProfile(): Promise<StaffProfile | null> {
  if (staffAccessToken) {
    try {
      return await fetchStaffApi<StaffProfile>('/auth/staff/me', { method: 'GET' });
    } catch (error) {
      if (!(error instanceof StaffApiError) || error.status !== 401) throw error;
      staffAccessToken = null;
    }
  }

  try {
    const session = await fetchStaffApi<StaffSessionResponse>('/auth/staff/refresh', {
      method: 'POST',
      body: '{}',
    });
    staffAccessToken = session.accessToken;
    return session.profile;
  } catch (error) {
    if (error instanceof StaffApiError && (error.status === 401 || error.status === 403)) {
      staffAccessToken = null;
      return null;
    }
    throw error;
  }
}

export async function logoutStaff(): Promise<void> {
  try {
    await fetchStaffApi<void>('/auth/staff/logout', { method: 'POST', body: '{}' });
  } finally {
    staffAccessToken = null;
  }
}

export function useStaffProfile() {
  return useQuery({
    queryKey: ['staff', 'profile'],
    queryFn: loadStaffProfile,
    staleTime: 30_000,
    retry: false,
  });
}
