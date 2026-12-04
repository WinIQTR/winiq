/**
 * Alias / name normalizer for entity matching.
 * Shared semantics with Cesar-era team-aliases (diacritics, punctuation, FC/AS…).
 */

const DIACRITICS =
  /[\u0300-\u036f]/g;

const PUNCT =
  /[.'’`\-_/\\|,;:!?()[\]{}]+/g;

const WHITESPACE =
  /\s+/g;

const CLUB_PREFIX =
  /^(fc|cf|ac|as|sc|afc|ssc|rc|cd|ud|sd|fk|sk|nk|bk|if|ik|sv)\s+/i;

const CLUB_SUFFIX =
  /\s+(fc|cf|ac|as|sc|afc|ssc|rcd?|cd|ud|sd|fk|sk|nk|bk|if|ik|sv|cf)$/i;

export function stripDiacritics(
  value: string,
): string {
  return value
    .normalize("NFD")
    .replace(DIACRITICS, "");
}

export function normalizeEntityName(
  raw: string,
): string {
  return stripDiacritics(String(raw ?? ""))
    .toLowerCase()
    .replace(PUNCT, " ")
    .replace(WHITESPACE, " ")
    .trim()
    .replace(CLUB_PREFIX, "")
    .replace(CLUB_SUFFIX, "")
    .replace(WHITESPACE, " ")
    .trim();
}

export function namesEqual(
  a: string,
  b: string,
): boolean {
  const na = normalizeEntityName(a);
  const nb = normalizeEntityName(b);
  return na.length > 0 && na === nb;
}

/** Soft containment for short alias ↔ long official name. */
export function namesSoftMatch(
  a: string,
  b: string,
): boolean {
  const na = normalizeEntityName(a);
  const nb = normalizeEntityName(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 4 && nb.includes(na)) return true;
  if (nb.length >= 4 && na.includes(nb)) return true;
  return false;
}
