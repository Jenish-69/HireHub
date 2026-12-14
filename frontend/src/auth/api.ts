import { authStorageKey } from './auth';

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const stored = sessionStorage.getItem(authStorageKey);

  if (stored) {
    try {
      const session: unknown = JSON.parse(stored);
      if (
        session &&
        typeof session === 'object' &&
        'accessToken' in session &&
        typeof session.accessToken === 'string'
      ) {
        headers.set('Authorization', `Bearer ${session.accessToken}`);
      }
    } catch {
      sessionStorage.removeItem(authStorageKey);
    }
  }

  return fetch(input, { ...init, headers });
}

export async function getResponseError(response: Response, fallback: string) {
  const body = await response.text();
  if (!body) return fallback;

  try {
    const data: unknown = JSON.parse(body);
    if (typeof data === 'string') return data;
    if (data && typeof data === 'object') {
      const details = data as Record<string, unknown>;
      if (typeof details.message === 'string') return details.message;
      if (typeof details.detail === 'string') return details.detail;
      const fieldErrors = Object.values(details).filter(
        (value): value is string => typeof value === 'string',
      );
      if (fieldErrors.length > 0) return fieldErrors.join(' ');
    }
  } catch {
    return body;
  }

  return body;
}
