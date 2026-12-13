import { useEffect, useState } from "react";
import { Linking, Platform } from "react-native";
import { useQuery } from "@tanstack/react-query";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { NavigationContainer, useNavigation } from "@react-navigation/native";
import { createMaterialTopTabNavigator } from "@react-navigation/material-top-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { HomeScreen } from "../screens/HomeScreen";
import { OnboardingScreen } from "../screens/OnboardingScreen";
import { CatalogScreen } from "../screens/CatalogScreen";
import { SearchScreen } from "../screens/SearchScreen";
import { SearchOverlayScreen } from "../screens/SearchOverlayScreen";
import { BlurTargetView } from "expo-blur";
import { appBlurTarget } from "../lib/blurTarget";
import { PromoScreen } from "../screens/PromoScreen";
import { ProductDetailScreen } from "../screens/ProductDetailScreen";
import { CartScreen } from "../screens/CartScreen";
import { CheckoutScreen } from "../screens/CheckoutScreen";
import { MapPickerScreen } from "../screens/MapPickerScreen";
import { AccountScreen } from "../screens/AccountScreen";
import { CompleteProfileScreen } from "../screens/CompleteProfileScreen";
import { MemberBarcodeScreen } from "../screens/MemberBarcodeScreen";
import { EditProfileScreen } from "../screens/EditProfileScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { OrdersScreen } from "../screens/OrdersScreen";
import { OrderDetailScreen } from "../screens/OrderDetailScreen";
import { NotificationsScreen } from "../screens/NotificationsScreen";
import { PaymentResultScreen } from "../screens/PaymentResultScreen";
import { PaymentWebViewScreen } from "../screens/PaymentWebViewScreen";
import { FloatingTabBar } from "./FloatingTabBar";
import { Screen } from "../components/Screen";
import { ErrorState } from "../components/ErrorState";
import { getMinimumVersion, isVersionBelow } from "../lib/api/appConfig";
import { WHATSAPP_NUMBER } from "../lib/mock-data";
import { useAuth } from "../state/AuthContext";
import type {
  RootTabParamList,
  RootStackParamList,
  HomeStackParamList,
  CatalogStackParamList,
  SearchStackParamList,
  PromoStackParamList,
} from "./types";

const RootStack = createNativeStackNavigator<RootStackParamList>();
const Tab = createMaterialTopTabNavigator<RootTabParamList>();
const HomeStack = createNativeStackNavigator<HomeStackParamList>();
const CatalogStack = createNativeStackNavigator<CatalogStackParamList>();
const SearchStack = createNativeStackNavigator<SearchStackParamList>();
const PromoStack = createNativeStackNavigator<PromoStackParamList>();

