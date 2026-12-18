-- Ordine di consegna dei regali (pagina "sorteggio"): una sola riga, valida per un'ora
CREATE TABLE draw_order (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  order_json TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
