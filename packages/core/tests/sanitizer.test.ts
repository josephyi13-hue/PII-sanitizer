import { describe, expect, it } from "vitest";
import { luhnCheck, sanitizeText } from "../src/sanitizer/index.js";

describe("sanitizeText", () => {
  it("detects EMAIL entities", () => {
    const result = sanitizeText("Reach me at Jane.Doe@Example.com please.");
    expect(result.sanitized).toBe("Reach me at [EMAIL_1] please.");
    expect(result.vault["[EMAIL_1]"]).toBe("Jane.Doe@Example.com");
    expect(result.counts.EMAIL).toBe(1);
  });

  it("detects SSN entities", () => {
    const result = sanitizeText("SSN 123-45-6789 is on file.");
    expect(result.sanitized).toBe("SSN [SSN_1] is on file.");
    expect(result.vault["[SSN_1]"]).toBe("123-45-6789");
    expect(result.counts.SSN).toBe(1);
  });

  it("detects PHONE entities", () => {
    const result = sanitizeText("Call (415) 555-2671 or 212-555-0199.");
    expect(result.sanitized).toContain("[PHONE_1]");
    expect(result.sanitized).toContain("[PHONE_2]");
    expect(result.vault["[PHONE_1]"]).toBe("(415) 555-2671");
    expect(result.vault["[PHONE_2]"]).toBe("212-555-0199");
    expect(result.counts.PHONE).toBe(2);
  });

  it("accepts Luhn-valid credit cards and rejects invalid numbers", () => {
    expect(luhnCheck("4111111111111111")).toBe(true);
    expect(luhnCheck("4111 1111 1111 1111")).toBe(true);
    expect(luhnCheck("4111111111111112")).toBe(false);

    const valid = sanitizeText("Card 4111 1111 1111 1111 charged.");
    expect(valid.sanitized).toBe("Card [CREDIT_CARD_1] charged.");
    expect(valid.vault["[CREDIT_CARD_1]"]).toBe("4111 1111 1111 1111");
    expect(valid.counts.CREDIT_CARD).toBe(1);

    const invalid = sanitizeText("Card 4111 1111 1111 1112 charged.");
    expect(invalid.sanitized).toBe("Card 4111 1111 1111 1112 charged.");
    expect(invalid.counts.CREDIT_CARD).toBe(0);
    expect(invalid.vault).toEqual({});
  });

  it("detects IP_ADDRESS entities", () => {
    const result = sanitizeText("Hosts 192.168.1.10 and 8.8.8.8 responded.");
    expect(result.sanitized).toBe("Hosts [IP_ADDRESS_1] and [IP_ADDRESS_2] responded.");
    expect(result.vault["[IP_ADDRESS_1]"]).toBe("192.168.1.10");
    expect(result.vault["[IP_ADDRESS_2]"]).toBe("8.8.8.8");
    expect(result.counts.IP_ADDRESS).toBe(2);
  });

  it("detects DATE entities", () => {
    const result = sanitizeText("Meet on 2024-03-15 or March 16, 2024.");
    expect(result.sanitized).toContain("[DATE_1]");
    expect(result.sanitized).toContain("[DATE_2]");
    expect(result.vault["[DATE_1]"]).toBe("2024-03-15");
    expect(result.vault["[DATE_2]"]).toBe("March 16, 2024");
    expect(result.counts.DATE).toBe(2);
  });

  it("detects CUSTOM deny-list values", () => {
    const result = sanitizeText("Project Nightingale is confidential.", {
      customDenyList: ["Project Nightingale"],
    });
    expect(result.sanitized).toBe("[CUSTOM_1] is confidential.");
    expect(result.vault["[CUSTOM_1]"]).toBe("Project Nightingale");
    expect(result.counts.CUSTOM).toBe(1);
  });

  it("reuses the exact same token for repeated identical values", () => {
    const result = sanitizeText(
      "Email ada@example.com then again ada@example.com and also alan@example.com.",
    );
    expect(result.sanitized).toBe(
      "Email [EMAIL_1] then again [EMAIL_1] and also [EMAIL_2].",
    );
    expect(result.vault).toEqual({
      "[EMAIL_1]": "ada@example.com",
      "[EMAIL_2]": "alan@example.com",
    });
    expect(result.counts.EMAIL).toBe(3);
  });

  it("resolves overlapping matches longest-first so partial substrings cannot corrupt longer entities", () => {
    const result = sanitizeText("Hello John Smith, welcome.", {
      customDenyList: ["John", "John Smith"],
    });
    expect(result.sanitized).toBe("Hello [CUSTOM_1], welcome.");
    expect(result.vault["[CUSTOM_1]"]).toBe("John Smith");
    expect(result.vault["[CUSTOM_2]"]).toBeUndefined();
  });

  it("prefers a longer custom span over a shorter overlapping email", () => {
    const result = sanitizeText("Write to lead alice@example.com today.", {
      customDenyList: ["lead alice@example.com"],
    });
    expect(result.sanitized).toBe("Write to [CUSTOM_1] today.");
    expect(result.vault["[CUSTOM_1]"]).toBe("lead alice@example.com");
    expect(result.counts.EMAIL).toBe(0);
    expect(result.counts.CUSTOM).toBe(1);
  });

  it("honors customDenyList together with built-in categories", () => {
    const result = sanitizeText("Agent Bluebird emailed bluebird@example.com.", {
      customDenyList: ["Agent Bluebird"],
    });
    expect(result.sanitized).toBe("[CUSTOM_1] emailed [EMAIL_1].");
    expect(result.counts.CUSTOM).toBe(1);
    expect(result.counts.EMAIL).toBe(1);
  });

  it("skips disabledCategories", () => {
    const result = sanitizeText(
      "Email ada@example.com from 10.0.0.1 on 2024-01-02.",
      { disabledCategories: ["EMAIL", "DATE"] },
    );
    expect(result.sanitized).toBe("Email ada@example.com from [IP_ADDRESS_1] on 2024-01-02.");
    expect(result.counts.EMAIL).toBe(0);
    expect(result.counts.DATE).toBe(0);
    expect(result.counts.IP_ADDRESS).toBe(1);
    expect(result.vault["[EMAIL_1]"]).toBeUndefined();
  });

  it("does not apply customDenyList when CUSTOM is disabled", () => {
    const result = sanitizeText("Project Nightingale launched.", {
      customDenyList: ["Project Nightingale"],
      disabledCategories: ["CUSTOM"],
    });
    expect(result.sanitized).toBe("Project Nightingale launched.");
    expect(result.counts.CUSTOM).toBe(0);
  });
});
