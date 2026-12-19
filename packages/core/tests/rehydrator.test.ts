import { describe, expect, it } from "vitest";
import { rehydrateText } from "../src/rehydrator/index.js";
import { sanitizeText } from "../src/sanitizer/index.js";

describe("rehydrateText", () => {
  const vault = {
    "[EMAIL_1]": "ada@example.com",
    "[SSN_1]": "123-45-6789",
    "[EMAIL_10]": "tenth@example.com",
  };

  it("replaces exact vault tokens with original values", () => {
    const output = rehydrateText(
      "Contact [EMAIL_1] regarding [SSN_1] and [EMAIL_10].",
      vault,
    );
    expect(output).toBe(
      "Contact ada@example.com regarding 123-45-6789 and tenth@example.com.",
    );
  });

  it("does not let a shorter token corrupt a longer indexed token", () => {
    const output = rehydrateText("IDs [EMAIL_10] then [EMAIL_1].", vault);
    expect(output).toBe("IDs tenth@example.com then ada@example.com.");
  });

  it("round-trips sanitizer output in exact mode", () => {
    const sanitized = sanitizeText("Mail ada@example.com about 123-45-6789.");
    const restored = rehydrateText(sanitized.sanitized, sanitized.vault);
    expect(restored).toBe("Mail ada@example.com about 123-45-6789.");
  });

  it("fuzzy-matches case-insensitive bracketed tokens", () => {
    const output = rehydrateText(
      "Contact [email_1] regarding [Ssn_1].",
      vault,
      { fuzzyMatch: true },
    );
    expect(output).toBe("Contact ada@example.com regarding 123-45-6789.");
  });

  it("fuzzy-matches bracket-stripped tokens on word boundaries", () => {
    const output = rehydrateText(
      "Contact EMAIL_1 regarding ssn_1 today.",
      vault,
      { fuzzyMatch: true },
    );
    expect(output).toBe("Contact ada@example.com regarding 123-45-6789 today.");
  });

  it("does not fuzzy-replace bracket-stripped tokens inside other words", () => {
    const output = rehydrateText("Keep XEMAIL_1Y and EMAIL_1 intact-check.", vault, {
      fuzzyMatch: true,
    });
    expect(output).toContain("XEMAIL_1Y");
    expect(output).toContain("ada@example.com");
  });

  it("leaves unknown tokens unchanged", () => {
    const output = rehydrateText("See [EMAIL_99] later.", vault, { fuzzyMatch: true });
    expect(output).toBe("See [EMAIL_99] later.");
  });
});
