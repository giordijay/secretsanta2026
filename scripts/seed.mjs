// Genera seed/seed.local.sql da seed/users.local.json:
// calcola gli hash delle password e controlla che gli abbinamenti siano validi.
// Uso: node scripts/seed.mjs   (poi `wrangler d1 execute ... --file seed/seed.local.sql`)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';

// Deve coincidere con worker/password.ts
const ITERATIONS = 10_000;

const source = new URL('../seed/users.local.json', import.meta.url);
const target = new URL('../seed/seed.local.sql', import.meta.url);

if (!existsSync(source)) {
  console.error('Manca seed/users.local.json: copia seed/users.example.json e inserisci le password.');
  process.exit(1);
}

const { users, mockWishes = {} } = JSON.parse(readFileSync(source, 'utf8'));

// --- validazione abbinamenti ---
const ids = new Set(users.map((u) => u.id));
const usernames = new Set(users.map((u) => u.username.toLowerCase()));
// L'utente "draw" (pagina sorteggio) non partecipa agli abbinamenti
const players = users.filter((u) => !u.draw);
const receivers = new Set(players.map((u) => u.giftTo));
const problems = [];
if (ids.size !== users.length) problems.push('id duplicati');
if (usernames.size !== users.length) problems.push('username duplicati');
for (const u of users) {
  if (u.draw) {
    if (u.id !== 'sorteggio') problems.push('l\'utente draw deve avere id "sorteggio"');
    if (!u.password) problems.push('sorteggio non ha una password');
    continue;
  }
  if (u.giftTo === u.id) problems.push(`${u.name} regala a sé stesso`);
  if (!ids.has(u.giftTo)) problems.push(`${u.name} regala a un id inesistente: ${u.giftTo}`);
  if (!u.password || u.password === 'CAMBIAMI') problems.push(`${u.name} non ha una password`);
}
if (receivers.size !== players.length) problems.push('qualcuno riceve più di un regalo (o nessuno)');
for (const owner of Object.keys(mockWishes)) {
  if (!ids.has(owner)) problems.push(`mockWishes per id inesistente: ${owner}`);
}
if (problems.length) {
  console.error('Seed non valido:\n - ' + problems.join('\n - '));
  process.exit(1);
}

// --- hash ---
const toHex = (buf) => Buffer.from(buf).toString('hex');
async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: Buffer.from(saltHex, 'hex'), iterations: ITERATIONS },
    key,
    256,
  );
  return toHex(bits);
}

const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
const lines = [
  '-- GENERATO da scripts/seed.mjs: non modificare e non committare (contiene gli hash delle password)',
  'DELETE FROM sessions;',
  'DELETE FROM draw_order;',
  'DELETE FROM wishes;',
  'DELETE FROM participants;',
];

for (const u of users) {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await hashPassword(u.password, salt);
  lines.push(
    `INSERT INTO participants (id, name, username, password_hash, password_salt) VALUES (${q(u.id)}, ${q(u.name)}, ${q(u.username)}, ${q(hash)}, ${q(salt)});`,
  );
}
for (const u of players) {
  lines.push(`UPDATE participants SET gift_to = ${q(u.giftTo)} WHERE id = ${q(u.id)};`);
}

let t = Date.now();
for (const [owner, texts] of Object.entries(mockWishes)) {
  for (const text of texts) {
    lines.push(`INSERT INTO wishes (owner_id, text, created_at) VALUES (${q(owner)}, ${q(text)}, ${t++});`);
  }
}

writeFileSync(target, lines.join('\n') + '\n');
console.log(`Scritto seed/seed.local.sql: ${players.length} partecipanti, abbinamenti validi.`);
