import type { RehydrateOptions } from "../types.js";

export type { RehydrateOptions };

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseToken(token: string): { inner: string } | undefined {
  const match = /^\[([A-Za-z]+_\d+)\]$/.exec(token);
  if (!match || match[1] === undefined) {
    return undefined;
  }
  return { inner: match[1] };
}

function replaceAllExact(haystack: string, needle: string, replacement: string): string {
  if (needle.length === 0) {
    return haystack;
  }
  return haystack.split(needle).join(replacement);
}

/**
 * Restore original values from a sanitizer vault into LLM output.
 * Exact mode replaces vault keys as-is. Fuzzy mode also accepts case variants
 * and bracket-stripped tokens on word boundaries.
 */
export function rehydrateText(
  llmOutput: string,
  vault: Record<string, string>,
  options?: RehydrateOptions,
): string {
  const entries = Object.entries(vault).sort((left, right) => {
    if (right[0].length !== left[0].length) {
      return right[0].length - left[0].length;
    }
    return right[0].localeCompare(left[0]);
  });

  let output = llmOutput;
  const fuzzy = options?.fuzzyMatch === true;

  for (const [token, original] of entries) {
    if (!fuzzy) {
      output = replaceAllExact(output, token, original);
      continue;
    }

    const parsed = parseToken(token);
    const bracketPattern = new RegExp(escapeRegExp(token), "gi");
    output = output.replace(bracketPattern, original);

    if (parsed) {
      const barePattern = new RegExp(`\\b${escapeRegExp(parsed.inner)}\\b`, "gi");
      output = output.replace(barePattern, original);
    } else {
      output = replaceAllExact(output, token, original);
    }
  }

  return output;
}
