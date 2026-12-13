import { createRef } from "react";
import type { View } from "react-native";

// The view that full-screen overlays blur behind them (the whole tab area,
// see RootNavigator's MainTabs). Android's BlurView can only blur a
// BlurTargetView it is pointed at; iOS ignores this and blurs whatever is
// underneath.
export const appBlurTarget = createRef<View>();
