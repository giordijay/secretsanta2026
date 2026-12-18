import { hashPassword, randomToken, safeEqual } from './password';

interface Env {
  DB: D1Database;
}

interface SessionUser {
  id: string;
  name: string;
  gift_to: string | null;
}

const COOKIE = 'santa_session';
const SESSION_DAYS = 30;
const MAX_WISH_LENGTH = 200;
const MAX_WISHES = 50;
const DRAW_USER = 'sorteggio';
const DRAW_TTL_MS = 3_600_000; // l'ordine di consegna resta valido un'ora
// Salt fittizio: anche per uno username inesistente si calcola un hash, così i tempi di risposta non lo rivelano.
const DUMMY_SALT = '00000000000000000000000000000000';

const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const error = (message: string, status: number) => json({ error: message }, status);

function sessionCookie(token: string, maxAgeSeconds: number): string {
  return `${COOKIE}=${token}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAgeSeconds}`;
}

function readCookie(request: Request): string | null {
  const header = request.headers.get('Cookie') ?? '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return v.join('=') || null;
  }
  return null;
}

async function readJson<T>(request: Request): Promise<T | null> {
  if (!request.headers.get('Content-Type')?.includes('application/json')) return null;
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

async function currentUser(request: Request, env: Env): Promise<SessionUser | null> {
  const token = readCookie(request);
  if (!token) return null;
  return env.DB.prepare(
    `SELECT p.id, p.name, p.gift_to FROM sessions s JOIN participants p ON p.id = s.participant_id
     WHERE s.token = ? AND s.expires_at > ?`,
  )
    .bind(token, Date.now())
    .first<SessionUser>();
}

async function mePayload(user: SessionUser, env: Env) {
  const receiver = user.gift_to
    ? await env.DB.prepare('SELECT id, name FROM participants WHERE id = ?')
        .bind(user.gift_to)
        .first<{ id: string; name: string }>()
    : null;
  return { me: { id: user.id, name: user.name }, receiver };
}

// ---------- handler ----------

async function login(request: Request, env: Env): Promise<Response> {
  const body = await readJson<{ username?: unknown; password?: unknown }>(request);
  if (typeof body?.username !== 'string' || typeof body?.password !== 'string') {
    return error('Richiesta non valida', 400);
  }

  const row = await env.DB.prepare(
    'SELECT id, name, gift_to, password_hash, password_salt FROM participants WHERE username = ?',
  )
    .bind(body.username.trim())
    .first<SessionUser & { password_hash: string; password_salt: string }>();

  const hash = await hashPassword(body.password, row?.password_salt ?? DUMMY_SALT);
  if (!row || !safeEqual(hash, row.password_hash)) {
    return error('Username o password non corretti', 401);
  }

  const token = randomToken();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now),
    env.DB.prepare('INSERT INTO sessions (token, participant_id, expires_at) VALUES (?, ?, ?)').bind(
      token,
      row.id,
      now + SESSION_DAYS * 86_400_000,
    ),
  ]);

  return json(await mePayload(row, env), 200, {
    'Set-Cookie': sessionCookie(token, SESSION_DAYS * 86_400),
  });
}

async function logout(request: Request, env: Env): Promise<Response> {
  const token = readCookie(request);
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
}

async function listWishes(user: SessionUser, ownerId: string, env: Env): Promise<Response> {
  // Si può vedere solo la propria lista o quella del proprio sorteggiato
  if (ownerId !== user.id && ownerId !== user.gift_to) return error('Non autorizzato', 403);
  const { results } = await env.DB.prepare(
    'SELECT id, text FROM wishes WHERE owner_id = ? ORDER BY created_at, id',
  )
    .bind(ownerId)
    .all<{ id: number; text: string }>();
  return json(results);
}

