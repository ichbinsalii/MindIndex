import type { GuideReference } from './types';

/** "Lim & Dinges 2010" / "Simons et al. 2016" from an APA citation. */
export function shortCitation(ref: GuideReference): string {
  const year = ref.citation.match(/\((\d{4})/)?.[1] ?? '';
  const authors = ref.citation.slice(0, ref.citation.indexOf('(')).trim();
  const surnames = authors
    .split(/,\s*(?:&\s*)?|\s&\s/)
    .map((s) => s.trim())
    .filter((s) => s && !/^([A-Z]\.\s?)+$/.test(s) && !/^[A-Z]\.(\s?[A-Z]\.)*\s?[A-Z]?\.?$/.test(s));
  const first = surnames[0] ?? authors;
  const name = surnames.length === 1 ? first : surnames.length === 2 ? `${first} & ${surnames[1]}` : `${first} et al.`;
  return `${name} ${year}`.trim();
}

