import type { ApiResponse, CreateItemPayload, Item, ItemStatus } from './types';
import { normalizeItem } from './constants';

const RAW_API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
const TRIMMED_API_URL = RAW_API_URL.trim();

export function getApiUrl(): string {
  return TRIMMED_API_URL;
}

export function isApiConfigured(): boolean {
  if (!TRIMMED_API_URL) return false;
  try {
    const parsed = new URL(TRIMMED_API_URL);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export class ApiError extends Error {
  public readonly isNetworkError: boolean;
  public readonly isAborted: boolean;

  constructor(message: string, opts?: { isNetworkError?: boolean; isAborted?: boolean }) {
    super(message);
    this.name = 'ApiError';
    this.isNetworkError = Boolean(opts?.isNetworkError);
    this.isAborted = Boolean(opts?.isAborted);
  }
}

async function postApi(
  payload: Record<string, unknown>,
  signal?: AbortSignal
): Promise<ApiResponse> {
  if (!isApiConfigured()) {
    throw new ApiError('VITE_API_URL is not configured.');
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError('You appear to be offline. Check your connection and try again.', {
      isNetworkError: true,
    });
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 30_000);

  const forwardAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      window.clearTimeout(timeoutId);
      throw new ApiError('Request cancelled', { isAborted: true });
    }
    signal.addEventListener('abort', forwardAbort, { once: true });
  }

  try {
    const response = await fetch(TRIMMED_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiError(`Server responded with status ${response.status}. Please try again.`);
    }

    const text = await response.text();
    let data: ApiResponse;
    try {
      data = JSON.parse(text) as ApiResponse;
    } catch {
      throw new ApiError('Received an unexpected response from the server.');
    }

    if (!data || typeof data !== 'object') {
      throw new ApiError('Received an invalid response from the server.');
    }

    if (!data.ok) {
      throw new ApiError(data.error || 'Something went wrong. Please try again.');
    }

    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (signal?.aborted) {
        throw new ApiError('Request cancelled', { isAborted: true });
      }
      throw new ApiError('Request timed out. Please try again.', { isNetworkError: true });
    }
    throw new ApiError('Could not reach the server. Check your connection and try again.', {
      isNetworkError: true,
    });
  } finally {
    window.clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener('abort', forwardAbort);
    }
  }
}

export async function apiLogin(studentId: string): Promise<{ isAdmin: boolean }> {
  const data = await postApi({ action: 'login', studentId });
  return { isAdmin: Boolean(data.isAdmin) };
}

export async function apiList(studentId: string, signal?: AbortSignal): Promise<Item[]> {
  const data = await postApi({ action: 'list', studentId }, signal);
  return Array.isArray(data.items) ? data.items.map((item) => normalizeItem(item)) : [];
}

export async function apiCreate(studentId: string, payload: CreateItemPayload): Promise<void> {
  await postApi({
    action: 'create',
    studentId,
    code: payload.code.trim(),
    type: payload.type,
    title: payload.title.trim(),
    category: payload.category,
    description: payload.description.trim(),
    location: payload.location,
    date: payload.date,
    name: payload.name.trim(),
    email: payload.email.trim(),
    phone: payload.phone.trim(),
    pin: payload.pin.trim(),
    image: payload.image,
    holding: payload.type === 'found' ? payload.holding : '',
    place: payload.type === 'found' && payload.holding === 'submitted' ? payload.place.trim() : '',
    department:
      payload.type === 'found' && payload.holding === 'submitted' ? payload.department.trim() : '',
  });
}

export async function apiLike(studentId: string, id: string): Promise<void> {
  await postApi({ action: 'like', studentId, id });
}

export async function apiComment(
  studentId: string,
  id: string,
  name: string,
  text: string
): Promise<void> {
  await postApi({
    action: 'comment',
    studentId,
    id,
    name: name.trim(),
    text: text.trim(),
  });
}

export async function apiReport(studentId: string, id: string): Promise<void> {
  await postApi({ action: 'report', studentId, id });
}

export async function apiResolve(studentId: string, id: string, pin: string): Promise<void> {
  await postApi({ action: 'resolve', studentId, id, pin: pin.trim() });
}

export async function apiNotify(
  studentId: string,
  id: string,
  name: string,
  email: string,
  text: string
): Promise<void> {
  await postApi({
    action: 'notify',
    studentId,
    id,
    name: name.trim(),
    email: email.trim(),
    text: text.trim(),
  });
}

export async function apiAdminList(key: string, signal?: AbortSignal): Promise<Item[]> {
  const data = await postApi({ action: 'adminList', key }, signal);
  return Array.isArray(data.items) ? data.items.map((item) => normalizeItem(item)) : [];
}

export async function apiAdminStatus(key: string, id: string, status: ItemStatus): Promise<void> {
  await postApi({ action: 'adminStatus', key, id, status });
}

export async function apiAdminDelete(key: string, id: string): Promise<void> {
  await postApi({ action: 'adminDelete', key, id });
}

export async function apiAdminDeleteComment(key: string, commentId: string): Promise<void> {
  await postApi({ action: 'adminDeleteComment', key, id: commentId });
}
