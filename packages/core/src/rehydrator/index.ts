import type { RehydrateOptions } from "../types.js";

export type { RehydrateOptions };

interface TokenCandidate {
  form: string;
  value: string;
  caseInsensitive: boolean;
  wordBoundary: boolean;
}

function parseToken(token: string): { inner: string } | undefined {
  const match = /^\[([A-Za-z]+_\d+)\]$/.exec(token);
  if (!match || match[1] === undefined) {
    return undefined;
  }
  return { inner: match[1] };
}

function isWordChar(char: string | undefined): boolean {
  return char !== undefined && /[A-Za-z0-9_]/.test(char);
}

function hasWordBoundaries(input: string, start: number, length: number): boolean {
  const first = input[start];
  const last = input[start + length - 1];
  const before = start === 0 ? undefined : input[start - 1];
  const after = start + length >= input.length ? undefined : input[start + length];
  const startOk = !isWordChar(first) || !isWordChar(before);
  const endOk = !isWordChar(last) || !isWordChar(after);
  return startOk && endOk;
}

function matchesAt(input: string, index: number, candidate: TokenCandidate): boolean {
  if (index + candidate.form.length > input.length) {
    return false;
  }

  const slice = input.slice(index, index + candidate.form.length);
  const equal = candidate.caseInsensitive
    ? slice.toLowerCase() === candidate.form.toLowerCase()
    : slice === candidate.form;
  if (!equal) {
    return false;
  }

  if (candidate.wordBoundary && !hasWordBoundaries(input, index, candidate.form.length)) {
    return false;
  }

  return true;
}

function buildCandidates(
  vault: Record<string, string>,
  fuzzy: boolean,
): TokenCandidate[] {
  const candidates: TokenCandidate[] = [];

  for (const [token, value] of Object.entries(vault)) {
    candidates.push({
      form: token,
      value,
      caseInsensitive: fuzzy,
      wordBoundary: false,
    });

    if (!fuzzy) {
      continue;
    }

    const parsed = parseToken(token);
    if (parsed) {
      candidates.push({
        form: parsed.inner,
        value,
        caseInsensitive: true,
        wordBoundary: true,
      });
    }
  }

  return candidates.sort((left, right) => {
    if (right.form.length !== left.form.length) {
      return right.form.length - left.form.length;
    }
    return right.form.localeCompare(left.form);
  });
}

/**
 * Restore original values from a sanitizer vault into LLM output.
 * Replacement is single-pass: restored values are never re-scanned for tokens.
 * Exact mode replaces vault keys as-is. Fuzzy mode also accepts case variants
 * and bracket-stripped tokens on word boundaries.
 */
export function rehydrateText(
  llmOutput: string,
  vault: Record<string, string>,
  options?: RehydrateOptions,
): string {
  const candidates = buildCandidates(vault, options?.fuzzyMatch === true);
  if (candidates.length === 0) {
    return llmOutput;
  }

  let cursor = 0;
  let output = "";

  while (cursor < llmOutput.length) {
    const matched = candidates.find((candidate) => matchesAt(llmOutput, cursor, candidate));
    if (matched) {
      output += matched.value;
      cursor += matched.form.length;
      continue;
    }

    output += llmOutput[cursor];
    cursor += 1;
  }

  return output;
}
