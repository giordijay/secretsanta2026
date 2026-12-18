// Prova dell'API contro un server in esecuzione (default: `npm run dev` su http://localhost:5173).
// Uso: npm run test:api   oppure   BASE_URL=https://xmas2026.xxx.workers.dev npm run test:api
// Lascia il database com'era: il desiderio aggiunto viene cancellato.
const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const USER = process.env.SMOKE_USER ?? 'admin';
const PASS = process.env.SMOKE_PASS ?? 'admin';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : `  ${detail}`}`);
  if (!ok) failures++;
}

async function call(path, { cookie, ...init } = {}) {
  const headers = { ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) };
  const res = await fetch(BASE + path, { ...init, headers });
  const body = await res.json().catch(() => null);
  return { status: res.status, body, setCookie: res.headers.get('set-cookie') };
}

const anon = await call('/api/me');
check('/api/me senza login → 401', anon.status === 401, anon.status);

const bad = await call('/api/login', { method: 'POST', body: JSON.stringify({ username: USER, password: 'sbagliata' }) });
check('login con password sbagliata → 401', bad.status === 401, bad.status);

const ok = await call('/api/login', { method: 'POST', body: JSON.stringify({ username: USER.toUpperCase(), password: PASS }) });
check('login corretto (username maiuscolo) → 200', ok.status === 200, JSON.stringify(ok.body));
check('cookie HttpOnly impostato', /santa_session=\w+;.*HttpOnly/i.test(ok.setCookie ?? ''), ok.setCookie);
check('la risposta non contiene password o hash', !/password|hash|salt/i.test(JSON.stringify(ok.body)));
const cookie = ok.setCookie?.split(';')[0];
const { me, receiver } = ok.body ?? {};

const meRes = await call('/api/me', { cookie });
check('/api/me con sessione → 200 con me e receiver', meRes.status === 200 && meRes.body?.receiver?.id === receiver?.id);

const mine = await call(`/api/wishes/${me?.id}`, { cookie });
check('posso leggere la mia lista', mine.status === 200 && Array.isArray(mine.body));

const theirs = await call(`/api/wishes/${receiver?.id}`, { cookie });
check('posso leggere la lista del mio sorteggiato', theirs.status === 200 && Array.isArray(theirs.body));

const others = ['luca', 'francesca', 'daniela', 'ilaria', 'rosa', 'antonio', 'enrico'].find(
  (id) => id !== me?.id && id !== receiver?.id,
);
const forbidden = await call(`/api/wishes/${others}`, { cookie });
check(`NON posso leggere la lista di ${others} → 403`, forbidden.status === 403, forbidden.status);

const empty = await call('/api/wishes', { cookie, method: 'POST', body: JSON.stringify({ text: '   ' }) });
check('desiderio vuoto → 400', empty.status === 400, empty.status);

const added = await call('/api/wishes', { cookie, method: 'POST', body: JSON.stringify({ text: 'Prova smoke test' }) });
check('aggiungo un desiderio → 201', added.status === 201 && added.body?.text === 'Prova smoke test', JSON.stringify(added.body));

if (theirs.body?.[0]) {
  const notMine = await call(`/api/wishes/${theirs.body[0].id}`, { cookie, method: 'DELETE' });
  check('NON posso cancellare un desiderio altrui → 404', notMine.status === 404, notMine.status);
}

const removed = await call(`/api/wishes/${added.body?.id}`, { cookie, method: 'DELETE' });
check('cancello il mio desiderio → 200', removed.status === 200, removed.status);

const out = await call('/api/logout', { cookie, method: 'POST' });
check('logout → 200', out.status === 200);
const after = await call('/api/me', { cookie });
check('dopo il logout la sessione non vale più → 401', after.status === 401, after.status);

console.log(failures ? `\n${failures} controlli falliti` : '\nTutti i controlli passati');
process.exit(failures ? 1 : 0);
