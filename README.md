# X-SHA Mobile

Aplikasi consumer (Android/iOS) untuk X-SHA — **XTRAORDINARY SHOPPING AMBIENCE**, dibangun dengan
[Expo](https://expo.dev) SDK 57 + React Native + TypeScript. Berbagi backend ERPNext yang sama dengan
web app (`xsha-app`).

Aplikasi ini **khusus FMCG**: hanya produk kebutuhan sehari-hari (kategori ERPNext `FOOD`,
`NONFOOD`, `FRESH`) dari outlet supermarket/minimarket X-SHA. Daftar kategori dan outlet FMCG ada di
[`src/lib/fmcg.ts`](src/lib/fmcg.ts). Perbarui file itu bila ada kategori atau outlet FMCG baru di ERPNext.

## Fitur

- **Beranda**: banner promo, produk promo, dan produk pilihan dari outlet yang dipilih
- **Katalog & Cari**: telusuri per kategori FMCG, pencarian, urutkan harga, dan infinite scroll
- **Outlet**: pilih outlet FMCG. Outlet otomatis diurutkan dari yang terdekat (jarak jalan via OSRM), dan
  stok/promo yang tampil mengikuti outlet tersebut
- **Keranjang**: tersimpan di perangkat, cek stok ke outlet sebelum checkout, dan bisa urungkan hapus barang
- **Checkout**: ambil di outlet atau diantar (pin lokasi di peta)
  - *Checkout Otomatis*: bayar online via DOKU, wajib login
  - *Checkout Manual*: lewat WhatsApp
- **Pesanan Saya**: lacak tahap Belum Bayar → Disiapkan → Dikirim → Selesai, lanjutkan pembayaran, dan
  batalkan pesanan yang belum dibayar. Tersedia juga riwayat transaksi di toko.
- **Notifikasi**: push notification saat status pesanan berubah, ditambah daftar Notifikasi di aplikasi
- **Akun**: login email/Google, kartu member + barcode, poin loyalitas, dan edit profil
- **Andal saat offline**: katalog publik di-cache 12 jam, dan error jaringan tampil dengan pesan yang jelas
- **Version gate**: server dapat mewajibkan pembaruan aplikasi lewat `minVersion`

## Menjalankan

```sh
npm install
npm run start       # lalu buka di dev client / emulator (tekan a / i)
```

Tanpa `EXPO_PUBLIC_API_URL`, aplikasi berjalan penuh dengan **data contoh (mock)**. Cocok untuk
demo tanpa backend.

Aplikasi memakai modul native (Firebase Crashlytics, push notification), jadi gunakan **development
build** (`eas build --profile development`). Expo Go tidak mendukung semua fitur.

### Skrip

| Perintah | Fungsi |
|---|---|
| `npm test` | Unit test (Jest, preset `jest-expo`), ada di folder `__tests__/` |
| `npm run lint` | ESLint (`eslint-config-expo`) |
| `npm run typecheck` | `tsc --noEmit` |

## Menghubungkan ke backend ERPNext

Aplikasi ini tidak memanggil ERPNext langsung, sehingga kredensial API tetap di server. Aplikasi memanggil
endpoint REST `/api/mobile/*` milik `xsha-app` (repo `mtfkxvee/xshaweb`, lihat
`src/routes/api/mobile/*.ts`).

1. Salin `.env.example` ke `.env`.
2. Isi `EXPO_PUBLIC_API_URL=https://x-sha.id`.
3. Jalankan `npm run start`.

Endpoint yang dipakai:
- **Katalog**: `products`, `products/:id`, `products/check-stock`, `item-groups`
- **Promo**: `promo-products`, `promo-banners`, `promo-rule-products`
- **Outlet & lokasi**: `outlets`, `route-distance`
- **Akun**: `auth/login`, `auth/google/start`, `auth/logout`, `auth/me`, `auth/me/address`,
  `auth/complete-profile`, `loyalty`
- **Pesanan**: `orders` (GET+POST), `quotations`, `quotations/:id`,
  `quotations/:id/{resume-payment,verify-payment,cancel}`
- **Lainnya**: `push-token`, `app-config`

Auth memakai token (`Authorization: Bearer <sid>`) yang disimpan di `expo-secure-store`.

### Alur pembayaran

1. `POST orders` membuat Quotation di ERPNext dan mengembalikan `paymentUrl` DOKU.
2. Halaman DOKU dibuka di WebView (`PaymentWebViewScreen`). Redirect ke `payment-result` dicegat.
3. `PaymentResultScreen` tidak langsung percaya pada redirect. Ia mengecek Quotation sampai berstatus
   `Ordered`, yang ditandai oleh webhook DOKU di server. Bila perlu, ia meminta server memeriksa langsung
   ke DOKU (`verify-payment`).

## Build & rilis

Profil EAS ada di [`eas.json`](eas.json):

| Profil | Hasil | Backend |
|---|---|---|
| `development` | APK dev client | dari `.env` |
| `preview` | APK internal | `https://x-sha.id` |
| `production` | build toko, auto-increment | `https://x-sha.id` |

Laporan Crashlytics dari build debug juga dikirim. Setiap laporan diberi atribut `build`
(`development`/`release`), jadi filter `build = release` di Firebase Console untuk melihat crash produksi saja.

## Struktur

```
App.tsx           — provider (cache query, auth, outlet, keranjang) + font + splash
__tests__/        — unit test
src/
  components/     — komponen UI reusable (ProductCard, OutletPicker, OrderTimeline, …)
  hooks/          — hook bersama (notifikasi belum dibaca, lokasi dari peta, …)
  lib/
    api/          — panggilan ke /api/mobile/* + fallback mock
    fmcg.ts       — definisi kategori & outlet FMCG
    queryPersist.ts, pushNotifications.ts, crashlytics.ts, …
  navigation/     — root stack + 5 tab (Beranda, Katalog, Cari, Promo, Akun)
  screens/        — layar-layar aplikasi
  state/          — AuthContext, OutletContext, CartContext
  theme/          — warna & tipografi (senada dengan web app)
```
