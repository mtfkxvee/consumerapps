// Fallback data used only when EXPO_PUBLIC_API_URL is not configured (local
// dev / preview before the backend is wired up), mirroring xsha-app's own
// mock-data.ts so both apps look consistent out of the box.
import type {
  ItemGroup,
  LoyaltyStatus,
  Order,
  Outlet,
  Product,
  PromoBanner,
  PromoProduct,
} from "./types";

const PLACEHOLDER = (seed: string, w = 600, h = 600) =>
  `https://picsum.photos/seed/${encodeURIComponent(seed)}/${w}/${h}`;

export const mockProducts: Product[] = [
  {
    id: "beras-premium-5kg",
    name: "Beras Premium 5 kg",
    category: "LOCAL BASIC",
    price: 78500,
    image: PLACEHOLDER("beras-premium"),
    alt: "Karung beras premium 5 kilogram",
  },
  {
    id: "minyak-goreng-2l",
    name: "Minyak Goreng 2 L",
    category: "COOKING OIL",
    price: 36900,
    image: PLACEHOLDER("minyak-goreng"),
    alt: "Minyak goreng kemasan pouch 2 liter",
  },
  {
    id: "susu-uht-1l",
    name: "Susu UHT Full Cream 1 L",
    category: "LIQUID MILK",
    price: 19800,
    image: PLACEHOLDER("susu-uht"),
    alt: "Kotak susu UHT full cream 1 liter",
  },
  {
    id: "deterjen-bubuk-800g",
    name: "Deterjen Bubuk 800 g",
    category: "DETERGENT",
    price: 24500,
    image: PLACEHOLDER("deterjen-bubuk"),
    alt: "Kemasan deterjen bubuk 800 gram",
  },
  {
    id: "sabun-mandi-cair-450ml",
    name: "Sabun Mandi Cair 450 ml",
    category: "BODY CLEANSING",
    price: 22900,
    image: PLACEHOLDER("sabun-cair"),
    alt: "Botol sabun mandi cair 450 mililiter",
  },
  {
    id: "telur-ayam-1kg",
    name: "Telur Ayam Negeri 1 kg",
    category: "EGGS",
    price: 29500,
    image: PLACEHOLDER("telur-ayam"),
    alt: "Telur ayam negeri dalam wadah",
  },
];

// The FMCG departments (see ../fmcg), as the server names them.
export const mockItemGroups: ItemGroup[] = [
  { name: "FOOD", label: "FOOD", parent: null, isGroup: true },
  { name: "NONFOOD", label: "NONFOOD", parent: null, isGroup: true },
  { name: "FRESH", label: "FRESH", parent: null, isGroup: true },
];

export const mockPromoProducts: PromoProduct[] = mockProducts.slice(0, 4).map((p, i) => {
  const discountPercent = [25, 20, 15, 30][i];
  return {
    ...p,
    discountPercent,
    oldPrice: p.price,
    price: Math.round((p.price * (100 - discountPercent)) / 100),
  };
});

export const mockPromoBanners: PromoBanner[] = [
  { id: "promo-1", title: "Hemat Belanja Bulanan", image: PLACEHOLDER("banner-1", 800, 400) },
  { id: "promo-2", title: "Promo Produk Segar", image: PLACEHOLDER("banner-2", 800, 400) },
];

export const mockOutlets: Outlet[] = [
  {
    code: "XSM",
    name: "X-SHA Supermart",
    city: "Singaparna, Tasikmalaya",
    territory: null,
    whatsapp: "6288299633581",
    latitude: -7.3509,
    longitude: 108.1105,
    warehouse: "SELLING AREA XSM - X",
    image: PLACEHOLDER("outlet-xsm", 800, 500),
    description: "Supermarket X-SHA dengan beragam kebutuhan sehari-hari dan kebutuhan rumah tangga.",
  },
  {
    code: "XMJ",
    name: "X-SHAMART Mangunreja",
    city: "Mangunreja, Tasikmalaya",
    territory: null,
    whatsapp: "6288299633581",
    latitude: -7.3786,
    longitude: 108.1036,
    warehouse: "SELLING AREA XMJ - X",
    image: null,
    description: null,
  },
];

export const mockOrders: Order[] = [
  { id: "DEMO-0001", date: "2026-08-14", status: "Selesai", total: 1250000 },
  { id: "DEMO-0002", date: "2026-08-08", status: "Selesai", total: 545000 },
];

export const mockLoyalty: LoyaltyStatus = {
  points: 750,
  level: "Gold Member",
  loyaltyProgram: "MEMBER",
};

export const WHATSAPP_NUMBER = "6288299633581";
