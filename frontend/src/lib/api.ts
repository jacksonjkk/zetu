const API_BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const SESSION_TOKEN_KEY = 'zetu.accessToken';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const parseResponse = async <T>(res: Response): Promise<T> => {
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const message =
      (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : 'Request failed');
    throw new ApiError(message, res.status);
  }

  return data as T;
};

export const setSessionToken = (token: string) => {
  localStorage.setItem(SESSION_TOKEN_KEY, token);
};

export const getSessionToken = () => localStorage.getItem(SESSION_TOKEN_KEY);

export const clearSessionToken = () => {
  localStorage.removeItem(SESSION_TOKEN_KEY);
};

const getAuthHeaders = (): HeadersInit => {
  const token = getSessionToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const apiGet = async <T>(path: string): Promise<T> => {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      ...getAuthHeaders(),
    },
  });
  return parseResponse<T>(res);
};

export const apiPost = async <T>(path: string, payload: unknown): Promise<T> => {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });

  return parseResponse<T>(res);
};

export const apiPatch = async <T>(path: string, payload: unknown): Promise<T> => {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });

  return parseResponse<T>(res);
};

export const apiDelete = async <T>(path: string): Promise<T> => {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'DELETE',
    headers: {
      ...getAuthHeaders(),
    },
  });

  return parseResponse<T>(res);
};
