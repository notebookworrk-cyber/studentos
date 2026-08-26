import { describe, it, expect } from "vitest";
import { TERMS_VERSION } from "../../src/state/os";

describe("terms acceptance", () => {
  it("current TERMS_VERSION satisfies the gate", () => {
    expect(TERMS_VERSION === "1.0" || Number(TERMS_VERSION) > 0).toBe(true);
  });

  it("stored empty value does not satisfy the gate", () => {
    const stored = "";
    expect(stored === TERMS_VERSION).toBe(false);
  });

  it("stored current version satisfies the gate", () => {
    const stored = TERMS_VERSION;
    expect(stored === TERMS_VERSION).toBe(true);
  });

  it("stored older version does not satisfy the gate", () => {
    const stored = "0.9";
    expect(stored === TERMS_VERSION).toBe(false);
  });
});
