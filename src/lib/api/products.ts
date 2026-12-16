import { apiRequest, isApiConfigured, isNetworkError, resolveImageUrl } from "./client";
import { mockItemGroups, mockPromoBanners, mockPromoProducts, mockProducts } from "../mock-data";
import { FMCG_ITEM_GROUPS, isFmcgItemGroup } from "../fmcg";
import type {
  ItemGroup,
  Product,
  ProductPage,
  ProductQuery,
  PromoBanner,
  PromoProduct,
  PromoRuleProducts,
} from "../types";

function withResolvedImage<T extends { image: string }>(item: T): T {
  return { ...item, image: resolveImageUrl(item.image) };
}

// Product lists are always scoped to an FMCG outlet's stock: without a
// warehouse the server would return every store's items, fashion included.
// Lists stay disabled until an outlet is known; this also covers a manual
// refetch (pull-to-refresh) that runs regardless of `enabled`.
export const EMPTY_PAGE: ProductPage = { products: [], total: 0 };

// Asks the server to keep only items under the FMCG Item Group roots.
// Servers without scope support ignore the param, so the warehouse gate
// above stays the fallback.
const FMCG_SCOPE = FMCG_ITEM_GROUPS.join(",");

export async function getFmcgProducts(query: ProductQuery): Promise<ProductPage> {
  if (isApiConfigured() && !query.warehouse) return EMPTY_PAGE;
  return getProducts(query);
}

export async function getProducts(query: ProductQuery): Promise<ProductPage> {
  if (!isApiConfigured()) {
    const search = query.search?.toLowerCase();
    let items = mockProducts.filter(
      (p) =>
        !search ||
        p.name.toLowerCase().includes(search) ||
        p.category.toLowerCase().includes(search),
    );
    if (query.sort === "price_asc") items = [...items].sort((a, b) => a.price - b.price);
    if (query.sort === "price_desc") items = [...items].sort((a, b) => b.price - a.price);
    const pageSize = query.pageSize ?? 12;
    const page = query.page ?? 1;
    const start = (page - 1) * pageSize;
    return { products: items.slice(start, start + pageSize), total: items.length };
  }

  const result = await apiRequest<ProductPage>("/api/mobile/products", {
    params: {
      search: query.search,
      itemGroup: query.itemGroup,
      itemGroupIsGroup: query.itemGroupIsGroup ? "1" : undefined,
      warehouse: query.warehouse,
      scope: FMCG_SCOPE,
      sort: query.sort,
      page: String(query.page ?? 1),
      pageSize: String(query.pageSize ?? 12),
    },
  });
  return { ...result, products: result.products.map(withResolvedImage) };
}

export async function getProductById(id: string, warehouse?: string): Promise<Product | null> {
  if (!isApiConfigured()) {
    return mockProducts.find((p) => p.id === id) ?? null;
  }
  const product = await apiRequest<Product | null>(`/api/mobile/products/${encodeURIComponent(id)}`, {
    params: { warehouse },
  });
  return product ? withResolvedImage(product) : null;
}

// At the top level only the FMCG departments are offered (see ../fmcg);
// their own sub-categories are all FMCG, so deeper levels pass through.
export async function getItemGroupChildren(parent?: string): Promise<ItemGroup[]> {
  const groups = !isApiConfigured()
    ? parent
      ? []
      : mockItemGroups
    : await apiRequest<ItemGroup[]>("/api/mobile/item-groups", { params: { parent } });
  return parent ? groups : groups.filter((g) => isFmcgItemGroup(g.name));
}

export async function getPromoProducts(warehouse?: string): Promise<PromoProduct[]> {
  if (!isApiConfigured()) return mockPromoProducts;
  // Same rule as getFmcgProducts: never the all-stores promo list.
  if (!warehouse) return [];
  const products = await apiRequest<PromoProduct[]>("/api/mobile/promo-products", {
    params: { warehouse, scope: FMCG_SCOPE },
  });
  return products.map(withResolvedImage);
}

// Checked right before Cart hands off to Checkout, against whichever
// outlet is currently selected — one call for the whole cart instead of
// one per item, so a since-sold-out item at that specific outlet gets
// caught before checkout instead of only surfacing there.
export async function checkStock(itemCodes: string[], warehouse: string): Promise<string[]> {
  if (!isApiConfigured() || itemCodes.length === 0) return [];
  try {
    const res = await apiRequest<{ outOfStock: string[] }>("/api/mobile/products/check-stock", {
      method: "POST",
      body: { itemCodes, warehouse },
    });
    return res.outOfStock;
  } catch (error) {
    // No connection is the one failure worth stopping on: checkout needs
    // the network anyway, so let the caller tell the customer now rather
    // than send them to a form that cannot be submitted.
    if (isNetworkError(error)) throw error;
    // Anything else is best-effort: don't block checkout over the check.
    return [];
  }
}

export async function getPromoBanners(): Promise<PromoBanner[]> {
  if (!isApiConfigured()) return mockPromoBanners;
  const banners = await apiRequest<PromoBanner[]>("/api/mobile/promo-banners", {
    params: { scope: FMCG_SCOPE },
  });
  return banners.map(withResolvedImage);
}

// The items covered by one specific promo banner/Pricing Rule — backs
// tapping a banner to jump straight to its filtered product list.
export async function getPromoRuleProducts(
  ruleId: string,
  warehouse?: string,
): Promise<PromoRuleProducts | null> {
  if (!isApiConfigured()) return null;
  try {
    const result = await apiRequest<PromoRuleProducts>("/api/mobile/promo-rule-products", {
      params: { ruleId, warehouse, scope: FMCG_SCOPE },
    });
    return { ...result, products: result.products.map(withResolvedImage) };
  } catch {
    return null;
  }
}
