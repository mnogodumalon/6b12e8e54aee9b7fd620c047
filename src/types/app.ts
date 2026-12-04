import { lookupLabel } from '@/i18n';

// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
/** A raw record URL (applookup reference). NEVER render this directly
 *  in JSX — it is a URL, not a display value. Show the enriched `*Name`
 *  field or resolve it via the entity map instead. Assignable to/from
 *  string everywhere; the `& {}` keeps the alias NAME visible in tsc
 *  error messages (a plain primitive alias gets normalized away). */
export type RecordUrl = string & {};
export type GeoLocation = { lat: number; long: number; info?: string };
/** A geo value as the REST API takes it on WRITE: `info` is required there
 *  (400 illegal_field_value "must contain the key 'info'" without it). A point
 *  nobody named — the device's position, a map click — is named by its
 *  coordinates. Every write path calls this (service, public client); anything
 *  that is not a point passes through untouched. */
export function geoForWire(v: unknown): unknown {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  const g = v as { lat?: unknown; long?: unknown; info?: unknown };
  if (typeof g.lat !== 'number' || typeof g.long !== 'number') return v;
  if (typeof g.info === 'string' && g.info.trim()) return v;
  return { ...g, info: `${g.lat.toFixed(5)}, ${g.long.toFixed(5)}` };
}

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface FreieTermine {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    therapeutin?: LookupValue;
    termin_beginn?: string; // Format: YYYY-MM-DD oder ISO String
    dauer?: LookupValue;
    behandlungsart?: LookupValue;
    status?: LookupValue;
  };
}

export interface Buchungen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    termin?: RecordUrl; // applookup -> URL zu 'FreieTermine' Record
    vorname?: string;
    nachname?: string;
    geburtsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    telefon?: string;
    email?: string;
    hat_verordnung?: boolean;
    verordnung_datei?: string;
    krankenkasse?: LookupValue;
    beschwerden?: string;
    buchungsstatus?: LookupValue;
  };
}

export const APP_IDS = {
  FREIE_TERMINE: '6b12e8d5b3292463bfd8a47f',
  BUCHUNGEN: '6b12e8d84eeed16828a5f8ca',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'freie_termine': {
    therapeutin: [{ key: "therapeutin_1", get label() { return lookupLabel('freie_termine', 'therapeutin', "therapeutin_1") ?? "Therapeutin 1"; } }, { key: "therapeutin_2", get label() { return lookupLabel('freie_termine', 'therapeutin', "therapeutin_2") ?? "Therapeutin 2"; } }, { key: "therapeutin_3", get label() { return lookupLabel('freie_termine', 'therapeutin', "therapeutin_3") ?? "Therapeutin 3"; } }],
    dauer: [{ key: "minuten_30", get label() { return lookupLabel('freie_termine', 'dauer', "minuten_30") ?? "30 Minuten"; } }, { key: "minuten_60", get label() { return lookupLabel('freie_termine', 'dauer', "minuten_60") ?? "60 Minuten"; } }],
    behandlungsart: [{ key: "krankengymnastik", get label() { return lookupLabel('freie_termine', 'behandlungsart', "krankengymnastik") ?? "Krankengymnastik"; } }, { key: "manuelle_therapie", get label() { return lookupLabel('freie_termine', 'behandlungsart', "manuelle_therapie") ?? "Manuelle Therapie"; } }, { key: "lymphdrainage", get label() { return lookupLabel('freie_termine', 'behandlungsart', "lymphdrainage") ?? "Lymphdrainage"; } }],
    status: [{ key: "frei", get label() { return lookupLabel('freie_termine', 'status', "frei") ?? "Frei"; } }, { key: "vergeben", get label() { return lookupLabel('freie_termine', 'status', "vergeben") ?? "Vergeben"; } }],
  },
  'buchungen': {
    krankenkasse: [{ key: "gesetzlich", get label() { return lookupLabel('buchungen', 'krankenkasse', "gesetzlich") ?? "Gesetzlich"; } }, { key: "privat", get label() { return lookupLabel('buchungen', 'krankenkasse', "privat") ?? "Privat"; } }, { key: "selbstzahler", get label() { return lookupLabel('buchungen', 'krankenkasse', "selbstzahler") ?? "Selbstzahler"; } }],
    buchungsstatus: [{ key: "angefragt", get label() { return lookupLabel('buchungen', 'buchungsstatus', "angefragt") ?? "Angefragt"; } }, { key: "bestaetigt", get label() { return lookupLabel('buchungen', 'buchungsstatus', "bestaetigt") ?? "Bestätigt"; } }, { key: "abgesagt", get label() { return lookupLabel('buchungen', 'buchungsstatus', "abgesagt") ?? "Abgesagt"; } }],
  },
};

// Optimistic LookupValue writes: never re-type a label — resolve the schema
// option instead (its label is a locale-aware getter; falls back to the key).
// WRONG: status: { key: 'offen', label: 'Offen' }   (frozen in one language)
// RIGHT: status: lookupOption('<appKey>', 'status', 'offen')
export function lookupOption(app: string, field: string, key: string): LookupValue {
  return LOOKUP_OPTIONS[app]?.[field]?.find(o => o.key === key) ?? { key, label: key };
}

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'freie_termine': {
    'therapeutin': 'lookup/radio',
    'termin_beginn': 'date/datetimeminute',
    'dauer': 'lookup/radio',
    'behandlungsart': 'lookup/select',
    'status': 'lookup/radio',
  },
  'buchungen': {
    'termin': 'applookup/select',
    'vorname': 'string/text',
    'nachname': 'string/text',
    'geburtsdatum': 'date/date',
    'telefon': 'string/tel',
    'email': 'string/email',
    'hat_verordnung': 'bool',
    'verordnung_datei': 'file',
    'krankenkasse': 'lookup/radio',
    'beschwerden': 'string/textarea',
    'buchungsstatus': 'lookup/radio',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateFreieTermine = StripLookup<FreieTermine['fields']>;
export type CreateBuchungen = StripLookup<Buchungen['fields']>;