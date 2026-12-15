import type { GuideReference } from './types';

function parts(ref: GuideReference) {
  const year = ref.citation.match(/\((\d{4})/)?.[1] ?? '';
  const authors = ref.citation.slice(0, ref.citation.indexOf('(')).trim();
  const surnames = authors
    .split(/,\s*(?:&\s*)?|\s&\s/)
    .map((s) => s.trim())
    .filter((s) => s && !/^([A-Z]\.\s?)+$/.test(s) && !/^[A-Z]\.(\s?[A-Z]\.)*\s?[A-Z]?\.?$/.test(s));
  return { year, surnames: surnames.length ? surnames : [authors] };
}

function label(surnames: string[], year: string, full: boolean): string {
  const [first, ...rest] = surnames;
  const name =
    surnames.length === 1
      ? first
      : surnames.length === 2
        ? `${first} & ${rest[0]}`
        : full
          ? `${surnames.slice(0, -1).join(', ')} & ${surnames[surnames.length - 1]}`
          : `${first} et al.`;
  return `${name} ${year}`.trim();
}

/**
 * "Lim & Dinges 2010" / "Simons et al. 2016" from an APA citation. When another reference in
 * `among` would get the same label (two "Scharfen et al. 2018"), all surnames are listed instead.
 */
export function shortCitation(ref: GuideReference, among: readonly GuideReference[] = []): string {
  const { year, surnames } = parts(ref);
  const short = label(surnames, year, false);
  const clash = among.some((o) => {
    if (o === ref || o.id === ref.id) return false;
    const p = parts(o);
    return label(p.surnames, p.year, false) === short;
  });
  return clash ? label(surnames, year, true) : short;
}