// Opens the order a push notification is about when the customer taps it —
// both while the app is running and when the tap is what launched it.
// Rendered inside NavigationContainer so `navigation` is always ready.
function PushNavigationHandler() {
  const navigation = useNavigation();

  useEffect(() => {
    if (Platform.OS === "web") return;

    const open = (response: Notifications.NotificationResponse | null) => {
      if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      const data = response.notification.request.content.data;
      if ((data?.type === "delivery" || data?.type === "payment") && typeof data.orderId === "string") {
        (navigation.navigate as (name: string, params?: object) => void)("OrderDetail", {
          id: data.orderId,
          source: "pesanan",
          label: typeof data.label === "string" ? data.label : undefined,
        });
      }
      Notifications.clearLastNotificationResponse();
    };

    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [navigation]);

  return null;
}

function HomeStackNavigator() {
  return (
    <HomeStack.Navigator screenOptions={{ headerShown: false }}>
      <HomeStack.Screen name="Home" component={HomeScreen} />
      <HomeStack.Screen name="ProductDetail" component={ProductDetailScreen} />
    </HomeStack.Navigator>
  );
}

function CatalogStackNavigator() {
  return (
    <CatalogStack.Navigator screenOptions={{ headerShown: false }}>
      <CatalogStack.Screen name="Catalog" component={CatalogScreen} />
      <CatalogStack.Screen name="ProductDetail" component={ProductDetailScreen} />
    </CatalogStack.Navigator>
  );
}

function SearchStackNavigator() {
  return (
    <SearchStack.Navigator screenOptions={{ headerShown: false }}>
      <SearchStack.Screen name="Search" component={SearchScreen} />
      <SearchStack.Screen name="ProductDetail" component={ProductDetailScreen} />
    </SearchStack.Navigator>
  );
}

function PromoStackNavigator() {
  return (
    <PromoStack.Navigator screenOptions={{ headerShown: false }}>
      <PromoStack.Screen name="Promo" component={PromoScreen} />
      <PromoStack.Screen name="ProductDetail" component={ProductDetailScreen} />
    </PromoStack.Navigator>
  );
}

function MainTabs() {
  // Wrapped so full-screen overlays (the search) can frost it on Android.
  return (
    <BlurTargetView ref={appBlurTarget} style={{ flex: 1 }}>
      <Tab.Navigator
        tabBarPosition="bottom"
        tabBar={(props) => <FloatingTabBar {...props} />}
        // Whole-screen swipe-to-change-tab conflicted with horizontal content
        // inside a tab (the promo banner carousel especially) — a swipe meant
        // to scroll the banner kept getting captured as a tab switch instead,
        // landing on Akun since Promo sits right before it. Kept swipe-to-
        // switch enabled (still handy for the rest of the screen) — the
        // banner carousels themselves toggle this off for the duration of a
        // touch on them (see HomeScreen/PromoScreen) so they win that gesture.
        screenOptions={{ swipeEnabled: true, animationEnabled: true }}
      >
        <Tab.Screen name="HomeTab" component={HomeStackNavigator} options={{ title: "Beranda" }} />
        <Tab.Screen name="CatalogTab" component={CatalogStackNavigator} options={{ title: "Katalog" }} />
        <Tab.Screen name="SearchTab" component={SearchStackNavigator} options={{ title: "Cari" }} />
        <Tab.Screen name="PromoTab" component={PromoStackNavigator} options={{ title: "Promo" }} />
        <Tab.Screen name="AccountTab" component={AccountScreen} options={{ title: "Akun" }} />
      </Tab.Navigator>
    </BlurTargetView>
  );
}

// Exported so the dev-only "Reset Onboarding" row in Pengaturan can clear it.
export const ONBOARDING_KEY = "xsha_onboarding_seen";

const APP_VERSION = Constants.expoConfig?.version ?? "0.0.0";

export function RootNavigator() {
  const { needsProfileCompletion } = useAuth();
  // Lets the server retire a build that can no longer work. Failure to
  // reach it never blocks the app (see getMinimumVersion).
  const { data: minimumVersion } = useQuery({
    queryKey: ["app-config"],
    queryFn: getMinimumVersion,
    staleTime: 5 * 60_000,
  });
  const [checkedOnboarding, setCheckedOnboarding] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(ONBOARDING_KEY)
      .then((seen) => setShowOnboarding(seen !== "1"))
      .catch(() => setShowOnboarding(true))
      .finally(() => setCheckedOnboarding(true));
  }, []);

  // Shown once, ever, before anything else (even auth) — a brand-new
  // install's very first screen. Persisted so it never reappears once
  // dismissed, on this device, regardless of login state.
  if (!checkedOnboarding) return null;

  if (minimumVersion && isVersionBelow(APP_VERSION, minimumVersion)) {
    return (
      <Screen>
        <ErrorState
          title="Perbarui Aplikasi"
          message={`Versi aplikasi ini (${APP_VERSION}) sudah tidak didukung. Silakan pasang versi terbaru X-SHA untuk melanjutkan.`}
          primaryLabel="Hubungi Kami"
          onPrimary={() =>
            Linking.openURL(
              `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Halo X-SHA, saya butuh versi terbaru aplikasi.")}`,
            )
          }
        />
      </Screen>
    );
  }
  if (showOnboarding) {
    return (
      <OnboardingScreen
        onFinish={() => {
          setShowOnboarding(false);
          AsyncStorage.setItem(ONBOARDING_KEY, "1").catch(() => {});
        }}
      />
    );
  }

  // A fresh Google sign-up only has an email + display name in ERPNext —
  // block the whole app on the completion form before anything (browsing is
  // fine to skip since checkout needs it anyway) so the customer record is
  // usable the moment they're done.
  if (needsProfileCompletion) return <CompleteProfileScreen />;

  return (
    <NavigationContainer>
      <PushNavigationHandler />
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        <RootStack.Screen name="MainTabs" component={MainTabs} />
        <RootStack.Screen
          name="Cart"
          component={CartScreen}
          options={{ presentation: "modal", animation: "slide_from_right" }}
        />
        <RootStack.Screen
          name="Checkout"
          component={CheckoutScreen}
          options={{ animation: "slide_from_right" }}
        />
        <RootStack.Screen
          name="MapPicker"
          component={MapPickerScreen}
          options={{ presentation: "modal" }}
        />
        <RootStack.Screen
          name="SearchOverlay"
          component={SearchOverlayScreen}
          // Transparent, so the screen it was opened from shows (frosted)
          // behind it.
          options={{ presentation: "transparentModal", animation: "fade", animationDuration: 200 }}
        />
        <RootStack.Screen
          name="ProductDetail"
          component={ProductDetailScreen}
          options={{ animation: "slide_from_right" }}
        />
        <RootStack.Screen
          name="MemberBarcode"
          component={MemberBarcodeScreen}
          options={{ presentation: "modal" }}
        />
        <RootStack.Screen
          name="EditProfile"
          component={EditProfileScreen}
          options={{ presentation: "modal", animation: "slide_from_right" }}
        />
        <RootStack.Screen
          name="Settings"
          component={SettingsScreen}
          options={{ animation: "slide_from_right" }}
        />
        <RootStack.Screen
          name="Orders"
          component={OrdersScreen}
          options={{ animation: "slide_from_right" }}
        />
        <RootStack.Screen
          name="OrderDetail"
          component={OrderDetailScreen}
          options={{ animation: "slide_from_right" }}
        />
        <RootStack.Screen
          name="Notifications"
          component={NotificationsScreen}
          options={{ animation: "slide_from_right" }}
        />
        <RootStack.Screen
          name="PaymentResult"
          component={PaymentResultScreen}
          options={{ animation: "fade", gestureEnabled: false }}
        />
        <RootStack.Screen
          name="PaymentWebView"
          component={PaymentWebViewScreen}
          options={{ animation: "slide_from_bottom", gestureEnabled: false }}
        />
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
