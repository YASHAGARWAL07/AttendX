let csrfToken = '';
let csrfPromise: Promise<void> | null = null;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request(method: string, path: string, body?: unknown) {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: {
      'X-CSRF-Token': csrfToken,
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new ApiError(0, "Can't reach the server. Check your connection.");
  });

  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, data?.error ?? 'Something went wrong');
  }
  return data;
}

function refreshCsrf(): Promise<void> {
  if (!csrfPromise) {
    csrfPromise = request('GET', '/auth/csrf')
      .then((data) => {
        csrfToken = data.csrfToken;
      })
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
}

const SESSION_CHANGES = [
  '/auth/login',
  '/auth/register',
  '/auth/logout',
  '/auth/reset-password',
  '/profile/password',
  '/admin/login',
  '/admin/logout',
];

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (method !== 'GET' && !csrfToken) await refreshCsrf();
  try {
    const data = await request(method, path, body);
    // The token is tied to the session cookie, which these calls replace.
    if (SESSION_CHANGES.includes(path)) csrfToken = '';
    return data;
  } catch (error) {
    // Another tab may have logged in or out since the token was issued.
    if (error instanceof ApiError && error.message === 'Invalid CSRF token') {
      csrfToken = '';
      await refreshCsrf();
      const data = await request(method, path, body);
      if (SESSION_CHANGES.includes(path)) csrfToken = '';
      return data;
    }
    if (error instanceof ApiError && error.status === 401 && !path.startsWith('/auth/') && !path.startsWith('/admin/')) {
      window.dispatchEvent(new Event('session-expired'));
    }
    throw error;
  }
}

export const api = {
  get: <T>(path: string) => send<T>('GET', path),
  post: <T>(path: string, body?: unknown) => send<T>('POST', path, body),
  put: <T>(path: string, body: unknown) => send<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => send<T>('PATCH', path, body),
  delete: <T>(path: string) => send<T>('DELETE', path),
};
