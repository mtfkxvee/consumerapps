// Every product/promo request must ask the server for FMCG items only.
import {
  getFmcgProducts,
  getPromoBanners,
  getPromoProducts,
  getPromoRuleProducts,
} from "../src/lib/api/products";

// jest.mock is hoisted above the imports; the factory only touches
// mockApiRequest lazily, which is why the name needs the mock prefix.
const mockApiRequest = jest.fn();

jest.mock("../src/lib/api/client", () => ({
  apiRequest: (...args: unknown[]) => mockApiRequest(...args),
  isApiConfigured: () => true,
  isNetworkError: () => false,
  resolveImageUrl: (url: string) => url,
}));

const SCOPE = "FOOD,NONFOOD,FRESH";

function paramsOf(call: number) {
  return mockApiRequest.mock.calls[call][1].params;
}

beforeEach(() => mockApiRequest.mockReset());

describe("FMCG scope param", () => {
  it("is sent with the product list", async () => {
    mockApiRequest.mockResolvedValue({ products: [], total: 0 });
    await getFmcgProducts({ warehouse: "WH-XSM" });
    expect(paramsOf(0)).toMatchObject({ warehouse: "WH-XSM", scope: SCOPE });
  });

  it("is sent with promo products and banners", async () => {
    mockApiRequest.mockResolvedValue([]);
    await getPromoProducts("WH-XSM");
    await getPromoBanners();
    expect(paramsOf(0)).toMatchObject({ warehouse: "WH-XSM", scope: SCOPE });
    expect(paramsOf(1)).toMatchObject({ scope: SCOPE });
  });

  it("is sent with a promo rule's products", async () => {
    mockApiRequest.mockResolvedValue({ products: [] });
    await getPromoRuleProducts("RULE-1", "WH-XSM");
    expect(paramsOf(0)).toMatchObject({ ruleId: "RULE-1", scope: SCOPE });
  });

  it("skips the request entirely without a warehouse", async () => {
    expect(await getFmcgProducts({})).toEqual({ products: [], total: 0 });
    expect(await getPromoProducts(undefined)).toEqual([]);
    expect(mockApiRequest).not.toHaveBeenCalled();
  });
});
