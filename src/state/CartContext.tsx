import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type CartItem = {
  id: string;
  name: string;
  price: number;
  oldPrice?: number;
  image: string;
  alt: string;
  qty: number;
  selected: boolean;
};

type AddInput = Omit<CartItem, "qty" | "selected">;

type CartContextValue = {
  items: CartItem[];
  add: (item: AddInput) => void;
  remove: (id: string) => void;
  // Puts a removed line back (the cart's "Urungkan").
  restore: (item: CartItem) => void;
  setQty: (id: string, qty: number) => void;
  toggleSelected: (id: string) => void;
  selectAll: (selected: boolean) => void;
  clear: () => void;
  total: number;
  selectedTotal: number;
  count: number;
  allSelected: boolean;
};

const CartContext = createContext<CartContextValue | null>(null);

const STORAGE_KEY = "xsha_cart";

// Drops anything that isn't a well-formed line, so a corrupted or
// older-shaped saved cart can never crash the app on launch.
export function parseStoredCart(raw: string | null): CartItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i): i is CartItem =>
        typeof i === "object" &&
        i !== null &&
        typeof i.id === "string" &&
        typeof i.name === "string" &&
        typeof i.price === "number" &&
        typeof i.image === "string" &&
        typeof i.qty === "number" &&
        i.qty > 0,
    ).map((i) => ({ ...i, alt: typeof i.alt === "string" ? i.alt : i.name, selected: i.selected !== false }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  // The saved cart must be read back before anything is written, or the
  // empty initial state would overwrite it on launch.
  const hydrated = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        const stored = parseStoredCart(raw);
        // Anything added in the moment before loading finished is kept too.
        if (stored.length) {
          setItems((prev) => [...stored.filter((s) => !prev.some((p) => p.id === s.id)), ...prev]);
        }
      })
      .catch(() => {})
      .finally(() => {
        hydrated.current = true;
      });
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items)).catch(() => {});
  }, [items]);

  const add = (item: AddInput) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) => (i.id === item.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { ...item, qty: 1, selected: true }];
    });
  };

  const remove = (id: string) => setItems((prev) => prev.filter((i) => i.id !== id));

  const restore = (item: CartItem) =>
    setItems((prev) => (prev.some((i) => i.id === item.id) ? prev : [...prev, item]));

  const setQty = (id: string, qty: number) => {
    if (qty <= 0) return remove(id);
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, qty } : i)));
  };

  const toggleSelected = (id: string) =>
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, selected: !i.selected } : i)));

  const selectAll = (selected: boolean) =>
    setItems((prev) => prev.map((i) => ({ ...i, selected })));

  const clear = () => setItems([]);

  const total = useMemo(() => items.reduce((sum, i) => sum + i.price * i.qty, 0), [items]);
  const selectedTotal = useMemo(
    () => items.filter((i) => i.selected).reduce((sum, i) => sum + i.price * i.qty, 0),
    [items],
  );
  const count = useMemo(() => items.reduce((sum, i) => sum + i.qty, 0), [items]);
  const allSelected = items.length > 0 && items.every((i) => i.selected);

  return (
    <CartContext.Provider
      value={{
        items,
        add,
        remove,
        restore,
        setQty,
        toggleSelected,
        selectAll,
        clear,
        total,
        selectedTotal,
        count,
        allSelected,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
