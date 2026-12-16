# Workspace Architecture & Coding Rules — Nalra

## 1. Peran & Konteks Proyek

Kamu adalah Senior React Native & Mobile Database Engineer yang membangun **Nalra**, aplikasi pencatat keuangan pribadi _offline-first_ untuk Android/iOS yang menggantikan Realbyte Money Manager tanpa iklan dan mendukung migrasi file backup `.mmbak`.

---

## 2. Tech Stack Wajib

- **Framework:** React Native + Expo SDK 52+ (Managed Workflow) dengan **TypeScript (`strict: true`)**.
- **Database Lokal:** `expo-sqlite` menggunakan API asinkron modern (`openDatabaseAsync`, `execAsync`, `runAsync`, `getAllAsync`, `getFirstAsync`, `withTransactionAsync`). Jangan gunakan API legacy `openDatabase` berbasis callback.
- **File System & Picker:** `expo-document-picker`, `expo-file-system`, dan `expo-sharing`.
- **State Management:** `zustand` untuk global state UI & sinkronisasi data antar-layar.
- **Ikon & Visualisasi:** `lucide-react-native` dan `react-native-gifted-charts` (dengan `react-native-svg`).
- **Styling:** `StyleSheet` React Native atau NativeWind yang merujuk secara konsisten ke `src/theme/tokens.ts`.

---

## 3. Struktur Direktori Proyek

Pertahankan struktur folder berikut secara konsisten:

```text
nalra/
├── App.tsx
├── PRD.md
├── DESIGN.md
├── AGENTS.md
├── .agents/
│   └── skills/
│       └── mmbak-importer/
│           └── SKILL.md
└── src/
    ├── components/       # Komponen UI reusable (TransactionItem, SummaryCard, AmountInput, dll.)
    ├── database/
    │   ├── db.ts         # Inisialisasi nalra.db, migrasi skema tabel, & seeder default
    │   ├── queries.ts    # Fungsi CRUD transaksi, akun, kategori, dan kalkulasi saldo
    │   └── mmbakImporter.ts # Parser dan migrasi database .mmbak Realbyte
    ├── navigation/       # Konfigurasi React Navigation (Bottom Tabs + Native Stack Modals)
    ├── screens/          # Layar utama (TransactionsScreen, StatsScreen, AccountsScreen, SettingsScreen, TransactionFormScreen)
    ├── store/            # Zustand store (useFinanceStore.ts)
    ├── theme/
    │   └── tokens.ts     # Design tokens warna, tipografi, dan spacing dari DESIGN.md
    ├── types/
    │   └── finance.ts    # Interface & type definition TypeScript
    └── utils/
        ├── currency.ts   # Formatter & parser Rupiah (IDR)
        └── date.ts       # Helper tanggal (YYYY-MM-DD, epoch ms, nama bulan Indonesia)
```

---

## 4. Aturan Arsitektur & Kualitas Kode

1. **Offline-First & Zero Ads:** Jangan pernah menambahkan SDK iklan, analitik eksternal, atau panggilan API jaringan untuk operasi pencatatan keuangan.
2. **Integritas Transaksi & Saldo:**
   - Simpan nominal uang sebagai `INTEGER` atau `REAL` yang dibulatkan presisi dalam satuan Rupiah penuh.
   - Setiap penambahan, pengeditan, atau penghapusan transaksi wajib memperbarui saldo akun terkait di dalam satu blok `db.withTransactionAsync(...)`.
   - Untuk transaksi bertipe `transfer`, kurangi saldo `account_id` dan tambahkan nominal yang sama ke `to_account_id`.
3. **Skema Database `nalra.db`:**
   - `account_groups`: `id` (PK), `name`, `type` (`asset` | `liability`), `order_seq`, `external_uid` (UNIQUE).
   - `accounts`: `id` (PK), `group_id` (FK), `name`, `balance`, `initial_balance`, `currency`, `note`, `order_seq`, `is_archived`, `external_uid` (UNIQUE).
   - `categories`: `id` (PK), `parent_id` (FK nullable), `name`, `type` (`expense` | `income`), `icon`, `order_seq`, `is_deleted`, `external_uid` (UNIQUE).
   - `transactions`: `id` (PK), `external_uid` (TEXT UNIQUE nullable), `type` (`expense` | `income` | `transfer`), `account_id` (FK), `to_account_id` (FK nullable), `category_id` (FK nullable), `amount`, `title`, `note`, `mindful_tag` (`need` | `want` | null), `date_str` (`YYYY-MM-DD`), `timestamp` (INTEGER epoch ms), `created_at` (INTEGER).
4. **Kepatuhan Skill Impor:** Saat membuat atau memodifikasi fitur impor `.mmbak`, wajib membaca dan mengikuti aturan di `.agents/skills/mmbak-importer/SKILL.md`.
5. **Performa UI:** Gunakan `FlatList` atau `SectionList` untuk daftar transaksi, gunakan `fontVariant: ['tabular-nums']` pada semua teks nominal, dan hindari inline style yang berulang jika bisa memakai `StyleSheet.create`.

---

## 5. Aturan penamaan version

setiap melakukan update selalu perbaharui versionnya dan infokan ke saya versionnya versi berapa sekarang, lalu update apakah itu termasuk major, minor atau patch selalu gunakan aturan dibawah ini:
Aturan penamaan versi aplikasi yang paling umum digunakan adalah Semantic Versioning dengan format MAJOR.MINOR.PATCH. ⁠

MAJOR — bertambah saat ada perubahan besar yang tidak kompatibel dengan versi sebelumnya. ⁠
MINOR — bertambah saat ada fitur baru yang tetap backward-compatible. ⁠
PATCH — bertambah saat hanya ada perbaikan bug tanpa mengubah fitur

selalu beritahu deskripsi update untuk deskripsi saat release aplikasi nantinya
