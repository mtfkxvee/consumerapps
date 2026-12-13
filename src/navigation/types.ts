import type { NavigatorScreenParams } from "@react-navigation/native";

export type HomeStackParamList = {
  Home: undefined;
  ProductDetail: { id: string };
  PromoDetail: undefined;
};

export type CatalogStackParamList = {
  Catalog: { q?: string } | undefined;
  ProductDetail: { id: string };
};

export type SearchStackParamList = {
  Search: { q?: string } | undefined;
  ProductDetail: { id: string };
};

export type PromoStackParamList = {
  Promo: { ruleId?: string; title?: string } | undefined;
  ProductDetail: { id: string };
};

export type AccountStackParamList = {
  Account: undefined;
  Login: undefined;
  Profile: undefined;
  Orders: undefined;
};

export type RootTabParamList = {
  HomeTab: NavigatorScreenParams<HomeStackParamList>;
  CatalogTab: NavigatorScreenParams<CatalogStackParamList>;
  SearchTab: NavigatorScreenParams<SearchStackParamList>;
  PromoTab: NavigatorScreenParams<PromoStackParamList>;
  AccountTab: NavigatorScreenParams<AccountStackParamList>;
};

// The tabs live inside this root stack so the cart can be pushed as a full
// screen that covers the floating tab bar too, reached from a cart icon in
// each tab's header rather than being a tab itself.
// A point chosen on MapPicker, handed back to the screen that opened it.
export type PickedLocation = { lat: number; lng: number };

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<RootTabParamList>;
  Cart: undefined;
  Checkout: { pickedLocation?: PickedLocation } | undefined;
  MapPicker: {
    initialLat?: number | null;
    initialLng?: number | null;
    // The screen to return to with the chosen point as `pickedLocation`.
    returnTo: "Checkout" | "EditProfile";
  };
  MemberBarcode: undefined;
  // Full-screen search over everything (tab bar included), opened from
  // Beranda's search bar and the tab bar's Cari button.
  SearchOverlay: { q?: string } | undefined;
  // Product detail opened from SearchOverlay (the tabs each have their own).
  ProductDetail: { id: string };
  EditProfile: { pickedLocation?: PickedLocation } | undefined;
  Settings: undefined;
  Orders: undefined;
  OrderDetail: { id: string; source?: "pesanan" | "invoice"; label?: string };
  Notifications: undefined;
  PaymentResult: { orderId: string };
  PaymentWebView: { orderId: string; paymentUrl: string };
};
