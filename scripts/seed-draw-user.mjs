// Genera seed/draw-user.local.sql: aggiunge SOLO l'utente "sorteggio", senza toccare gli altri dati.
// Uso: node scripts/seed-draw-user.mjs && wrangler d1 execute xmas2026 --remote --file seed/draw-user.local.sql
import { readFileSync, writeFileSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';

const ITERATIONS = 10_000; // deve coincidere con worker/password.ts
const { users } = JSON.parse(readFileSync(new URL('../seed/users.local.json', import.meta.url), 'utf8'));
const u = users.find((x) => x.draw);
if (!u) {
  console.error('Nessun utente con "draw": true in seed/users.local.json');
  process.exit(1);
}
const toHex = (buf) => Buffer.from(buf).toString('hex');
const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(u.password), 'PBKDF2', false, ['deriveBits']);
const hash = toHex(
  await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: Buffer.from(salt, 'hex'), iterations: ITERATIONS },
    key,
    256,
  ),
);
const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
// INSERT semplice: se l'utente esiste già fallisce senza modificare nulla
writeFileSync(
  new URL('../seed/draw-user.local.sql', import.meta.url),
  `INSERT INTO participants (id, name, username, password_hash, password_salt) VALUES (${q(u.id)}, ${q(u.name)}, ${q(u.username)}, ${q(hash)}, ${q(salt)});\n`,
);
console.log('Scritto seed/draw-user.local.sql');
