import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery } from "@tanstack/react-query";
import { getOutlets } from "../lib/api/outlets";
import { getRoadDistancesKm } from "../lib/api/routing";
import type { Outlet } from "../lib/types";
import { isFmcgOutlet } from "../lib/fmcg";

export type OutletWithDistance = Outlet & { distanceKm: number | null };

type OutletContextValue = {
  // Sorted nearest-first when the customer's location is known (outlets
  // without a pin, or before location resolves, keep the server's own
  // order and get `distanceKm: null`).
  // Only the FMCG outlets (see lib/fmcg).
  outlets: OutletWithDistance[];
  // Always an FMCG outlet once the list has loaded: the customer's own
  // choice if it's still offered, otherwise the nearest one. Empty only
  // while the outlet list is still loading.
  outletCode: string;
  selectedOutlet: OutletWithDistance | null;
  setOutletCode: (code: string) => void;
  // True while the outlet list is still being fetched for the first time —
  // product lists wait for an outlet, so they show this as loading too.
  outletsLoading: boolean;
};

const OutletContext = createContext<OutletContextValue | null>(null);

const STORAGE_KEY = "xsha_outlet";

// Mirrors the web's outlet-context.tsx (localStorage there, AsyncStorage
// here) — picking an outlet filters the catalog/search to that outlet's
// warehouse stock, same as the web's top-nav outlet selector.
export function OutletProvider({ children }: { children: ReactNode }) {
  const { data: outlets, isLoading: outletsLoading } = useQuery({
    queryKey: ["outlets"],
    queryFn: () => getOutlets(),
    staleTime: 10 * 60_000,
  });

  const [outletCode, setOutletCodeState] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  // Real road distance (km) per outlet code, from the server's OSRM proxy —
  // keyed by code since it resolves asynchronously, after `coords` and the
  // outlet list are both known.
  const [roadDistances, setRoadDistances] = useState<Record<string, number>>({});

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (stored) setOutletCodeState(stored);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    // Best-effort: silently skip if permission is denied or location fails —
    // the outlet list just falls back to its default (unsorted) order.
    (async () => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        let granted = status === "granted";
        if (status === "undetermined") {
          granted = (await Location.requestForegroundPermissionsAsync()).status === "granted";
        }
        if (!granted) return;
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      } catch {
        // GPS off, timed out, etc. — no recommendation, not an error state.
      }
    })();
  }, []);

  useEffect(() => {
    if (!coords || !outlets?.length) return;
    const withPins = outlets.filter(
      (o): o is Outlet & { latitude: number; longitude: number } =>
        Boolean(o.warehouse) && o.latitude != null && o.longitude != null,
    );
    if (withPins.length === 0) return;

    let cancelled = false;
    getRoadDistancesKm(
      coords,
      withPins.map((o) => ({ lat: o.latitude, lng: o.longitude })),
    ).then((distances) => {
      if (cancelled) return;
      const next: Record<string, number> = {};
      withPins.forEach((o, i) => {
        const km = distances[i];
        if (km != null) next[o.code] = km;
      });
      setRoadDistances(next);
    });
    return () => {
      cancelled = true;
    };
  }, [coords, outlets]);

  const setOutletCode = (code: string) => {
    setOutletCodeState(code);
    if (code) AsyncStorage.setItem(STORAGE_KEY, code).catch(() => {});
    else AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  };

  const value = useMemo<OutletContextValue>(() => {
    // Only FMCG outlets, and only those linked to a warehouse (needed for
    // stock filtering).
    const withDistance: OutletWithDistance[] = (outlets ?? [])
      .filter((o) => o.warehouse && isFmcgOutlet(o.code))
      .map((o) => ({ ...o, distanceKm: roadDistances[o.code] ?? null }));

    // Nearest first once road distances have resolved; outlets without one
    // (no pin, not yet resolved, or unroutable) keep the server's order,
    // after the sorted ones.
    const list = coords
      ? [...withDistance].sort((a, b) => {
          if (a.distanceKm == null) return b.distanceKm == null ? 0 : 1;
          if (b.distanceKm == null) return -1;
          return a.distanceKm - b.distanceKm;
        })
      : withDistance;

    // There is no "all outlets" view: it would mix in the non-FMCG stores'
    // stock. A saved choice that is no longer offered (e.g. a fashion outlet
    // picked before the app went FMCG-only) falls back to the nearest one.
    const selected = list.find((o) => o.code === outletCode) ?? list[0] ?? null;

    return {
      outlets: list,
      outletCode: selected?.code ?? "",
      selectedOutlet: selected,
      setOutletCode,
      outletsLoading,
    };
  }, [outlets, outletCode, coords, roadDistances, outletsLoading]);

  return <OutletContext.Provider value={value}>{children}</OutletContext.Provider>;
}

export function useOutlet(): OutletContextValue {
  const ctx = useContext(OutletContext);
  if (!ctx) throw new Error("useOutlet must be used within OutletProvider");
  return ctx;
}
