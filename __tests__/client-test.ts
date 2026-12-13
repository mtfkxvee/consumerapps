import { ApiError, NetworkError, describeError, isNetworkError, resolveImageUrl } from "../src/lib/api/client";

describe("describeError", () => {
  it("shows the network message for connection problems", () => {
    expect(describeError(new NetworkError(false))).toMatch(/Tidak ada koneksi internet/);
    expect(describeError(new NetworkError(true))).toMatch(/terlalu lambat/);
  });

  it("shows the server's own customer-facing message for 4xx", () => {
    expect(describeError(new ApiError("/x gagal (409): …", 409, "Pesanan ini sudah dibayar."))).toBe(
      "Pesanan ini sudah dibayar.",
    );
  });

  it("never leaks the debug message", () => {
    const msg = describeError(new ApiError("/api/mobile/orders gagal (400): <html>", 400), "fallback");
    expect(msg).toBe("fallback");
  });

  it("uses a generic message for 5xx", () => {
    expect(describeError(new ApiError("boom", 502, "stack trace"))).toMatch(/Server sedang bermasalah/);
  });

  it("falls back for unknown errors", () => {
    expect(describeError(new Error("x"), "fallback")).toBe("fallback");
  });
});

describe("isNetworkError", () => {
  it("only matches NetworkError", () => {
    expect(isNetworkError(new NetworkError(false))).toBe(true);
    expect(isNetworkError(new ApiError("x", 500))).toBe(false);
  });
});

describe("resolveImageUrl", () => {
  it("upgrades cleartext x-sha.id URLs to https", () => {
    expect(resolveImageUrl("http://x-sha.id/files/a.jpg")).toBe("https://x-sha.id/files/a.jpg");
  });

  it("leaves other absolute URLs alone", () => {
    expect(resolveImageUrl("https://cdn.example.com/a.jpg")).toBe("https://cdn.example.com/a.jpg");
  });
});
