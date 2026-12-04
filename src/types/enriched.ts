import type { Buchungen } from './app';

export type EnrichedBuchungen = Buchungen & {
  terminName: string;
};
