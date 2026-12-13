import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

// Whether the on-screen keyboard is up, and how tall it is. iOS reports
// the change before it animates ("Will"), Android only after ("Did").
export function useKeyboard(): { visible: boolean; height: number } {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener(hideEvent, () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return { visible: height > 0, height };
}
