# Design System & UI Guidelines — Nalra

## 1. Filosofi Visual & Kepribadian Brand
- **Konsep Inti:** Gabungan **Nalar** (kejernihan berpikir & kesadaran) dan **Arah** (kendali & tujuan). Visual aplikasi terasa seperti **buku catatan jurnal berkualitas tinggi**—tenang, bersih, lapang, dan bebas dari tekanan angka yang mengintimidasi.
- **Tone of Voice UI:** Tenang, objektif, hangat, dan tidak menghakimi (*non-judgmental*). Hindari istilah akuntansi kaku (debit, kredit, neraca, likuiditas) maupun bahasa gaul berlebihan; gunakan istilah membumi seperti *Arus*, *Kantong/Aset*, *Kebutuhan*, *Keinginan*, dan *Tilik*.
- **Arah Logo & Ikon Aplikasi:** Monogram huruf `n` minimalis yang ujungnya membentuk jarum kompas halus ke arah kanan atas (melambangkan arah yang terukur), di atas latar solid hijau pinus (`#2B463C` / Deep Pine `#2F5D50`) dengan aksen hangat amber (`#D69148` / `#C88A55`).
- **Tagline Brand:**
  - *Nalar di setiap arah uang.*
  - *Sadar arah setiap rupiah.*
  - *Uang punya arah.* (untuk splash screen & bio ringkas).
- **Catatan Tipografi Brand:** Karena huruf `l` dan `r` bertemu di tengah (`nalra`), pilih *typeface* yang membedakan huruf `l` kecil secara jelas dari `i`—seperti `Plus Jakarta Sans` atau `DM Sans`.

---

## 2. Palet Warna (Color Tokens)
Diturunkan langsung dari identitas ikon aplikasi Nalra (lengkungan jalur *off-white* dengan panah arah *amber* di atas latar *deep forest green*):

| Token Name | Hex Code | Peran & Penggunaan |
| :--- | :--- | :--- |
| `brand.primary` | `#2B463C` | **Deep Forest Green** — Header utama, kartu ringkasan saldo/kekayaan, tab aktif, dan elemen identitas utama. |
| `brand.primaryDark` | `#1E322B` | Variasi gelap untuk status *pressed* atau latar kartu di Dark Mode. |
| `brand.accent` | `#D69148` | **Warm Amber** — Floating Action Button (`+`), indikator arah/navigasi aktif, dan sorotan utama. |
| `surface.background` | `#F8F5EE` | **Warm Off-White** — Latar belakang utama layar (Light Mode), memberikan nuansa kertas jurnal yang hangat. |
| `surface.card` | `#FFFFFF` | Latar belakang kartu transaksi, daftar aset, dan modal. |
| `surface.subtle` | `#EFECE4` | Latar input form, chip filter non-aktif, dan pemisah (*divider*) halus. |
| `text.primary` | `#1C2622` | Teks utama, judul transaksi, dan nominal utama. |
| `text.secondary` | `#5C6B64` | Subjudul, nama aset, tanggal, dan label sekunder. |
| `text.onPrimary` | `#F8F5EE` | Teks di atas latar `#2B463C`. |
| `semantic.income` | `#2E7D5B` | Nominal pemasukan (`+Rp...`) dan indikator positif. |
| `semantic.expense` | `#C0564B` | Nominal pengeluaran (`-Rp...`) dan indikator peringatan/liabilitas. |
| `semantic.transfer` | `#4A6FA5` | Nominal dan ikon transfer antar-aset. |
| `border.default` | `#E2DDD2` | Garis tepi kartu dan input (1px). |

