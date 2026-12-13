import { isVersionBelow } from "../src/lib/api/appConfig";

describe("isVersionBelow", () => {
  it("compares numerically per segment, not as text", () => {
    expect(isVersionBelow("1.9.0", "1.10.0")).toBe(true);
    expect(isVersionBelow("1.10.0", "1.9.0")).toBe(false);
  });

  it("treats equal versions as not below", () => {
    expect(isVersionBelow("1.0.0", "1.0.0")).toBe(false);
  });

  it("counts missing segments as 0", () => {
    expect(isVersionBelow("1.0", "1.0.0")).toBe(false);
    expect(isVersionBelow("1", "1.0.1")).toBe(true);
  });

  it("never locks anyone out at the 0.0.0 default", () => {
    expect(isVersionBelow("0.0.1", "0.0.0")).toBe(false);
    expect(isVersionBelow("1.0.0", "0.0.0")).toBe(false);
  });

  it("treats non-numeric segments as 0", () => {
    expect(isVersionBelow("1.x.0", "1.0.0")).toBe(false);
  });
});
