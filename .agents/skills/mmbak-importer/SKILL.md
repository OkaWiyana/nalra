---
name: mmbak-importer
description: Spesifikasi teknis dan pipeline migrasi data dari file backup Realbyte Money Manager (.mmbak / SQLite 3) ke database lokal aplikasi Nalra (nalra.db). Gunakan skill ini saat membangun, menguji, atau memperbaiki fitur impor .mmbak.
---

# Realbyte `.mmbak` to Nalra Migration Skill

## 1. Karakteristik File `.mmbak`
- File `.mmbak` hasil ekspor Realbyte Money Manager adalah file database **SQLite 3** murni (`SQLite format 3`) yang hanya menggunakan ekstensi `.mmbak`.
- `expo-sqlite` tidak dapat membuka URI eksternal dari `content://` secara langsung. File wajib disalin terlebih dahulu ke `FileSystem.cacheDirectory` dengan nama sementara (misal `realbyte_import_temp.db`), dibuka sebagai database SQLite read-only/lokal, diproses, lalu dihapus di blok `finally`.

---

## 2. Skema Tabel Sumber di dalam `.mmbak`

### A. `ASSETGROUP` (Grup Akun)
- Kolom penting: `uid` (TEXT), `ACC_GROUP_NAME` (TEXT), `TYPE` (INTEGER), `ORDERSEQ` (INTEGER), `IS_DEL` (INTEGER).
- Filter wajib: `WHERE IFNULL(IS_DEL, 0) = 0`.
- Mapping tipe grup: `TYPE = 5` (Pinjaman) atau `TYPE = 9` (Rekening minus) dipetakan ke `liability`; tipe lainnya (`Bank`, `Tunai`, `Tabungan`, `Kartu`, `Investasi`, `Lainnya`) dipetakan ke `asset`.

### B. `ASSETS` (Dompet / Rekening)
- Kolom penting: `uid` (TEXT), `NIC_NAME` (TEXT), `groupUid` (TEXT -> `ASSETGROUP.uid`), `currencyUid` (TEXT), `ZDATA` (TEXT/catatan), `ORDERSEQ` (INTEGER).
- Catatan penting: Tabel `ASSETS` tidak menyimpan kolom saldo akhir secara langsung. Saldo akhir setiap akun dihitung dari akumulasi seluruh transaksi valid pada tabel `INOUTCOME` (termasuk entri awal `"Selisih saldo"` yang dicatat Realbyte sebagai transaksi).

### C. `ZCATEGORY` (Kategori & Sub-kategori)
- Kolom penting: `uid` (TEXT — bisa berupa string angka seperti `'6'` maupun UUID seperti `'db195fb8-...'`), `NAME` (TEXT), `pUid` (TEXT), `TYPE` (INTEGER), `ORDERSEQ` (INTEGER), `C_IS_DEL` (INTEGER).
- Filter wajib: `WHERE IFNULL(C_IS_DEL, 0) = 0`.
- Mapping `TYPE`:
  - `0` -> `'income'` (Pemasukan)
  - `1` -> `'expense'` (Pengeluaran)
- Relasi Hirarki (`pUid`):
  - Jika `pUid IS NULL OR pUid = '' OR pUid = '0'`, maka kategori tersebut adalah **Kategori Induk** (`parent_id = NULL`).
  - Jika `pUid` berisi nilai lain, maka kategori tersebut adalah **Sub-kategori** yang merujuk ke `ZCATEGORY.uid` induknya.
  - **Urutan Insert Wajib:** Insert semua kategori induk terlebih dahulu sambil menyimpan `Map<oldUid, newCategoryId>`, baru kemudian insert sub-kategori agar `parent_id` selalu terisi valid.

### D. `INOUTCOME` (Riwayat Transaksi)
- Kolom penting:
  - `uid` (TEXT): ID unik baris transaksi.
  - `assetUid` (TEXT): Akun sumber (`ASSETS.uid`).
  - `toAssetUid` (TEXT): Akun tujuan (terisi pada transaksi transfer).
  - `ctgUid` (TEXT): Relasi ke `ZCATEGORY.uid` (bisa berisi `'-4'` untuk penyesuaian saldo sistem).
  - `DO_TYPE` (TEXT / INTEGER): Kode tipe operasi transaksi.
  - `ZCONTENT` (TEXT): Judul transaksi.
  - `ZDATA` (TEXT): Catatan tambahan.
  - `ZMONEY` (TEXT / REAL) & `AMOUNT_ACCOUNT` (REAL): Nominal transaksi.
  - `WDATE` (TEXT): Tanggal format `YYYY-MM-DD`.
  - `ZDATE` (INTEGER / TEXT): Timestamp epoch milidetik.
  - `txUidTrans` (TEXT): Pasangan ID penghubung untuk transaksi transfer.
  - `IS_DEL` (INTEGER): Status hapus (`0` = aktif, `1` = dihapus).
- Filter wajib: `WHERE IFNULL(IS_DEL, 0) = 0`.

### E. `PHOTO`
- Hanya menyimpan path lokal file di perangkat lama (`/storage/emulated/0/...`), bukan data biner gambar. Abaikan tabel ini saat migrasi.

