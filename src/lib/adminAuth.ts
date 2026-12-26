export type AdminAuthSource = 'env' | 'claimed' | 'none';

export interface AdminAuthStatus {
  configured: boolean;
  source: AdminAuthSource;
  authenticated: boolean;
  username: string | null;
}

export interface AdminSessionResult {
  token: string;
  username: string;
  source: Exclude<AdminAuthSource, 'none'>;
  expiresAt: number;
}

// Session token is held strictly in JS memory (never localStorage or sessionStorage).
let inMemoryToken: string | null = null;
let onUnauthorizedHandler: (() => void) | null = null;

export function getAdminToken(): string | null {
  return inMemoryToken;
}

export function setAdminToken(token: string | null): void {
  inMemoryToken = token;
}

export function setOnAdminUnauthorized(handler: (() => void) | null): void {
  onUnauthorizedHandler = handler;
}

export function notifyAdminUnauthorized(): void {
  inMemoryToken = null;
  if (onUnauthorizedHandler) {
    onUnauthorizedHandler();
  }
}

export function buildAdminAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return headers;
}

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: unknown };
    if (typeof data?.error === 'string' && data.error.trim().length > 0) {
      return data.error;
    }
  } catch {
    // ignore JSON parse failure
  }
  return fallback;
}

export async function fetchAdminAuthStatus(): Promise<AdminAuthStatus> {
  const res = await fetch('/api/admin/auth/status', {
    method: 'GET',
    headers: buildAdminAuthHeaders(),
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Could not check admin login status.'));
  }
  return (await res.json()) as AdminAuthStatus;
}

export async function setupAdminAccount(
  username: string,
  password: string,
): Promise<AdminSessionResult> {
  const res = await fetch('/api/admin/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Could not create admin login.'));
  }
  const result = (await res.json()) as AdminSessionResult;
  setAdminToken(result.token);
  return result;
}

export async function loginAdmin(username: string, password: string): Promise<AdminSessionResult> {
  const res = await fetch('/api/admin/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Incorrect username or password.'));
  }
  const result = (await res.json()) as AdminSessionResult;
  setAdminToken(result.token);
  return result;
}

export async function logoutAdmin(): Promise<void> {
  const headers = buildAdminAuthHeaders();
  setAdminToken(null);
  try {
    await fetch('/api/admin/auth/logout', { method: 'POST', headers });
  } catch {
    // ignore network failure during logout after clearing in-memory token
  }
}

export async function changeAdminPassword(input: {
  currentPassword: string;
  newUsername: string;
  newPassword: string;
}): Promise<AdminSessionResult> {
  const res = await fetch('/api/admin/auth/change-password', {
    method: 'POST',
    headers: buildAdminAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(input),
  });
  if (res.status === 401) {
    const message = await parseError(res, 'Current password is incorrect.');
    // Only clear session if the bearer session itself expired (not wrong current password)
    if (message.toLowerCase().includes('sign in')) {
      notifyAdminUnauthorized();
    }
    throw new Error(message);
  }
  if (!res.ok) {
    throw new Error(await parseError(res, 'Could not update password.'));
  }
  const result = (await res.json()) as AdminSessionResult;
  setAdminToken(result.token);
  return result;
}
