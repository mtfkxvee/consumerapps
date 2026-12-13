import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Pressable as RNPressable,
  StyleSheet,
  TextInput,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { useNavigation, type ParamListBase } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Text } from "../components/Text";
import { Pressable } from "../components/Pressable";
import { RemoteImage } from "../components/RemoteImage";
import { colors, fonts, radius, spacing } from "../theme/colors";
import { formatIDR } from "../lib/format";
import { useOutlet } from "../state/OutletContext";
import { useKeyboard } from "../hooks/useKeyboard";
import { appBlurTarget } from "../lib/blurTarget";
import { getFmcgProducts } from "../lib/api/products";
import { addSearchTerm, getSearchHistory, removeSearchTerm } from "../lib/searchHistory";
import { describeError } from "../lib/api/client";
import type { Product } from "../lib/types";

const PAGE_SIZE = 20;
// How long typing has to pause before the results refresh.
const SEARCH_DEBOUNCE_MS = 300;
const PILL_HEIGHT = 52;
const HEADER_HEIGHT = 56;
// The pill's resting place once there are results to show.
const PILL_TOP_GAP = spacing.sm;
// How many recent searches to offer under the empty field.
const HISTORY_SHOWN = 6;

// Full-screen search over a frosted view of whatever screen it was opened
// from (Beranda or any tab, via the tab bar's Cari button). The field sits in
// the middle of the free space with the keyboard already up; as soon as
// there's something typed it glides to the top and the results appear in a
// panel under it. Tapping the frosted area or ✕ closes it.
export function SearchOverlayScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboard();
  const { selectedOutlet, outletsLoading } = useOutlet();
  const inputRef = useRef<TextInput>(null);

  const [query, setQuery] = useState("");
  // What the results are fetched for: trails `query` while typing.
  const [searchTerm, setSearchTerm] = useState("");
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    getSearchHistory().then(setHistory);
  }, []);

  useEffect(() => {
    if (query === searchTerm) return;
    const timer = setTimeout(() => setSearchTerm(query), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, searchTerm]);

  // The keyboard comes up once the fade-in is done (opening it
  // mid-animation makes the transition stutter on Android).
  useEffect(() => {
    let done = false;
    const focus = () => {
      if (done) return;
      done = true;
      inputRef.current?.focus();
    };
    const unsubscribe = navigation.addListener("transitionEnd", (e) => {
      if (!e.data.closing) focus();
    });
    const fallback = setTimeout(focus, 350);
    return () => {
      unsubscribe();
      clearTimeout(fallback);
    };
  }, [navigation]);

  const runSearch = (term: string) => {
    setQuery(term);
    setSearchTerm(term);
    const trimmed = term.trim();
    if (trimmed) addSearchTerm(trimmed).then(setHistory);
  };

  // ---- Layout: centered in the free space while empty, at the top after.
  const [rootHeight, setRootHeight] = useState(0);
  const [fullHeight, setFullHeight] = useState(0);
  const onRootLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    setRootHeight(h);
    setFullHeight((prev) => Math.max(prev, h));
  };
  // Only the part of the keyboard the window didn't already shrink for.
  const keyboardOverlap = keyboard.visible ? Math.max(0, keyboard.height - (fullHeight - rootHeight)) : 0;
  const contentTop = insets.top + HEADER_HEIGHT;
  const contentBottom = rootHeight - Math.max(keyboardOverlap, insets.bottom);
  const pillTop = contentTop + PILL_TOP_GAP;
  // Centered, nudged a little above the middle so the history chips under
  // it are centered too.
  const centeredTop = Math.max(pillTop, (contentTop + contentBottom) / 2 - PILL_HEIGHT / 2 - 36);

  const hasQuery = query.trim().length > 0;
  const raise = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(raise, {
      toValue: hasQuery ? 1 : 0,
      useNativeDriver: true,
      speed: 16,
      bounciness: 4,
    }).start();
  }, [hasQuery, raise]);
  const pillTranslate = raise.interpolate({ inputRange: [0, 1], outputRange: [centeredTop - pillTop, 0] });
  const resultsStyle = {
    opacity: raise,
    transform: [{ translateY: raise.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
  };
  const idleStyle = {
    opacity: raise.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: "clamp" as const }),
  };

  // ---- Results
  const warehouse = selectedOutlet?.warehouse ?? undefined;
  const term = searchTerm.trim();
  const { data, isLoading, isError, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: ["products-infinite", "overlay", { term, warehouse }],
      initialPageParam: 1,
      queryFn: ({ pageParam }) =>
        getFmcgProducts({ search: term, warehouse, page: pageParam, pageSize: PAGE_SIZE }),
      getNextPageParam: (last, pages) => (pages.length * PAGE_SIZE < last.total ? pages.length + 1 : undefined),
      enabled: !!warehouse && term.length > 0,
    });
  const products = useMemo(() => {
    const seen = new Set<string>();
    return (data?.pages ?? [])
      .flatMap((p) => p.products)
      .filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
  }, [data]);
  const total = data?.pages[0]?.total ?? 0;
  const waiting = hasQuery && (query !== searchTerm || isLoading || outletsLoading);

  const close = () => navigation.goBack();
  const openProduct = (p: Product) => {
    if (term) addSearchTerm(term).then(setHistory);
    navigation.navigate("ProductDetail", { id: p.id });
  };

  return (
    <View style={styles.root} onLayout={onRootLayout}>
      {/* Frosted backdrop; tapping it closes. */}
      <RNPressable style={StyleSheet.absoluteFill} onPress={close} accessible={false}>
        <BlurView
          style={StyleSheet.absoluteFill}
          intensity={45}
          tint="dark"
          blurMethod="dimezisBlurViewSdk31Plus"
          blurTarget={appBlurTarget}
        />
        <View style={styles.veil} />
      </RNPressable>

      <View style={[styles.header, { paddingTop: insets.top, height: contentTop }]} pointerEvents="box-none">
        <Text style={styles.headerTitle}>Cari di X-SHA</Text>
        <Pressable
          style={[styles.closeButton, { top: insets.top + (HEADER_HEIGHT - 40) / 2 }]}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Tutup pencarian"
        >
          <Ionicons name="close" size={22} color={colors.onSurface} />
        </Pressable>
      </View>

      {rootHeight > 0 && (
        <>
          {/* Idle: recent searches under the centered field. */}
          {!hasQuery && (
            <Animated.View
              style={[styles.idle, idleStyle, { top: centeredTop + PILL_HEIGHT + spacing.md }]}
              pointerEvents="box-none"
            >
              {history.length > 0 ? (
                <>
                  <Text style={styles.idleLabel}>Pencarian terakhir</Text>
                  <View style={styles.chipRow}>
                    {history.slice(0, HISTORY_SHOWN).map((h) => (
                      <Pressable key={h} style={styles.chip} onPress={() => runSearch(h)}>
                        <Ionicons name="time-outline" size={14} color={colors.onSurfaceVariant} />
                        <Text style={styles.chipText} numberOfLines={1}>
                          {h}
                        </Text>
                        <Pressable
                          style={styles.chipRemove}
                          onPress={() => removeSearchTerm(h).then(setHistory)}
                          accessibilityRole="button"
                          accessibilityLabel={`Hapus ${h} dari riwayat`}
                        >
                          <Ionicons name="close" size={14} color={colors.onSurfaceVariant} />
                        </Pressable>
                      </Pressable>
                    ))}
                  </View>
                </>
              ) : (
                <Text style={styles.idleLabel}>Ketik nama produk, misalnya “susu UHT”</Text>
              )}
            </Animated.View>
          )}

          {/* Results panel, under the raised field. */}
          {hasQuery && (
            <Animated.View
              style={[
                styles.panel,
                resultsStyle,
                { top: pillTop + PILL_HEIGHT + spacing.sm, bottom: rootHeight - contentBottom + spacing.sm },
              ]}
            >
              <View style={styles.panelHeader}>
                <Text style={styles.panelTitle}>Hasil Pencarian</Text>
                {!waiting && !isError && <Text style={styles.panelCount}>{total} produk</Text>}
              </View>

              {isError ? (
                <Pressable style={styles.panelState} onPress={() => refetch()}>
                  <Ionicons name="cloud-offline-outline" size={28} color={colors.onSurfaceVariant} />
                  <Text style={styles.panelStateText}>
                    {describeError(error, "Gagal memuat produk.")} Ketuk untuk coba lagi.
                  </Text>
                </Pressable>
              ) : waiting && products.length === 0 ? (
                <View style={styles.panelState}>
                  <ActivityIndicator color={colors.primary} />
                </View>
              ) : products.length === 0 ? (
                <View style={styles.panelState}>
                  <Ionicons name="search-outline" size={28} color={colors.onSurfaceVariant} />
                  <Text style={styles.panelStateText}>Tidak ada produk yang cocok dengan “{term}”.</Text>
                </View>
              ) : (
                <FlatList
                  data={products}
                  keyExtractor={(p) => p.id}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                  contentContainerStyle={styles.panelList}
                  onEndReachedThreshold={0.5}
                  onEndReached={() => {
                    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
                  }}
                  ListFooterComponent={
                    isFetchingNextPage ? <ActivityIndicator color={colors.primary} style={{ margin: spacing.md }} /> : null
                  }
                  renderItem={({ item }) => (
                    <Pressable style={styles.row} onPress={() => openProduct(item)}>
                      <RemoteImage uri={item.image} style={styles.rowImage} label={item.alt} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowName} numberOfLines={2}>
                          {item.name}
                        </Text>
                        <View style={styles.rowPriceLine}>
                          <Text style={styles.rowPrice}>{formatIDR(item.price)}</Text>
                          {item.oldPrice != null && <Text style={styles.rowOldPrice}>{formatIDR(item.oldPrice)}</Text>}
                        </View>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceVariant} />
                    </Pressable>
                  )}
                />
              )}
            </Animated.View>
          )}

          {/* The field: one element that glides between center and top. */}
          <Animated.View style={[styles.pillWrap, { top: pillTop, transform: [{ translateY: pillTranslate }] }]}>
            <Pressable style={styles.pill} onPress={() => inputRef.current?.focus()}>
              <Ionicons name="search" size={20} color={colors.primary} />
              <TextInput
                ref={inputRef}
                style={styles.input}
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={() => runSearch(query)}
                placeholder="Cari yang kamu butuhkan..."
                placeholderTextColor={colors.onSurfaceVariant}
                returnKeyType="search"
                autoCorrect={false}
                autoCapitalize="none"
              />
              {query.length > 0 && (
                <Pressable
                  style={styles.clearButton}
                  onPress={() => {
                    setQuery("");
                    setSearchTerm("");
                    inputRef.current?.focus();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Hapus teks pencarian"
                >
                  <Ionicons name="close-circle" size={20} color={colors.onSurfaceVariant} />
                </Pressable>
              )}
            </Pressable>
          </Animated.View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "transparent" },
  // Brand-violet tint over the blur. Also what shows on its own where
  // Android can't blur (below Android 12).
  veil: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(45, 22, 85, 0.45)" },
  header: { position: "absolute", left: 0, right: 0, top: 0, alignItems: "center", justifyContent: "center" },
  headerTitle: { color: colors.white, fontFamily: fonts.display.bold, fontSize: 16 },
  closeButton: {
    position: "absolute",
    right: spacing.md,
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  pillWrap: { position: "absolute", left: spacing.md, right: spacing.md },
  pill: {
    height: PILL_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.primaryFixed,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  input: { flex: 1, height: "100%", fontSize: 15, color: colors.onSurface },
  clearButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  idle: { position: "absolute", left: spacing.md, right: spacing.md, alignItems: "center" },
  idleLabel: {
    color: colors.primaryFixed,
    fontSize: 12,
    fontFamily: fonts.body.semiBold,
    marginBottom: spacing.sm,
    textAlign: "center",
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: spacing.sm },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: "100%",
    paddingLeft: spacing.md - 4,
    height: 38,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
  },
  chipText: { fontSize: 13, color: colors.onSurface, flexShrink: 1 },
  chipRemove: { width: 32, height: 38, alignItems: "center", justifyContent: "center" },
  panel: {
    position: "absolute",
    left: spacing.sm,
    right: spacing.sm,
    backgroundColor: colors.background,
    borderRadius: radius.xl,
    overflow: "hidden",
  },
  panelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  panelTitle: { fontFamily: fonts.body.bold, fontSize: 15, color: colors.onSurface },
  panelCount: { fontSize: 12, color: colors.onSurfaceVariant },
  panelList: { paddingHorizontal: spacing.sm, paddingBottom: spacing.md },
  panelState: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.sm, padding: spacing.lg },
  panelStateText: { textAlign: "center", color: colors.onSurfaceVariant, fontSize: 13 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 4,
    padding: spacing.sm,
    borderRadius: radius.lg,
    minHeight: 64,
  },
  rowImage: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.primaryFixed },
  rowName: { fontSize: 13, fontFamily: fonts.body.semiBold, color: colors.onSurface },
  rowPriceLine: { flexDirection: "row", alignItems: "baseline", gap: spacing.xs, marginTop: 2 },
  rowPrice: { fontSize: 13, fontFamily: fonts.body.bold, color: colors.secondary },
  rowOldPrice: { fontSize: 11, color: colors.onSurfaceVariant, textDecorationLine: "line-through" },
});
