/**
 * Authenticated fetch helper that includes the Authorization header.
 * Handles 401 responses by clearing stale auth state and redirecting to login.
 */
export const authFetch = async (url: string, options: RequestInit = {}): Promise<Response> => {
  const token = localStorage.getItem('accessToken');
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }
  const response = await fetch(url, { ...options, headers });

  if (response.status === 401 && !url.includes('/auth/login')) {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('auth-storage');
    window.location.href = '/login';
  }

  return response;
};

export default authFetch;