async function addWish(request: Request, user: SessionUser, env: Env): Promise<Response> {
  const body = await readJson<{ text?: unknown }>(request);
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text) return error('Il desiderio è vuoto', 400);
  if (text.length > MAX_WISH_LENGTH) return error(`Massimo ${MAX_WISH_LENGTH} caratteri`, 400);

  const count = await env.DB.prepare('SELECT count(*) AS n FROM wishes WHERE owner_id = ?')
    .bind(user.id)
    .first<number>('n');
  if ((count ?? 0) >= MAX_WISHES) return error(`Massimo ${MAX_WISHES} desideri`, 400);

  const wish = await env.DB.prepare(
    'INSERT INTO wishes (owner_id, text, created_at) VALUES (?, ?, ?) RETURNING id, text',
  )
    .bind(user.id, text, Date.now())
    .first<{ id: number; text: string }>();
  return json(wish, 201);
}

async function removeWish(user: SessionUser, wishId: number, env: Env): Promise<Response> {
  const result = await env.DB.prepare('DELETE FROM wishes WHERE id = ? AND owner_id = ?')
    .bind(wishId, user.id)
    .run();
  return result.meta.changes ? json({ ok: true }) : error('Desiderio non trovato', 404);
}

// ---------- ordine di consegna (solo utente "sorteggio") ----------

interface Person {
  id: string;
  name: string;
}

async function readDraw(env: Env): Promise<{ order: Person[]; expiresAt: number } | null> {
  const row = await env.DB.prepare('SELECT order_json, expires_at FROM draw_order WHERE id = 1').first<{
    order_json: string;
    expires_at: number;
  }>();
  if (!row) return null;
  if (row.expires_at <= Date.now()) {
    await env.DB.prepare('DELETE FROM draw_order WHERE id = 1').run();
    return null;
  }
  return { order: JSON.parse(row.order_json) as Person[], expiresAt: row.expires_at };
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  const r = new Uint32Array(a.length);
  crypto.getRandomValues(r);
  // Fisher-Yates (il bias del modulo è trascurabile con pochi elementi)
  for (let i = a.length - 1; i > 0; i--) {
    const j = r[i] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Restituisce l'ordine ancora valido; se non c'è (e create=true) ne genera uno nuovo. */
async function drawResponse(env: Env, create: boolean): Promise<Response> {
  let draw = await readDraw(env);
  if (!draw && create) {
    const { results } = await env.DB.prepare('SELECT id, name FROM participants WHERE gift_to IS NOT NULL').all<Person>();
    const order = shuffle(results);
    const expiresAt = Date.now() + DRAW_TTL_MS;
    // INSERT OR IGNORE: se due richieste arrivano insieme vince la prima e l'ordine resta uno solo
    await env.DB.prepare('INSERT OR IGNORE INTO draw_order (id, order_json, expires_at) VALUES (1, ?, ?)')
      .bind(JSON.stringify(order), expiresAt)
      .run();
    draw = await readDraw(env);
  }
  return json(draw ?? { order: null, expiresAt: null });
}

// ---------- router ----------

async function route(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  const method = request.method;

  if (pathname === '/api/login' && method === 'POST') return login(request, env);
  if (pathname === '/api/logout' && method === 'POST') return logout(request, env);

  if (!pathname.startsWith('/api/')) return error('Non trovato', 404);

  const user = await currentUser(request, env);
  if (!user) return error('Non autenticato', 401);

  if (pathname === '/api/me' && method === 'GET') return json(await mePayload(user, env));
  if (pathname === '/api/wishes' && method === 'POST') return addWish(request, user, env);

  if (pathname === '/api/draw') {
    if (user.id !== DRAW_USER) return error('Non autorizzato', 403);
    if (method === 'GET') return drawResponse(env, false);
    if (method === 'POST') return drawResponse(env, true);
    if (method === 'DELETE') {
      await env.DB.prepare('DELETE FROM draw_order WHERE id = 1').run();
      return json({ ok: true });
    }
  }

  const ownerMatch = pathname.match(/^\/api\/wishes\/([a-z]+)$/);
  if (ownerMatch && method === 'GET') return listWishes(user, ownerMatch[1], env);

  const idMatch = pathname.match(/^\/api\/wishes\/(\d+)$/);
  if (idMatch && method === 'DELETE') return removeWish(user, Number(idMatch[1]), env);

  return error('Non trovato', 404);
}

export default {
  async fetch(request, env) {
    try {
      return await route(request, env);
    } catch (e) {
      console.error(e);
      return error('Errore interno', 500);
    }
  },
} satisfies ExportedHandler<Env>;