### Dark Mode Tokens (Default: Ikuti Sistem)
- Mode tema aktif diselesaikan melalui `useTheme()` (`system` mengikuti `useColorScheme()`, atau pilihan manual `light` / `dark` yang disimpan di `app_settings`).
- `surface.header` (Dark): `#101915`
- `dark.background` / `surface.background`: `#0B0D0C`
- `dark.card` / `surface.card`: `#181B1A`
- `dark.subtle` / `surface.subtle`: `#222625`
- `dark.textPrimary` / `text.primary`: `#F2EFE9`
- `dark.textSecondary` / `text.secondary`: `#949E99`
- `brand.primary` (Tombol/Pill Aktif): `#2B463C` (Terang) / `#32725A` (Gelap — kontras crisp terhadap `#181B1A` kartu)
- `brand.tint` (Ikon/Teks Aksen di Kartu): `#2B463C` (Terang) / `#6EC4A3` (Gelap)
- `border.default`: `#E2DDD2` (Terang) / `#2B302E` (Gelap)

---

## 3. Tipografi & Format Angka
- **Font Family:** `Plus Jakarta Sans` (fallback sistem: `Inter` / `System`).
- **Tabular Numerals (Wajib):** Seluruh nominal uang, persentase, dan tanggal wajib menggunakan `fontVariant: ['tabular-nums']` agar kolom angka sejajar vertikal dan tidak bergeser saat nominal berubah.
- **Skala Tipografi:**
  - `displayAmount`: 28px, Bold (700), Line-height 34px (Total Aset Bersih / Ringkasan Utama).
  - `screenTitle`: 20px, SemiBold (600), Line-height 26px.
  - `sectionHeader`: 14px, SemiBold (600), Letter-spacing 0.5px (Header Grup Aset / Tanggal).
  - `bodyTitle`: 15px, Medium (500), Line-height 20px (Judul Transaksi).
  - `bodyCaption`: 12px, Regular (400), Line-height 16px (Kategori & Nama Aset).
  - `amountRow`: 15px, SemiBold (600), Tabular Nums.
- **Aturan Format Mata Uang:**
  - Gunakan format Rupiah Indonesia dengan pemisah titik ribuan dan **2 digit desimal (`,00` / sen)** untuk menjaga presisi angka bank: `Rp 25.000,00`, `-Rp 15.500,00`, `+Rp 1.000.000,00`, `Rp 49.201.873,46`.
  - Input nominal mendukung keyboard `decimal-pad` dengan koma (`,`) sebagai pemisah desimal hingga 2 digit sen.

---

## 4. Layout, Spacing & Komponen UI
- **Grid & Spacing:** Kelipatan `4px` (`xs: 4`, `sm: 8`, `md: 12`, `lg: 16`, `xl: 24`, `2xl: 32`).
- **Border Radius:**
  - Kartu utama & ringkasan: `16px`
  - Input field & tombol utama: `12px`
  - Chip kategori / saran / badge: `9999px` (pill)
  - Floating Action Button (FAB): `28px` (lingkaran penuh `56x56px`)
- **Struktur Navigasi (Bottom Tab Bar):**
  - 4 Tab utama dengan tinggi `64px`, ikon garis (`strokeWidth: 2` dari `lucide-react-native`), dan label teks kecil:
    1. `Transaksi` (`BookOpen` / `ReceiptText`)
    2. `Statistik` (`PieChart`)
    3. `Aset` (`Wallet`)
    4. `Pengaturan` (`Settings`)
- **Pola Interaksi Form Input Transaksi (Minimalist Selector Pattern):**
  - *Segmented Control* di bagian atas untuk memilih `Pengeluaran` | `Pemasukan` | `Pindah Saldo`.
  - Input nominal besar di bagian atas dengan pemisah titik ribuan otomatis dan dukungan desimal koma.
  - **Selector Card + Bottom Sheet Picker:** Pilihan **Aset** dan **Kategori** ditampilkan sebagai 1 baris ringkas di form utama dan membuka *Bottom Sheet* saat diketuk agar form tetap rapi tanpa grid panjang.
  - **Mode Sub-kategori Per-Kategori:** Kategori utama ditampilkan di tingkat pertama; jika sakelar sub-kategori diaktifkan pada kategori tertentu, pemilihan sub-kategori dilakukan di dalam sheet yang sama.
  - **Suggestion Chips (*Autocomplete*):** Chip riwayat judul dan catatan muncul saat pengguna mengetuk/mengetik di kolom teks untuk pengisian 1 ketukan.
