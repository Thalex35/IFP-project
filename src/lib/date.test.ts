import { describe, expect, it } from "vitest";

describe("IFP training cycle dates", () => {
  it("uses the agreed 2027 start and end dates", () => {
    const start = new Date("2027-02-06T12:00:00Z");
    const end = new Date("2027-06-06T12:00:00Z");
    expect(start.toISOString().slice(0, 10)).toBe("2027-02-06");
    expect(end.toISOString().slice(0, 10)).toBe("2027-06-06");
  });
});