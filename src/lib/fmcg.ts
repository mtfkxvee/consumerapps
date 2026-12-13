// The app shows FMCG only: everyday groceries, personal & household
// consumables and fresh food, sold at X-SHA's supermarket/minimarket
// outlets. Fashion, furniture, bed & rugs, GMS and the F&B outlets stay on
// the website. Both lists are ERPNext names, so they need updating here
// when a category or FMCG outlet is added in ERPNext.

// Top-level Item Groups that count as FMCG. Everything under them
// (BEVERAGE, SNACK, DETERGENT, FROZEN FOOD, …) is included.
export const FMCG_ITEM_GROUPS: readonly string[] = ["FOOD", "NONFOOD", "FRESH"];

// Outlet codes of the supermarket/minimarket outlets.
export const FMCG_OUTLET_CODES: readonly string[] = [
  "XSM", // X-SHA Supermart
  "XWP", // X-SHA Warung Peuteuy
  "XCR", // X-SHAMART Cisaruni
  "XMJ", // X-SHAMART Mangunreja
  "MNR", // X-SHAMART Menara
  "XPH", // X-SHAMART Puspahiang
  "XTJ", // X-SHAMART Tanjung Jaya
  "TASMU", // TASMU Mart
];

export function isFmcgItemGroup(name: string): boolean {
  return FMCG_ITEM_GROUPS.includes(name);
}

export function isFmcgOutlet(code: string): boolean {
  return FMCG_OUTLET_CODES.includes(code);
}
