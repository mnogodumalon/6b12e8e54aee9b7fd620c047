// Auto-generated. Per-entity form-enhancements config for "Buchungen".
// Written by the backend form polish (app/services/form_polish.py) from the
// generator's manifest; scripts/parse-formulas.mjs expands the formula strings.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: ["termin", {"row": ["vorname", "nachname"]}, "geburtsdatum", {"row": ["telefon", "email"], "cols": "1fr 1fr"}, "krankenkasse", "hat_verordnung", "buchungsstatus", "beschwerden"],
  defaults: {
    'buchungsstatus': { kind: 'lookup', key: 'angefragt', label: 'Angefragt' },
  },
  computed: {},
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
