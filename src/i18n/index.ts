import { getLocales } from 'expo-localization';

import { en, type Dictionary } from './en';
import { tr } from './tr';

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

export const LANGUAGES = ['en', 'tr'] as const;
export type Language = (typeof LANGUAGES)[number];
export type LanguagePreference = 'system' | Language;

const dictionaries: Record<Language, Dictionary> = { en, tr };

function systemLanguage(): Language {
  const code = getLocales()[0]?.languageCode ?? 'en';
  return (LANGUAGES as readonly string[]).includes(code) ? (code as Language) : 'en';
}

let activeLang: Language = systemLanguage();
let active: Dictionary = dictionaries[activeLang];

/**
 * Formatting locale = active UI language + device region, so an English UI on a Turkish-region
 * phone shows "Monday, 14 December" (not Turkish month names) with local number conventions.
 */
export function localeTag(): string {
  return `${activeLang}-${getLocales()[0]?.regionCode ?? (activeLang === 'tr' ? 'TR' : 'US')}`;
}

export function currentLanguage(): Language {
  return activeLang;
}

/** Applies a language preference. Callers re-render the tree afterwards (root layout keys on it). */
export function setLanguage(pref: LanguagePreference): Language {
  activeLang = pref === 'system' ? systemLanguage() : pref;
  active = dictionaries[activeLang];
  return activeLang;
}

/** Locale-aware lower-casing (Turkish dotted/dotless i: "İşlem" → "işlem", not "i̇şlem"). */
export function lower(s: string): string {
  return s.toLocaleLowerCase(activeLang);
}

function lookup(key: string): string | undefined {
  let node: unknown = active;
  for (const part of key.split('.')) {
    node = (node as Record<string, unknown> | undefined)?.[part];
  }
  return typeof node === 'string' ? node : undefined;
}

function interpolate(out: string, params?: Record<string, string | number>): string {
  if (!params) return out;
  for (const [k, v] of Object.entries(params)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

export function t(key: TKey, params?: Record<string, string | number>): string {
  return interpolate(lookup(key) ?? key, params);
}

/** Keys that hold plural forms: `{ one, other }` (CLDR categories; `other` is required). */
export type PluralKey = TKey extends infer K ? (K extends `${infer B}.other` ? B : never) : never;

/**
 * Plural-aware lookup: picks the CLDR category for `n` in the active language
 * (`one`, `few`, … falling back to `other`) and interpolates `{n}` plus `params`.
 */
export function tPlural(key: PluralKey, n: number, params?: Record<string, string | number>): string {
  const category =
    typeof Intl !== 'undefined' && typeof Intl.PluralRules === 'function'
      ? new Intl.PluralRules(activeLang).select(n)
      : n === 1
        ? 'one'
        : 'other';
  const out = lookup(`${key}.${category}`) ?? lookup(`${key}.other`) ?? key;
  return interpolate(out, { n, ...params });
}

/** Test hook. */
export function __setDictionary(d: Dictionary) {
  active = d;
}

export function formatNumber(n: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat(localeTag(), { maximumFractionDigits }).format(n);
}

export function formatDate(isoDate: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }): string {
  // isoDate is a local calendar date (YYYY-MM-DD). Render at noon UTC to avoid TZ day shifts.
  const d = new Date(`${isoDate}T12:00:00Z`);
  return new Intl.DateTimeFormat(localeTag(), { ...opts, timeZone: 'UTC' }).format(d);
}
