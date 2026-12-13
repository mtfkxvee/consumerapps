import { parseStoredCart } from "../src/state/CartContext";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const line = { id: "A", name: "Kopi", price: 10000, image: "x", alt: "Kopi", qty: 2, selected: true };

describe("parseStoredCart", () => {
  it("restores a well-formed cart", () => {
    expect(parseStoredCart(JSON.stringify([line]))).toEqual([line]);
  });

  it("returns empty for nothing saved or corrupt data", () => {
    expect(parseStoredCart(null)).toEqual([]);
    expect(parseStoredCart("{not json")).toEqual([]);
    expect(parseStoredCart(JSON.stringify({ id: "A" }))).toEqual([]);
  });

  it("drops malformed or zero-quantity lines", () => {
    const bad = [{ ...line, id: 1 }, { ...line, id: "B", qty: 0 }, { ...line, id: "C", price: "10" }];
    expect(parseStoredCart(JSON.stringify([line, ...bad]))).toEqual([line]);
  });

  it("fills missing alt/selected from older saved shapes", () => {
    const { alt: _alt, selected: _selected, ...old } = line;
    expect(parseStoredCart(JSON.stringify([old]))).toEqual([{ ...old, alt: "Kopi", selected: true }]);
  });
});
