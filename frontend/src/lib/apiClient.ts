const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const DEFAULT_TIMEOUT_MS = 15000;

export const TOKEN_STORAGE_KEY = "auth_token";
export const REFRESH_TOKEN_STORAGE_KEY = "refresh_token";
export const ADMIN_USER_ID_KEY = "admin_user_id";

export function getStoredAccessToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getStoredRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setSessionTokens(accessToken?: string | null, refreshToken?: string | null) {
  try {
    if (accessToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
    }
    if (refreshToken) {
      localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, refreshToken);
    }
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function clearSessionTokens() {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
    localStorage.removeItem(ADMIN_USER_ID_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getAuthHeaders(extra?: HeadersInit): Record<string, string> {
  const headers: Record<string, string> = {};
  if (extra) {
    if (extra instanceof Headers) {
      extra.forEach((v, k) => {
        headers[k] = v;
      });
    } else if (Array.isArray(extra)) {
      for (const [k, v] of extra) headers[k] = v;
    } else {
      Object.assign(headers, extra);
    }
  }
  const token = getStoredAccessToken();
  if (token && !headers["Authorization"]) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

// Single-flight refresh lock so parallel 401 responses trigger only one refresh rotation
let inflightRefresh: Promise<boolean> | null = null;

export async function refreshAccessToken(): Promise<boolean> {
  if (inflightRefresh) return inflightRefresh;

  inflightRefresh = (async () => {
    try {
      const refreshToken = getStoredRefreshToken();
      const response = await fetch(`${BASE_URL}/user/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(refreshToken ? { refreshToken } : {}),
      });

      if (!response.ok) {
        return false;
      }

      const data = await response.json();
      if (data?.token) {
        setSessionTokens(data.token, data.refreshToken);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

export interface ApiFetchOptions extends RequestInit {
  timeoutMs?: number;
  skipAuthRefresh?: boolean;
}

/**
 * Authenticated, timeout-protected fetch wrapper with transparent rotating-refresh retry on 401.
 */
export async function apiFetch(
  url: string,
  options: ApiFetchOptions = {}
): Promise<Response> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, skipAuthRefresh = false, ...init } = options;

  const execute = async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, {
        ...init,
        headers: getAuthHeaders(init.headers),
        credentials: "include",
        signal: init.signal || controller.signal,
      });
    } finally {
      window.clearTimeout(timer);
    }
  };

  let response = await execute();

  if (response.status === 401 && !skipAuthRefresh) {
    const hasExistingSession = Boolean(getStoredAccessToken() || getStoredRefreshToken());
    if (hasExistingSession) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        response = await execute();
      }
    }
  }

  return response;
}
