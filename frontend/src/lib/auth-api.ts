import { setAccessToken } from './auth-session';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

export interface CustomerProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  emailVerifiedAt: string;
}

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function registerCustomer(input: {
  email: string;
  fullName: string;
  password: string;
  phone?: string;
}): Promise<void> {
  await request('/auth/customer/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function requestCustomerLogin(input: {
  email: string;
  password: string;
}): Promise<void> {
  await request('/auth/customer/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function verifyCustomerOtp(input: {
  email: string;
  code: string;
  purpose: 'register' | 'login';
}): Promise<CustomerProfile> {
  const response = await request<{
    accessToken: string;
    profile: CustomerProfile;
  }>('/auth/customer/otp/verify', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  setAccessToken(response.accessToken);
  return response.profile;
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...init.headers,
    },
  });

  const body: unknown = await response.json();

  if (!response.ok) {
    const error = isErrorBody(body) && body.error
      ? body.error
      : { code: 'REQUEST_FAILED', message: 'Request failed' };
    throw new ApiError(
      error.code ?? 'REQUEST_FAILED',
      error.message ?? 'Request failed',
      response.status,
    );
  }

  return body as T;
}

function isErrorBody(body: unknown): body is {
  error?: {
    code?: string;
    message?: string;
  };
} {
  return typeof body === 'object' && body !== null && 'error' in body;
}
