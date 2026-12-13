import { isFmcgItemGroup, isFmcgOutlet } from "../src/lib/fmcg";

describe("FMCG scope", () => {
  it("accepts only the FMCG departments", () => {
    for (const g of ["FOOD", "NONFOOD", "FRESH"]) expect(isFmcgItemGroup(g)).toBe(true);
    for (const g of ["FASHION", "BNR", "GMS", "HOME SUPPLIES", "FAST FOOD"]) expect(isFmcgItemGroup(g)).toBe(false);
  });

  it("accepts only supermarket/minimarket outlets", () => {
    for (const c of ["XSM", "XWP", "XCR", "XMJ", "MNR", "XPH", "XTJ", "TASMU"]) expect(isFmcgOutlet(c)).toBe(true);
    for (const c of ["XSC", "XCW", "XSP", "XPY", "PSR", "HCW", "XJB", "XSL", "UIN", "XSMGROW"]) {
      expect(isFmcgOutlet(c)).toBe(false);
    }
  });
});
