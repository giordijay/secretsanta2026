// Finta implementazione di src/api.ts per i test: stesse regole del Worker, dati in memoria.
import type { ParticipantId } from '../data/participants';
import type { Draw, Person, Session, Wish } from '../api';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const users: Array<{ id: string; name: string; username: string; password: string; giftTo: ParticipantId | null }> = [
  { id: 'luca', name: 'Luca', username: 'admin', password: 'admin', giftTo: 'ilaria' },
  { id: 'ilaria', name: 'Ilaria', username: 'Ilaria', password: 'lovenature', giftTo: 'francesca' },
  { id: 'antonio', name: 'Antonio', username: 'Tony', password: 'padre', giftTo: 'luca' },
  { id: 'rosa', name: 'Rosa', username: 'Rosa', password: 'incentivi', giftTo: 'daniela' },
  { id: 'sorteggio', name: 'Sorteggio', username: 'sorteggio', password: 'sorteggio', giftTo: null },
];

let current: (typeof users)[number] | null = null;
let wishes: Record<string, Wish[]> = {};
let nextId = 1;
let draw: Draw = { order: null, expiresAt: null };

export function resetFake(loggedInAs: ParticipantId | null = null) {
  current = users.find((u) => u.id === loggedInAs) ?? null;
  nextId = 1;
  draw = { order: null, expiresAt: null };
  const w = (text: string) => ({ id: nextId++, text });
  wishes = {
    luca: [w('Tastiera meccanica'), w('Libro di fantascienza')],
    ilaria: [w('Piantina grassa')],
    antonio: [],
    rosa: [],
  };
}

const person = (id: string) => ({ id, name: users.find((x) => x.id === id)?.name ?? id });

const session = (): Session => ({
  me: person(current!.id),
  receiver: current!.giftTo ? (person(current!.giftTo) as Person) : null,
});

function requireUser() {
  if (!current) throw new ApiError('Non autenticato', 401);
  return current;
}

export async function getSession(): Promise<Session | null> {
  return current ? session() : null;
}

export async function login(username: string, password: string): Promise<Session | null> {
  const u = users.find((x) => x.username.toLowerCase() === username.trim().toLowerCase());
  if (!u || u.password !== password) return null;
  current = u;
  return session();
}

export async function logout(): Promise<void> {
  current = null;
}

export async function getWishes(ownerId: ParticipantId): Promise<Wish[]> {
  const u = requireUser();
  if (ownerId !== u.id && ownerId !== u.giftTo) throw new ApiError('Non autorizzato', 403);
  return [...(wishes[ownerId] ?? [])];
}

export async function addWish(text: string): Promise<Wish> {
  const u = requireUser();
  const wish = { id: nextId++, text: text.trim() };
  wishes[u.id] = [...(wishes[u.id] ?? []), wish];
  return wish;
}

export async function removeWish(id: number): Promise<void> {
  const u = requireUser();
  const before = wishes[u.id]?.length ?? 0;
  wishes[u.id] = (wishes[u.id] ?? []).filter((w) => w.id !== id);
  if (wishes[u.id].length === before) throw new ApiError('Desiderio non trovato', 404);
}

/** Ordine "casuale" ma deterministico nei test: inverso dell'elenco, così si distingue dall'ordine originale */
export async function startDraw(): Promise<Draw> {
  const u = requireUser();
  if (u.id !== 'sorteggio') throw new ApiError('Non autorizzato', 403);
  if (!draw.order) {
    draw = {
      order: users
        .filter((x) => x.giftTo)
        .map((x) => person(x.id) as Person)
        .reverse(),
      expiresAt: Date.now() + 3_600_000,
    };
  }
  return draw;
}

export async function getDraw(): Promise<Draw> {
  requireUser();
  return draw;
}

export async function clearDraw(): Promise<void> {
  requireUser();
  draw = { order: null, expiresAt: null };
}
