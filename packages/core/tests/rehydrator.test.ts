import { describe, expect, it } from "vitest";
import { rehydrateText } from "../src/rehydrator/index.js";
import { sanitizeText } from "../src/sanitizer/index.js";

const CANARY_FIXTURES = [
  "Contact jane.canary@example.com about SSN 999-00-1111.",
  "Call 415-555-0199 from 203.0.113.10.",
  "Charge 4111111111111111 on 2024-03-15.",
  "John Smith met John.",
];

describe("rehydrateText", () => {
  it("round-trips every canary fixture byte-for-byte in exact mode", () => {
    for (const input of CANARY_FIXTURES) {
      const options =
        input === "John Smith met John."
          ? { customDenyList: ["John", "John Smith"] }
          : undefined;
      const sanitized = sanitizeText(input, options);
      const restored = rehydrateText(sanitized.sanitized, sanitized.vault);
      expect(restored).toBe(input);
    }
  });

  it("recovers fuzzy LLM-mangled tokens", () => {
    const vault = {
      "[EMAIL_1]": "jane@acme.com",
      "[SSN_1]": "999-00-1111",
    };

    const restored = rehydrateText(
      "Contact [email_1] or EMAIL_1 regarding SSN_1",
      vault,
      { fuzzyMatch: true },
    );

    expect(restored).toBe(
      "Contact jane@acme.com or jane@acme.com regarding 999-00-1111",
    );
  });

  it("leaves unmapped bracketed text untouched", () => {
    const vault = {
      "[EMAIL_1]": "jane@acme.com",
    };

    const restored = rehydrateText(
      "See [NOTE] and [CITATION_1] plus [EMAIL_1].",
      vault,
    );

    expect(restored).toBe("See [NOTE] and [CITATION_1] plus jane@acme.com.");
  });

  it("performs single-pass replacement and does not re-scan restored values", () => {
    const vault = {
      "[EMAIL_1]": "alias [SSN_1] holder",
      "[SSN_1]": "999-00-1111",
    };

    const restored = rehydrateText("Lookup [EMAIL_1] now.", vault);

    expect(restored).toBe("Lookup alias [SSN_1] holder now.");
    expect(restored).not.toContain("999-00-1111");
  });
});
