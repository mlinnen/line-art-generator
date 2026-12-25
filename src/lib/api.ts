import { auth } from './firebase';
import type { ComplexityId, PageFormatId, ResolutionId, StyleId } from './styles';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export interface AccountProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  allowed: boolean;
  isAdmin: boolean;
  model: string;
}

export interface GenerateRequest {
  prompt: string;
  styleId: StyleId;
  pageFormat: PageFormatId;
  complexity: ComplexityId;
  resolution: ResolutionId;
  referenceImage?: {
    mimeType: string;
    data: string;
  } | null;
}

export interface GenerateResponse {
  id: string;
  mimeType: string;
  imageBase64: string;
  model: string;
  prompt: string;
  styleId: StyleId;
  pageFormat: PageFormatId;
  resolution: ResolutionId;
  complexity: ComplexityId;
  hasReferenceImage: boolean;
  createdAt: string;
}

export interface AllowlistEntry {
  email: string;
  enabled: boolean;
  note: string;
  addedBy: string;
  addedAt: string | null;
}

export interface AllowlistResponse {
  bootstrapAdmins: string[];
  envAllowedEmails: string[];
  entries: AllowlistEntry[];
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function authorizedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  if (!API_BASE_URL) {
    throw new ApiError('Studio service URL is not configured.', 500);
  }
  const user = auth.currentUser;
  if (!user) {
    throw new ApiError('Please sign in with Google first.', 401);
  }
  const idToken = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${idToken}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : null;
  } catch {
    json = null;
  }

  if (!res.ok) {
    const message =
      (typeof json?.error === 'string' && json.error) ||
      `Request failed (${res.status}). Please try again.`;
    const code = typeof json?.code === 'string' ? json.code : undefined;
    throw new ApiError(message, res.status, code);
  }

  return (json as T) || ({} as T);
}

export async function fetchAccountProfile(): Promise<AccountProfile> {
  const res = await authorizedFetch('/api/me');
  return parseJsonOrThrow<AccountProfile>(res);
}

export async function requestColoringPage(payload: GenerateRequest): Promise<GenerateResponse> {
  const res = await authorizedFetch('/api/generate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<GenerateResponse>(res);
}

export async function fetchAllowlist(): Promise<AllowlistResponse> {
  const res = await authorizedFetch('/api/admin/allowlist');
  return parseJsonOrThrow<AllowlistResponse>(res);
}

export async function addAllowlistEmail(email: string, note: string): Promise<AllowlistEntry> {
  const res = await authorizedFetch('/api/admin/allowlist', {
    method: 'POST',
    body: JSON.stringify({ email, note }),
  });
  return parseJsonOrThrow<AllowlistEntry>(res);
}

export async function removeAllowlistEmail(email: string): Promise<{ deleted: string }> {
  const res = await authorizedFetch(`/api/admin/allowlist/${encodeURIComponent(email)}`, {
    method: 'DELETE',
  });
  return parseJsonOrThrow<{ deleted: string }>(res);
}
