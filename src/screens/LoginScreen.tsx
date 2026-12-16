import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  PanResponder,
  Linking,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "../components/Text";
import { Pressable } from "../components/Pressable";
import { colors, fonts, radius, spacing, typography } from "../theme/colors";
import { useAuth } from "../state/AuthContext";
import { useTabBarSpace } from "../hooks/useTabBarSpace";
import { useKeyboard } from "../hooks/useKeyboard";
import { tapFeedback } from "../lib/haptics";
import { WHATSAPP_NUMBER } from "../lib/mock-data";

const HERO_IMAGE = require("../../assets/login-hero.jpg");
const LOGO_MARK = require("../../assets/logo-mark.png");

// The grab handle strip at the top of the sheet — big enough to hit with a
// thumb, and what stays visible above the tab bar when the sheet is lowered.
const HANDLE_HEIGHT = 32;
// The sheet never climbs past this far below the top (status bar + brand),
// so the logo badge and "X-SHA" stay visible; while typing it may go higher.
const BADGE_SIZE = 76;
const MIN_TOP_GAP = spacing.md + BADGE_SIZE + 34 + spacing.sm;
const MIN_TOP_GAP_TYPING = spacing.md;

export function LoginScreen() {
  const { login, loginGoogle } = useAuth();
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
  const keyboard = useKeyboard();

  const [usr, setUsr] = useState("");
  const [pwd, setPwd] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState<"usr" | "pwd" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const pwdRef = useRef<TextInput>(null);
  const usrRef = useRef<TextInput>(null);

  // ---- Sizing: the sheet is as tall as its content (no more, no less),
  // sits on top of the tab bar's reserved space, and rises with the keyboard.
  const [rootHeight, setRootHeight] = useState(0);
  const [fullHeight, setFullHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);

  const onRootLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    setRootHeight(h);
    setFullHeight((prev) => Math.max(prev, h));
  };

  // Android may already have shrunk the window for the keyboard (then the
  // root got shorter by about the keyboard's height); only lift the sheet by
  // whatever part of the keyboard is still covering it.
  const keyboardOverlap = keyboard.visible
    ? Math.max(0, keyboard.height - (fullHeight - rootHeight))
    : 0;
  // The tab bar hides while typing (FloatingTabBar), so its space is only
  // reserved when the keyboard is down.
  const bottomSpace = keyboard.visible ? spacing.md : tabBarSpace;
  const available = rootHeight - keyboardOverlap - insets.top - (keyboard.visible ? MIN_TOP_GAP_TYPING : MIN_TOP_GAP);
  const sheetHeight = Math.max(0, Math.min(HANDLE_HEIGHT + contentHeight, available));
  // Lowered, the handle stays visible just above the tab bar.
  const maxDrag = Math.max(0, sheetHeight - HANDLE_HEIGHT - tabBarSpace);

  // ---- Lower/raise: drag the handle, or tap it (or the photo) to toggle.
  const [lowered, setCollapsed] = useState(false);
  // Typing into a lowered sheet makes no sense: it's always up while the
  // keyboard is.
  const collapsed = lowered && !keyboard.visible;
  const pan = useRef(new Animated.Value(0)).current;
  const dragStart = useRef(0);
  const maxDragRef = useRef(maxDrag);
  const collapsedRef = useRef(collapsed);
  useEffect(() => {
    maxDragRef.current = maxDrag;
    collapsedRef.current = collapsed;
  });

  useEffect(() => {
    Animated.spring(pan, {
      toValue: collapsed ? maxDrag : 0,
      useNativeDriver: true,
      bounciness: 5,
      speed: 14,
    }).start();
  }, [collapsed, maxDrag, pan]);

  const toggle = (next: boolean) => {
    tapFeedback();
    setCollapsed(next);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
      onPanResponderGrant: () => {
        pan.stopAnimation((value) => {
          dragStart.current = value;
        });
      },
      onPanResponderMove: (_, g) => {
        pan.setValue(Math.min(maxDragRef.current, Math.max(0, dragStart.current + g.dy)));
      },
      onPanResponderRelease: (_, g) => {
        const isTap = Math.abs(g.dy) < 6 && Math.abs(g.dx) < 6;
        const position = dragStart.current + g.dy;
        const next = isTap
          ? !collapsedRef.current
          : g.vy > 0.5 || (g.vy > -0.5 && position > maxDragRef.current / 2);
        if (next === collapsedRef.current) {
          // Same state: the effect won't re-run, so spring back here.
          Animated.spring(pan, {
            toValue: next ? maxDragRef.current : 0,
            useNativeDriver: true,
            bounciness: 5,
            speed: 14,
          }).start();
        } else {
          toggle(next);
        }
      },
    }),
  ).current;

  // ---- Actions
  const handleSubmit = async () => {
    setError(null);
    if (!usr.trim() || !pwd) {
      setError("Isi email dan kata sandi terlebih dahulu.");
      (usr.trim() ? pwdRef : usrRef).current?.focus();
      return;
    }
    setLoading(true);
    const res = await login(usr.trim(), pwd);
    setLoading(false);
    if (!res.ok) setError(res.message);
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setGoogleLoading(true);
    const res = await loginGoogle();
    setGoogleLoading(false);
    if (!res.ok) setError(res.message);
  };

  // There's no self-service reset for customers yet: hand off to customer
  // service on WhatsApp (same as the app's other "Hubungi Kami" paths), with
  // whatever email was typed already in the message.
  const forgotPassword = () => {
    const email = usr.trim();
    const message = email
      ? `Halo X-SHA, saya lupa kata sandi akun saya (${email}). Mohon bantuannya untuk reset.`
      : "Halo X-SHA, saya lupa kata sandi akun saya. Mohon bantuannya untuk reset.";
    Linking.openURL(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`).catch(() =>
      setError("WhatsApp tidak bisa dibuka. Hubungi kami di WhatsApp " + WHATSAPP_NUMBER + "."),
    );
  };

  return (
    <View style={styles.root} onLayout={onRootLayout}>
      {/* The photo behind the sheet; tapping it while the sheet is lowered
          brings the sheet back up. */}
      <Pressable
        style={styles.heroFull}
        onPress={collapsed ? () => toggle(false) : undefined}
        disabled={!collapsed}
        accessibilityRole={collapsed ? "button" : undefined}
        accessibilityLabel={collapsed ? "Tampilkan form masuk" : undefined}
      >
        <Image source={HERO_IMAGE} style={styles.heroImage} resizeMode="cover" />
        <View style={styles.heroOverlay} />
        <View style={[styles.brand, { top: insets.top + spacing.md }]}>
          <View style={styles.brandBadge}>
            <Image
              source={LOGO_MARK}
              style={styles.brandLogo}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
            />
          </View>
          <Text style={styles.heroBrand}>X-SHA</Text>
        </View>
      </Pressable>

      {rootHeight > 0 && (
        <Animated.View
          style={[
            styles.card,
            {
              bottom: keyboardOverlap,
              height: sheetHeight,
              // Hidden for the one frame before its content has been measured.
              opacity: contentHeight > 0 ? 1 : 0,
              transform: [{ translateY: pan }],
            },
          ]}
        >
          <View
            {...panResponder.panHandlers}
            style={styles.handleArea}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={collapsed ? "Tarik ke atas untuk masuk" : "Tarik ke bawah untuk melihat foto"}
          >
            <View style={styles.grabber} />
          </View>

          <ScrollView
            contentContainerStyle={[styles.cardContent, { paddingBottom: bottomSpace }]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            onContentSizeChange={(_, h) => setContentHeight(h)}
            // Only scroll when the content is taller than the room it has.
            scrollEnabled={HANDLE_HEIGHT + contentHeight > sheetHeight}
          >
            <Text style={styles.title}>Masuk ke Akun Anda</Text>

            <Pressable
              style={[styles.inputWrap, focused === "usr" && styles.inputWrapFocused]}
              onPress={() => usrRef.current?.focus()}
            >
              <Ionicons
                name="mail-outline"
                size={20}
                color={focused === "usr" ? colors.primary : colors.onSurfaceVariant}
              />
              <TextInput
                ref={usrRef}
                style={styles.input}
                value={usr}
                onChangeText={setUsr}
                onFocus={() => setFocused("usr")}
                onBlur={() => setFocused(null)}
                placeholder="Masukkan Email Anda"
                placeholderTextColor={colors.onSurfaceVariant}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                autoComplete="email"
                textContentType="username"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => pwdRef.current?.focus()}
              />
              {usr.length > 0 && focused === "usr" && (
                <Pressable
                  style={styles.inlineButton}
                  onPress={() => setUsr("")}
                  accessibilityRole="button"
                  accessibilityLabel="Hapus email"
                >
                  <Ionicons name="close-circle" size={18} color={colors.onSurfaceVariant} />
                </Pressable>
              )}
            </Pressable>

            <Pressable
              style={[styles.inputWrap, focused === "pwd" && styles.inputWrapFocused]}
              onPress={() => pwdRef.current?.focus()}
            >
              <Ionicons
                name="lock-closed-outline"
                size={20}
                color={focused === "pwd" ? colors.primary : colors.onSurfaceVariant}
              />
              <TextInput
                ref={pwdRef}
                style={styles.input}
                value={pwd}
                onChangeText={setPwd}
                onFocus={() => setFocused("pwd")}
                onBlur={() => setFocused(null)}
                placeholder="Masukkan Kata Sandi"
                placeholderTextColor={colors.onSurfaceVariant}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={handleSubmit}
              />
              <Pressable
                style={styles.inlineButton}
                onPress={() => setShowPassword((s) => !s)}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              >
                <Ionicons
                  name={showPassword ? "eye-outline" : "eye-off-outline"}
                  size={20}
                  color={colors.onSurfaceVariant}
                />
              </Pressable>
            </Pressable>

            {/* The session is always remembered (the token stays in secure
                storage until "Keluar"), so there's no "Ingat saya" choice. */}
            <View style={styles.optionsRow}>
              <Pressable style={styles.linkButton} onPress={forgotPassword} accessibilityRole="link">
                <Text style={styles.linkText}>Lupa Kata Sandi?</Text>
              </Pressable>
            </View>

            {error && (
              <View style={styles.errorBox} accessibilityLiveRegion="polite">
                <Ionicons name="alert-circle" size={16} color={colors.error} />
                <Text style={styles.error}>{error}</Text>
              </View>
            )}

            <Pressable
              style={[styles.submitButton, loading && styles.buttonBusy]}
              onPress={handleSubmit}
              disabled={loading}
              accessibilityRole="button"
            >
              {loading ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <Text style={styles.submitButtonText}>Masuk</Text>
              )}
            </Pressable>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>atau</Text>
              <View style={styles.dividerLine} />
            </View>

            <Pressable
              style={[styles.googleButton, googleLoading && styles.buttonBusy]}
              onPress={handleGoogleLogin}
              disabled={googleLoading}
              accessibilityRole="button"
            >
              {googleLoading ? (
                <ActivityIndicator size="small" color={colors.onSurface} />
              ) : (
                <>
                  <Ionicons name="logo-google" size={18} color="#EA4335" />
                  <Text style={styles.googleButtonText}>Masuk dengan Google</Text>
                </>
              )}
            </Pressable>
          </ScrollView>
        </Animated.View>
      )}
    </View>
  );
}

const TOUCH = 48; // minimum comfortable touch target (Material guideline)

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.primary },
  heroFull: { ...StyleSheet.absoluteFill, backgroundColor: colors.primary },
  heroImage: { width: "100%", height: "100%" },
  heroOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.primary,
    opacity: 0.12,
  },
  brand: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  brandBadge: {
    width: BADGE_SIZE,
    height: BADGE_SIZE,
    borderRadius: BADGE_SIZE / 2,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  brandLogo: { width: 56, height: 22 },
  heroBrand: {
    marginTop: spacing.xs,
    color: colors.white,
    fontSize: 26,
    fontFamily: fonts.display.extraBold,
    letterSpacing: 1,
    textShadowColor: "rgba(0,0,0,0.35)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  card: {
    position: "absolute",
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl + 8,
    borderTopRightRadius: radius.xl + 8,
    shadowColor: colors.black,
    shadowOpacity: 0.15,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
  handleArea: { height: HANDLE_HEIGHT, alignItems: "center", justifyContent: "center" },
  grabber: { width: 44, height: 5, borderRadius: radius.full, backgroundColor: colors.border },
  cardContent: { paddingHorizontal: spacing.lg },
  title: {
    ...typography.headlineLg,
    fontSize: 22,
    color: colors.onSurface,
    textAlign: "center",
    marginBottom: spacing.md,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    height: 54,
    marginBottom: spacing.sm + 4,
    backgroundColor: colors.surface,
  },
  inputWrapFocused: { borderColor: colors.primary, backgroundColor: colors.surfaceContainerLow },
  input: { flex: 1, height: "100%", color: colors.onSurface, fontSize: 15 },
  inlineButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  optionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    marginBottom: spacing.xs,
  },
  linkButton: { minHeight: TOUCH, justifyContent: "center", paddingLeft: spacing.md },
  linkText: { fontSize: 14, fontFamily: fonts.body.bold, color: colors.secondary },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.errorContainer,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
  },
  error: { flex: 1, color: colors.error, fontSize: 13 },
  submitButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.xs,
  },
  buttonBusy: { opacity: 0.8 },
  submitButtonText: { color: colors.onPrimary, fontFamily: fonts.body.bold, fontSize: 16 },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginVertical: spacing.md,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { color: colors.onSurfaceVariant, fontSize: 12 },
  googleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    height: 54,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  googleButtonText: { fontSize: 15, fontFamily: fonts.body.semiBold, color: colors.onSurface },
});
