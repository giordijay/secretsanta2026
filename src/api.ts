import type { ParticipantId } from './data/participants';

export interface Person {
  id: ParticipantId;
  name: string;
}

export interface Session {
  me: { id: string; name: string };
  /** null per l'utente "sorteggio", che non ha un abbinamento */
  receiver: Person | null;
}

export interface Draw {
  /** null se non c'è un ordine valido */
  order: Person[] | null;
  expiresAt: number | null;
}

export interface Wish {
  id: number;
  text: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      credentials: 'same-origin',
      headers: init.body ? { 'Content-Type': 'application/json', ...init.headers } : init.headers,
    });
  } catch {
    throw new ApiError('Connessione non riuscita, riprova', 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error ?? `Errore ${res.status}`, res.status);
  return data as T;
}

/** null se non c'è una sessione valida */
export async function getSession(): Promise<Session | null> {
  try {
    return await request<Session>('/me');
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}

/** null se le credenziali sono sbagliate */
export async function login(username: string, password: string): Promise<Session | null> {
  try {
    return await request<Session>('/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}

export async function logout(): Promise<void> {
  await request('/logout', { method: 'POST' });
}

export function getWishes(ownerId: ParticipantId): Promise<Wish[]> {
  return request<Wish[]>(`/wishes/${ownerId}`);
}

export function addWish(text: string): Promise<Wish> {
  return request<Wish>('/wishes', { method: 'POST', body: JSON.stringify({ text }) });
}

export async function removeWish(id: number): Promise<void> {
  await request(`/wishes/${id}`, { method: 'DELETE' });
}

export const getDraw = () => request<Draw>('/draw');
/** Crea l'ordine se non esiste ancora (o è scaduto), altrimenti restituisce quello valido */
export const startDraw = () => request<Draw>('/draw', { method: 'POST' });
export async function clearDraw(): Promise<void> {
  await request('/draw', { method: 'DELETE' });
}
