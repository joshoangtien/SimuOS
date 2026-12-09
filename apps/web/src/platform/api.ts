export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'include',
    headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as { error?: string }).error ?? `Lỗi ${res.status}`, res.status);
  return data as T;
}

export const api = {
  get: <T>(p: string) => request<T>('GET', p),
  post: <T>(p: string, b?: unknown) => request<T>('POST', p, b ?? {}),
  del: <T>(p: string) => request<T>('DELETE', p),
};

export interface User {
  id: string;
  username: string;
  displayName: string;
}

export interface EnvInfo {
  id: string;
  osId: string;
  slot: number;
  name: string;
  initialized: boolean;
  bytesUsed: number;
  createdAt: number;
  lastUsed: number;
}
