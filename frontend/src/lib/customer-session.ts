import { useQuery } from '@tanstack/react-query';
import type { CustomerProfile } from '@/lib/auth-api';
import { ApiError, fetchApi } from '@/lib/api';
import { clearAccessToken, getAccessToken, setAccessToken } from '@/lib/auth-session';

interface CustomerSessionResponse {
  accessToken: string;
  profile: CustomerProfile;
}

async function refreshCustomerSession(): Promise<CustomerProfile | null> {
  try {
    const session = await fetchApi<CustomerSessionResponse>('/auth/customer/refresh', {
      method: 'POST',
      body: '{}',
    });
    setAccessToken(session.accessToken);
    return session.profile;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      clearAccessToken();
      return null;
    }
    throw error;
  }
}

export async function loadCustomerProfile(): Promise<CustomerProfile | null> {
  if (getAccessToken()) {
    try {
      return await fetchApi<CustomerProfile>('/auth/customer/me', { method: 'GET' });
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      clearAccessToken();
    }
  }
  return refreshCustomerSession();
}

export async function logoutCustomer(): Promise<void> {
  try {
    await fetchApi<void>('/auth/customer/logout', { method: 'POST', body: '{}' });
  } finally {
    clearAccessToken();
  }
}

export function useCustomerProfile() {
  return useQuery({
    queryKey: ['customer', 'profile'],
    queryFn: loadCustomerProfile,
    staleTime: 30_000,
    retry: false,
  });
}
