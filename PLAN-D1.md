# Secret Santa 2026 – Piano: database D1 e login lato server

Obiettivo: le wishlist diventano persistenti e **password e abbinamenti escono dal codice del browser**.
Tutto resta sul piano gratuito di Cloudflare.

## 1. Architettura

```
Browser (React + MUI)
   │  fetch /api/*  (cookie di sessione HttpOnly)
   ▼
Cloudflare Worker  ──────────────►  D1 (SQLite)
   ├─ /api/*   → API in TypeScript     participants, wishes, sessions
   └─ tutto il resto → file statici della SPA (dist/)
```

- **Hosting:** un **Worker con static assets**, che è la soluzione oggi consigliata da Cloudflare al posto di Pages
  per le app nuove. È gratuito fino a ~100k richieste al giorno e frontend e API si pubblicano insieme con
  `npm run deploy`.
- **Sviluppo:** con `@cloudflare/vite-plugin`, `npm run dev` avvia insieme Vite e il Worker, con un **D1 locale**
  (un file SQLite in `.wrangler/`). Mentre sviluppi non si tocca il database online.

## 2. Schema (`migrations/0001_init.sql`)

| Tabella | Colonne |
|---|---|
| `participants` | `id` PK, `name`, `username` UNIQUE (case-insensitive), `password_hash`, `password_salt`, `gift_to` → participants.id |
| `wishes` | `id` PK autoincrement, `owner_id` → participants.id, `text` (max 200 caratteri), `created_at` |
| `sessions` | `token` PK (casuale, 256 bit), `participant_id`, `expires_at` |

Le password sono salvate come hash **PBKDF2-SHA256** (10k iterazioni, salt per utente), calcolato con Web Crypto
sia nel Worker sia nello script di seed. Le iterazioni sono 10k e non 100k perché il piano gratuito dei Workers
concede ~10 ms di CPU per richiesta.

## 3. Seed dei dati

- `seed/users.example.json`: elenco di utenti e abbinamenti con password finte (va nel repository).
- `seed/users.local.json`: le **password vere** (in `.gitignore`).
- `npm run seed:local` / `npm run seed:remote`: uno script calcola gli hash e genera `seed/seed.local.sql`
  (anch'esso in `.gitignore`), poi `wrangler d1 execute` lo carica nel database. Include le wishlist finte di debug.

## 4. API

| Metodo e percorso | Chi | Cosa fa |
|---|---|---|
| `POST /api/login` `{username, password}` | tutti | verifica l'hash, crea la sessione e imposta il cookie `santa_session` (HttpOnly, Secure, SameSite=Strict, 30 giorni) |
| `POST /api/logout` | loggato | cancella la sessione e il cookie |
| `GET /api/me` | loggato | `{ me: {id, name}, receiver: {id, name} }`: **solo** il proprio abbinamento |
| `GET /api/wishes/:ownerId` | loggato | consentito solo per sé stessi o per il proprio sorteggiato, altrimenti 403 |
| `POST /api/wishes` `{text}` | loggato | aggiunge un desiderio alla **propria** lista |
| `DELETE /api/wishes/:id` | loggato | cancella solo i **propri** desideri, altrimenti 404 |

Il browser non riceve mai le password, né gli abbinamenti degli altri, né chi gli fa il regalo.

## 5. Frontend

- `participants.ts` tiene solo `id`, `name` e `photo`: le foto non sono segrete e restano asset statici.
- `auth.ts` e `sessionStorage` vengono sostituiti da `api.ts`, con le chiamate `fetch` e la gestione degli errori.
- `App`: all'avvio chiama `/api/me`. Durante il caricamento mostra uno spinner MUI, poi la schermata di login o il risultato.
- Wishlist: vengono caricate quando si apre la finestra. Aggiunte e cancellazioni passano dall'API, con stato di caricamento e `Alert` in caso di errore.

## 6. Test

- **Frontend:** i test di Vitest esistenti usano un finto `api.ts` in memoria (`vi.mock`).
- **Backend:** uno script di prova che gira su `npm run dev` con il D1 locale controlla login giusto/sbagliato,
  `/api/me`, il 403 sulla lista di un altro partecipante, l'aggiunta e la cancellazione di un desiderio.

## 7. Messa online (la fai tu, serve il tuo account Cloudflare)

Da eseguire nell'ordine indicato:

1. `npx wrangler login` per collegare il tuo account Cloudflare.
2. `npx wrangler d1 create xmas2026`, poi copiare il `database_id` che restituisce in `wrangler.jsonc`.
3. `npm run db:migrate:remote` per creare le tabelle nel database online.
4. `npm run seed:remote` per caricare utenti, abbinamenti e desideri di prova.
5. `npm run deploy`, che pubblica l'app su `https://xmas2026.<tuo-sottodominio>.workers.dev`.
