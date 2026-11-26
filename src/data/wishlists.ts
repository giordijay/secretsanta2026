import type { ParticipantId } from './participants';

export interface Wish {
  id: string;
  text: string;
}

export type Wishlists = Record<ParticipantId, Wish[]>;

/** Desideri finti a scopo di debug: non c'è database, si riparte da qui a ogni ricaricamento. */
const mock: Record<ParticipantId, string[]> = {
  luca: ['Tastiera meccanica', 'Libro di fantascienza', 'Tazza termica'],
  francesca: ['Candela profumata', 'Plaid morbido', 'Agenda 2027'],
  daniela: ['Peluche squalo', 'Kit acquerelli', 'Calzini natalizi'],
  ilaria: ['Piantina grassa', 'Borraccia', 'Guida dei sentieri di montagna'],
  rosa: ['Sciarpa di lana', 'Set di tè', 'Cornice digitale'],
  antonio: ['Bottiglia di vino rosso', 'Cappello invernale', 'Cacciavite multiuso'],
  enrico: ['Palline da golf', 'Guanti da golf', 'Binocolo per birdwatching'],
};

let counter = 0;
export function newWishId(): string {
  counter += 1;
  return `w${counter}`;
}

export function createMockWishlists(): Wishlists {
  return Object.fromEntries(
    Object.entries(mock).map(([id, texts]) => [id, texts.map((text) => ({ id: newWishId(), text }))]),
  ) as Wishlists;
}
