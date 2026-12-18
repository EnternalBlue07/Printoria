const TOKEN_KEY = 'printora_auth_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export const MATERIAL_MULTIPLIERS: Record<string, number> = {
  PLA: 1.0,
  PETG: 1.18,
  ABS: 1.24,
  TPU: 1.38,
  Resin: 1.55,
};

export const SIZE_MULTIPLIERS: Record<string, number> = {
  Small: 0.85,
  Medium: 1.0,
  Large: 1.35,
  'Custom Dimensions': 1.5,
};

export function computeConfiguredUnitPrice(basePriceInr: number, material: string, size: string): number {
  const mat = MATERIAL_MULTIPLIERS[material] ?? 1.1;
  const sz = SIZE_MULTIPLIERS[size] ?? 1.0;
  return Math.round((basePriceInr * mat * sz) / 10) * 10;
}

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export const COLOR_HEX_MAP: Record<string, string> = {
  Black: '#1E2026',
  White: '#F2EFE9',
  Red: '#D94436',
  Blue: '#356AE6',
  Yellow: '#E8B638',
  Grey: '#6C707B',
  'Custom Color Request': '#FF7138',
};
