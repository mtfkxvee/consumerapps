import { useEffect } from "react";
import { useRoute } from "@react-navigation/native";
import type { PickedLocation } from "../navigation/types";

// Receives the point chosen in MapPicker. MapPicker hands it back by
// returning to this screen with a `pickedLocation` param (route params
// must stay plain, serializable data — passing a callback instead breaks
// state persistence/deep links and triggers React Navigation's warning).
// Each pick is a new object, so picking the same spot twice still applies.
export function usePickedLocation(onPick: (point: PickedLocation) => void): void {
  const route = useRoute();
  const picked = (route.params as { pickedLocation?: PickedLocation } | undefined)?.pickedLocation;
  useEffect(() => {
    if (picked) onPick(picked);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked]);
}
