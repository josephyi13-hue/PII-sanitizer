import { describe, expect, it } from "vitest";
import { sanitizeText } from "../src/sanitizer/index.js";

const CANARY = {
  email: "jane.canary@example.com",
  ssn: "999-00-1111",
  phone: "415-555-0199",
  ip: "203.0.113.10",
  card: "4111111111111111",
  invalidCard: "4111111111111112",
};

describe("sanitizeText", () => {
  it("detects core entities and ignores 16-digit numbers that fail Luhn", () => {
    const input = [
      `Email ${CANARY.email}`,
      `SSN ${CANARY.ssn}`,
      `Phone ${CANARY.phone}`,
      `IP ${CANARY.ip}`,
      `Card ${CANARY.card}`,
      `Invalid ${CANARY.invalidCard}`,
    ].join(" | ");

    const result = sanitizeText(input);

    expect(result.sanitized).toContain("[EMAIL_1]");
    expect(result.sanitized).toContain("[SSN_1]");
    expect(result.sanitized).toContain("[PHONE_1]");
    expect(result.sanitized).toContain("[IP_ADDRESS_1]");
    expect(result.sanitized).toContain("[CREDIT_CARD_1]");
    expect(result.vault["[EMAIL_1]"]).toBe(CANARY.email);
    expect(result.vault["[SSN_1]"]).toBe(CANARY.ssn);
    expect(result.vault["[PHONE_1]"]).toBe(CANARY.phone);
    expect(result.vault["[IP_ADDRESS_1]"]).toBe(CANARY.ip);
    expect(result.vault["[CREDIT_CARD_1]"]).toBe(CANARY.card);
    expect(result.sanitized).toContain(CANARY.invalidCard);
    expect(result.sanitized).not.toContain(CANARY.card);
    expect(Object.values(result.vault)).not.toContain(CANARY.invalidCard);
  });

  it("reuses consistent indices when the same emails repeat", () => {
    const input =
      "jane@acme.com wrote to bob@acme.com; jane@acme.com followed up; bob@acme.com replied; jane@acme.com closed the thread.";
    const result = sanitizeText(input);

    expect(result.sanitized).toBe(
      "[EMAIL_1] wrote to [EMAIL_2]; [EMAIL_1] followed up; [EMAIL_2] replied; [EMAIL_1] closed the thread.",
    );
    expect(result.vault).toEqual({
      "[EMAIL_1]": "jane@acme.com",
      "[EMAIL_2]": "bob@acme.com",
    });
    expect(result.sanitized.match(/\[EMAIL_1\]/g)).toHaveLength(3);
    expect(result.sanitized.match(/\[EMAIL_2\]/g)).toHaveLength(2);
  });

  it("resolves substring collisions longest-match-first and assigns tokens in appearance order", () => {
    const result = sanitizeText("John Smith met John.", {
      customDenyList: ["John", "John Smith"],
    });

    expect(result.sanitized).toBe("[CUSTOM_1] met [CUSTOM_2].");
    expect(result.sanitized).not.toBe("[CUSTOM_2] Smith met [CUSTOM_2].");
    expect(result.vault["[CUSTOM_1]"]).toBe("John Smith");
    expect(result.vault["[CUSTOM_2]"]).toBe("John");
  });

  it("leaves DATE values untouched when DATE is disabled while still scrubbing SSN and EMAIL", () => {
    const input = "Email jane.canary@example.com on 2024-03-15 with SSN 999-00-1111.";
    const result = sanitizeText(input, { disabledCategories: ["DATE"] });

    expect(result.sanitized).toContain("2024-03-15");
    expect(result.sanitized).toContain("[EMAIL_1]");
    expect(result.sanitized).toContain("[SSN_1]");
    expect(result.sanitized).not.toContain(CANARY.email);
    expect(result.sanitized).not.toContain(CANARY.ssn);
    expect(result.counts.DATE).toBe(0);
  });

  it("does not leak any original canary values into sanitized output", () => {
    const input = [
      CANARY.email,
      CANARY.ssn,
      CANARY.phone,
      CANARY.ip,
      CANARY.card,
      "Project Nightingale",
    ].join(" / ");

    const result = sanitizeText(input, { customDenyList: ["Project Nightingale"] });

    for (const value of [
      CANARY.email,
      CANARY.ssn,
      CANARY.phone,
      CANARY.ip,
      CANARY.card,
      "Project Nightingale",
    ]) {
      expect(result.sanitized).not.toContain(value);
    }
  });
});
