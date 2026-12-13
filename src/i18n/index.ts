import { getLocales } from 'expo-localization';

import { en, type Dictionary } from './en';

/**
 * Minimal, dependency-free i18n.
 * - English (`en`) is the source dictionary and defines the key set.
 * - Other locales must implement the same `Dictionary` shape (Turkish is planned, see ROADMAP).
 * - `t('a.b', { n: 3 })` interpolates `{n}` placeholders.
 */
type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type TKey = Leaves<Dictionary>;

const dictionaries: Record<string, Dictionary> = { en };

function resolveLocale(): string {
  const tag = getLocales()[0]?.languageCode ?? 'en';
  return tag in dictionaries ? tag : 'en';
}

const activeLang = resolveLocale();
let active: Dictionary = dictionaries[activeLang] ?? en;
/**
 * Formatting locale = active UI language + device region, so an English UI on a Turkish-region
 * phone shows "Monday, 14 December" (not Turkish month names) with local number conventions.
 */
export const localeTag: string = `${activeLang}-${getLocales()[0]?.regionCode ?? 'US'}`;

export function t(key: TKey, params?: Record<string, string | number>): string {
  let node: unknown = active;
  for (const part of key.split('.')) {
    node = (node as Record<string, unknown> | undefined)?.[part];
  }
  let out = typeof node === 'string' ? node : key;
  if (params) {
    for (const [k, v] of Object.entries(params)) out = out.split(`{${k}}`).join(String(v));
  }
  return out;
}

/** Test hook. */
export function __setDictionary(d: Dictionary) {
  active = d;
}

export function formatNumber(n: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat(localeTag, { maximumFractionDigits }).format(n);
}

export function formatDate(isoDate: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }): string {
  // isoDate is a local calendar date (YYYY-MM-DD). Render at noon UTC to avoid TZ day shifts.
  const d = new Date(`${isoDate}T12:00:00Z`);
  return new Intl.DateTimeFormat(localeTag, { ...opts, timeZone: 'UTC' }).format(d);
}