---

## 3. Aturan Mapping `DO_TYPE` & Deduplikasi Transfer

Realbyte menyimpan satu kali aksi **Transfer** sebagai **dua baris terpisah** di `INOUTCOME` yang dihubungkan oleh kolom `txUidTrans` yang sama:
- Baris dengan `DO_TYPE = '3'` adalah sisi keluar (*Transfer Out*: `assetUid` = sumber, `toAssetUid` = tujuan).
- Baris dengan `DO_TYPE = '4'` adalah sisi masuk (*Transfer In*: `assetUid` = tujuan, `toAssetUid` = sumber).

Gunakan aturan mapping berikut saat memproses setiap baris `INOUTCOME`:

```typescript
// Normalisasi DO_TYPE ke string
const doType = String(row.DO_TYPE ?? '').trim();

if (doType === '4') {
  // SKIP: Transfer In adalah duplikat pasangan dari DO_TYPE = '3' (Transfer Out)
  continue;
}

if (doType === '3') {
  // TRANSFER TUNGGAL:
  // type = 'transfer'
  // account_id = assetMap.get(row.assetUid)
  // to_account_id = assetMap.get(row.toAssetUid)
  // external_uid = row.txUidTrans || row.uid (mencegah duplikasi)
} else if (doType === '0') {
  // PEMASUKAN (termasuk 'Selisih saldo' positif saat ctgUid === '-4'):
  // type = 'income'
  // account_id = assetMap.get(row.assetUid)
  // category_id = row.ctgUid === '-4' ? null : (categoryMap.get(row.ctgUid) ?? null)
  // external_uid = row.uid
} else if (doType === '1' || doType === '7' || doType === '-4') {
  // PENGELUARAN (termasuk 'Selisih saldo' negatif saat DO_TYPE === '7' atau '-4'):
  // type = 'expense'
  // account_id = assetMap.get(row.assetUid)
  // category_id = row.ctgUid === '-4' ? null : (categoryMap.get(row.ctgUid) ?? null)
  // external_uid = row.uid
}
```

### Parsing Nominal & Tanggal
- **Nominal (`amount`):** Ambil `Number(row.AMOUNT_ACCOUNT ?? row.ZMONEY ?? 0)`, gunakan `Math.round(Math.abs(val))` agar selalu bilangan bulat positif dalam Rupiah.
- **Tanggal (`date_str` & `timestamp`):**
  - Gunakan `row.WDATE` (`YYYY-MM-DD`) jika valid; jika kosong, konversi `Number(row.ZDATE)` ke format `YYYY-MM-DD`.
  - Gunakan `Number(row.ZDATE)` untuk `timestamp` (epoch ms); jika tidak valid, konversi `Date.parse(date_str)`.

---

## 4. Pipeline Eksekusi Migrasi (Atomic & Idempotent)

1. **Validasi Header File:** Pastikan file yang dipilih dapat dibuka oleh `SQLite.openDatabaseAsync` dan memiliki tabel `INOUTCOME` serta `ASSETS`. Jika tidak, lempar pesan error yang jelas (*"File bukan backup Realbyte Money Manager yang valid"*).
2. **Transaksi Tunggal (`withTransactionAsync`):** Jalankan seluruh proses insert ke `nalra.db` di dalam satu transaksi database.
3. **Urutan Eksekusi & Lookup Map:**
   - **Langkah 1 (`ASSETGROUP`):** Insert/lookup berdasarkan `external_uid = group.uid`, simpan `groupMap: Map<string, number>`.
   - **Langkah 2 (`ASSETS`):** Insert/lookup berdasarkan `external_uid = asset.uid` dengan `balance = 0` terlebih dahulu, simpan `assetMap: Map<string, number>`.
   - **Langkah 3 (`ZCATEGORY` Induk):** Filter `pUid` kosong/`'0'`, insert/lookup berdasarkan `external_uid = cat.uid`, simpan `categoryMap: Map<string, number>`.
   - **Langkah 4 (`ZCATEGORY` Anak):** Filter `pUid` non-zero, resolve `parent_id = categoryMap.get(cat.pUid) ?? null`, insert/lookup berdasarkan `external_uid = cat.uid`, update `categoryMap`.
   - **Langkah 5 (`INOUTCOME`):** Cek apakah `external_uid` sudah ada di `transactions` (`INSERT OR IGNORE`). Jika baris baru berhasil di-insert:
     - Jika `type === 'income'`, tambahkan `amount` ke `accounts.balance` milik `account_id`.
     - Jika `type === 'expense'`, kurangi `amount` dari `accounts.balance` milik `account_id`.
     - Jika `type === 'transfer'`, kurangi `amount` dari `account_id` dan tambahkan `amount` ke `to_account_id`.
4. **Cleanup:** Hapus file sementara di `cacheDirectory` menggunakan `FileSystem.deleteAsync(tempUri, { idempotent: true })` di dalam blok `finally`.
5. **Return Statistik Impor:** Kembalikan objek ringkasan `{ groupsImported, accountsImported, categoriesImported, transactionsImported, transactionsSkipped }` untuk ditampilkan di modal ringkasan UI.