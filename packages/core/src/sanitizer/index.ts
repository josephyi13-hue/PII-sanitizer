import {
  ENTITY_CATEGORIES,
  type EntityCategory,
  type SanitizeOptions,
  type SanitizeResult,
} from "../types.js";

export type { EntityCategory, SanitizeOptions, SanitizeResult };

interface EntityMatch {
  start: number;
  end: number;
  value: string;
  category: EntityCategory;
}

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const SSN_PATTERN = /\b\d{3}-\d{2}-\d{4}\b/g;
const PHONE_PATTERN =
  /(?<!\d)(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}(?!\d)/g;
const CREDIT_CARD_PATTERN = /\b\d(?:[ -]?\d){12,18}\b/g;
const IPV4_PATTERN =
  /\b(?:(?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)\b/g;
const IPV6_PATTERN =
  /\b(?:[A-F0-9]{1,4}:){7}[A-F0-9]{1,4}\b|\b(?:[A-F0-9]{1,4}:){1,7}:|\b(?:[A-F0-9]{1,4}:){1,6}:[A-F0-9]{1,4}\b/gi;
const ISO_DATE_PATTERN = /\b\d{4}-\d{2}-\d{2}\b/g;
const NUMERIC_DATE_PATTERN = /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/g;
const WRITTEN_DATE_PATTERN =
  /\b(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}\b/gi;

function isCategoryEnabled(
  category: EntityCategory,
  disabled: ReadonlySet<EntityCategory>,
): boolean {
  return !disabled.has(category);
}

function collectRegexMatches(
  input: string,
  pattern: RegExp,
  category: EntityCategory,
  accept: (value: string) => boolean = () => true,
): EntityMatch[] {
  const matches: EntityMatch[] = [];
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  const regex = new RegExp(pattern.source, flags);
  let result = regex.exec(input);

  while (result) {
    const value = result[0];
    if (value.length > 0 && accept(value)) {
      matches.push({
        start: result.index,
        end: result.index + value.length,
        value,
        category,
      });
    }
    if (value.length === 0) {
      regex.lastIndex += 1;
    }
    result = regex.exec(input);
  }

  return matches;
}

function collectLiteralMatches(
  input: string,
  needle: string,
  category: EntityCategory,
): EntityMatch[] {
  const matches: EntityMatch[] = [];
  if (needle.length === 0) {
    return matches;
  }

  let fromIndex = 0;
  while (fromIndex <= input.length - needle.length) {
    const start = input.indexOf(needle, fromIndex);
    if (start === -1) {
      break;
    }
    matches.push({
      start,
      end: start + needle.length,
      value: needle,
      category,
    });
    fromIndex = start + 1;
  }

  return matches;
}

export function luhnCheck(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 13 || digits.length > 19) {
    return false;
  }

  let sum = 0;
  let shouldDouble = false;

  for (let index = digits.length - 1; index >= 0; index -= 1) {
    const digitChar = digits[index];
    if (digitChar === undefined) {
      return false;
    }
    let digit = Number.parseInt(digitChar, 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

function rangesOverlap(a: EntityMatch, b: EntityMatch): boolean {
  return a.start < b.end && b.start < a.end;
}

function selectNonOverlapping(matches: EntityMatch[]): EntityMatch[] {
  const ranked = [...matches].sort((left, right) => {
    const lengthDelta = right.end - right.start - (left.end - left.start);
    if (lengthDelta !== 0) {
      return lengthDelta;
    }
    if (left.start !== right.start) {
      return left.start - right.start;
    }
    return left.category.localeCompare(right.category);
  });

  const selected: EntityMatch[] = [];
  for (const candidate of ranked) {
    if (selected.some((existing) => rangesOverlap(existing, candidate))) {
      continue;
    }
    selected.push(candidate);
  }

  return selected.sort((left, right) => left.start - right.start);
}

function collectMatches(
  input: string,
  options: SanitizeOptions | undefined,
): EntityMatch[] {
  const disabled = new Set(options?.disabledCategories ?? []);
  const matches: EntityMatch[] = [];

  if (isCategoryEnabled("EMAIL", disabled)) {
    matches.push(...collectRegexMatches(input, EMAIL_PATTERN, "EMAIL"));
  }
  if (isCategoryEnabled("SSN", disabled)) {
    matches.push(...collectRegexMatches(input, SSN_PATTERN, "SSN"));
  }
  if (isCategoryEnabled("PHONE", disabled)) {
    matches.push(...collectRegexMatches(input, PHONE_PATTERN, "PHONE"));
  }
  if (isCategoryEnabled("CREDIT_CARD", disabled)) {
    matches.push(
      ...collectRegexMatches(input, CREDIT_CARD_PATTERN, "CREDIT_CARD", luhnCheck),
    );
  }
  if (isCategoryEnabled("IP_ADDRESS", disabled)) {
    matches.push(...collectRegexMatches(input, IPV4_PATTERN, "IP_ADDRESS"));
    matches.push(...collectRegexMatches(input, IPV6_PATTERN, "IP_ADDRESS"));
  }
  if (isCategoryEnabled("DATE", disabled)) {
    matches.push(...collectRegexMatches(input, ISO_DATE_PATTERN, "DATE"));
    matches.push(...collectRegexMatches(input, NUMERIC_DATE_PATTERN, "DATE"));
    matches.push(...collectRegexMatches(input, WRITTEN_DATE_PATTERN, "DATE"));
  }
  if (isCategoryEnabled("CUSTOM", disabled)) {
    for (const entry of options?.customDenyList ?? []) {
      matches.push(...collectLiteralMatches(input, entry, "CUSTOM"));
    }
  }

  return matches;
}

/**
 * Pseudonymize PII in `input` with deterministic indexed tokens.
 * Identical values reuse the same token. Overlaps keep the longest match.
 */
export function sanitizeText(
  input: string,
  options?: SanitizeOptions,
): SanitizeResult {
  const selected = selectNonOverlapping(collectMatches(input, options));
  const vault: Record<string, string> = {};
  const counts: Record<string, number> = {};
  const tokenByValue = new Map<string, string>();
  const nextIndex: Record<string, number> = {};

  for (const category of ENTITY_CATEGORIES) {
    counts[category] = 0;
    nextIndex[category] = 1;
  }

  let cursor = 0;
  let sanitized = "";

  for (const match of selected) {
    sanitized += input.slice(cursor, match.start);
    const reuseKey = `${match.category}\u0000${match.value}`;
    let token = tokenByValue.get(reuseKey);
    if (!token) {
      const index = nextIndex[match.category] ?? 1;
      token = `[${match.category}_${index}]`;
      nextIndex[match.category] = index + 1;
      tokenByValue.set(reuseKey, token);
      vault[token] = match.value;
    }
    sanitized += token;
    counts[match.category] = (counts[match.category] ?? 0) + 1;
    cursor = match.end;
  }

  sanitized += input.slice(cursor);

  return { sanitized, vault, counts };
}
