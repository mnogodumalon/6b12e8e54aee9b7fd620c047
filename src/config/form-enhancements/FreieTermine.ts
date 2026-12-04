// Auto-generated. Per-entity form-enhancements config for "Freie Termine".
// Written by the backend form polish (app/services/form_polish.py) from the
// generator's manifest; scripts/parse-formulas.mjs expands the formula strings.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: ["therapeutin", {"row": ["termin_beginn", "dauer"], "cols": "2fr 1fr"}, "behandlungsart", "status"],
  defaults: {
    'termin_beginn': { kind: 'today', withTime: true },
    'dauer': { kind: 'lookup', key: 'minuten_30', label: '30 Minuten' },
    'status': { kind: 'lookup', key: 'frei', label: 'Frei' },
  },
  computed: {},
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
