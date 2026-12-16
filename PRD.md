# Product Requirements Document (PRD) — Nalra

## 1. Ringkasan Produk

- **Nama Aplikasi:** Nalra (berakar dari kata _Nalar_ + _Arah_ — kesadaran, logika jernih, kendali, dan tujuan).
- **Tagline Brand:**
  - Utama: *"Nalar di setiap arah uang."*
  - Alternatif membumi: *"Sadar arah setiap rupiah."*
  - Ringkas / Splash screen: *"Uang punya arah."*
- **Tone of Voice (Gaya Bahasa UI):** Tenang, objektif, hangat, dan tidak menghakimi (_non-judgmental_). Menghindari istilah akuntansi kaku (debit, kredit, neraca, likuiditas) serta bahasa gaul berlebihan; mengutamakan kata membumi seperti *Arus*, *Kantong/Aset*, *Kebutuhan*, *Keinginan*, dan *Tilik*.
- **Platform:** Android & iOS (Mobile App berbasis React Native + Expo).
- **Arsitektur Data:** 100% _Offline-First_ menggunakan database lokal SQLite (`nalra.db`), tanpa iklan, tanpa pelacak pihak ketiga, dan tanpa ketergantungan server/cloud wajib.
- **Latar Belakang & Tujuan:** Melatih kebiasaan berhenti sejenak dan mengarahkan setiap rupiah secara sadar dalam ruang jurnal finansial yang tenang—sekaligus menggantikan aplikasi pencatat keuangan beriklan dengan dukungan migrasi penuh dari file backup `.mmbak`.

---

## 2. Target Pengguna & Persona Utama

- **Pengguna Utama:** Individu/profesional di Indonesia (mata uang default `IDR` / Rupiah) yang rutin mencatat arus kas harian dari berbagai sumber dana (Tunai, Rekening Bank, E-Wallet, Tabungan, Investasi, dan Pinjaman/Utang) serta membutuhkan ringkasan harian, bulanan, dan tahunan yang jelas.
- **Kebutuhan Kunci:**
  1. Input transaksi baru dengan form minimalis dan cepat (nominal, selector Aset & Kategori dalam _bottom sheet_, plus saran teks dari riwayat).
  2. Tampilan bersih tanpa dibanjiri puluhan sub-kategori atau pilihan panjang saat mencatat maupun memfilter.
  3. Pemisahan saldo yang akurat antar-dompet dan kelompok aset hingga presisi 2 angka desimal (sen).
  4. Impor seluruh riwayat transaksi, aset, dan kategori dari file `.mmbak` Realbyte tanpa kehilangan data atau duplikasi.
  5. Backup mandiri (ekspor `.db` dan `.csv`) ke penyimpanan perangkat.

---

## 3. Ruang Lingkup Fitur

### F-01: Pencatatan & Manajemen Transaksi

- Mendukung 3 tipe transaksi utama:
  - **Pengeluaran (`expense`):** Mengurangi saldo aset sumber.
  - **Pemasukan (`income`):** Menambah saldo aset tujuan.
  - **Pindah Saldo / Transfer (`transfer`):** Memindahkan saldo dari `account_id` ke `to_account_id` tanpa memengaruhi total aset bersih maupun laporan pemasukan/pengeluaran bulanan.
- **Form Input Minimalis:**
  - Input nominal `IDR` (`decimal-pad`) dengan titik pemisah ribuan otomatis serta dukungan desimal/sen (`,` hingga 2 digit).
  - **Selector Card & Bottom Sheet:** Pilihan **Sumber Dana (Aset)** (dikelompokkan per jenis aset) dan **Kategori** hanya muncul di dalam _bottom sheet_ saat diketuk agar form utama tetap ringkas dan bebas scroll panjang.
  - **Saran Riwayat (*Autocomplete*):** Chip saran otomatis di bawah **Judul / Keterangan** dan **Catatan** dari entri yang pernah diketik sebelumnya sehingga cukup 1 ketukan untuk mengisi ulang transaksi rutin.
  - Lampiran **Bukti Nota / Foto** dari galeri atau kamera (`receipt_uri`) dan tag opsional (`Kebutuhan` vs `Keinginan`).
- Operasi penuh: Tambah, Edit, Hapus (pembaruan saldo otomatis secara transaksional), Pencarian kata kunci (`judul`, `catatan`, `kategori`, `aset`), dan Filter catatan berdasarkan jenis transaksi, aset, serta **Kategori Utama**, lengkap dengan ringkasan total hasil filter.

### F-02: Tampilan Harian, Kalender & Tahunan

- **Tab Harian:** Navigasi periode bulanan (`< Desember 2026 >`) dengan ringkasan **Uang Masuk**, **Uang Keluar**, dan **Selisih** di bagian atas, serta daftar transaksi per tanggal dan subtotal harian.
- **Tab Kalender:** Grid kalender bulanan dengan ringkasan arus masuk/keluar ringkas di tiap tanggal dan rincian transaksi untuk tanggal terpilih.
- **Tab Tahunan:** Ringkasan tahunan (`< 2026 >`) berisi total pemasukan, pengeluaran, selisih, rata-rata pengeluaran bulanan, rasio tabungan, serta daftar per bulan lengkap dengan rincian mingguan.

### F-03: Manajemen Aset & Kategori

- **Aset & Saldo:**
  - Pengelompokan aset: `Tunai`, `Bank`, `E-Wallet`, `Tabungan`, `Kartu`, `Investasi`, dan `Pinjaman`.
  - Header ringkasan kekayaan: **Aset Bersih**, **Total Aset**, dan **Total Utang**.
  - Kolom **Catatan Aset** opsional untuk menyimpan keterangan tambahan dompet (mis. nomor rekening, fungsi dompet, cabang bank, atau jatuh tempo kartu).
  - **Detail & Laporan Aset (`AccountDetail`):** Ketuk aset untuk melihat saldo terkini, filter periode **Harian**, **Mingguan**, **Bulanan**, dan **Tahunan**, ringkasan uang masuk/keluar/selisih (termasuk pindah saldo masuk & keluar), grafik tren arus uang (`BarChart`), grafik distribusi kategori (`PieChart`), serta daftar riwayat transaksi aset tersebut.
  - Tambah, ubah, sesuaikan saldo, arsipkan/pulihkan aset, dan hapus permanen.
- **Kelola Kategori & Mode Sub-kategori Per-Kategori (On/Off):**
  - Daftar utama **Kelola Kategori** menampilkan **Kategori Utama** saja agar tetap ringkas.
  - Sakelar **Aktifkan Sub-kategori** tersedia di dalam **masing-masing kategori** (default nonaktif):
    - **Nonaktif:** Kategori tampil tunggal & ringkas; transaksi lama di bawahnya otomatis terangkum di kategori utama.
    - **Aktif:** Pengguna dapat mengelola sub-kategori khusus di dalam kategori tersebut serta memilihnya saat mencatat transaksi dan melihat rinciannya di statistik.
  - Bebas tambah, edit nama, hapus kategori, dan pilih ikon lewat pencarian ikon (bahasa Indonesia/Inggris).

### F-04: Statistik & Analisis Arus Kas

- Filter periode fleksibel: **Harian**, **Mingguan**, **Bulanan**, dan **Tahunan**.
- Filter per **Aset** (`Semua Aset` atau aset spesifik), toggle **Pengeluaran** vs **Pemasukan**, serta **Pencarian Kata Kunci** langsung di Statistik (mis. mencari `"bayar kos"` untuk melihat grafik & total khusus kata kunci tersebut).
- Visualisasi **Donut Chart** interaktif, insight kategori terbesar (*"Paling boros di..."* / *"Pemasukan terbesar dari..."*), daftar peringkat dengan _progress bar_, dan _drill-down_ ke daftar transaksi per kategori.

### F-05: Impor Backup Realbyte (`.mmbak`)

- Memilih file `.mmbak` melalui _system file picker_ (`expo-document-picker`) dan memigrasikan `ASSETGROUP`, `ASSETS` (termasuk catatan aset `ZDATA`), `ZCATEGORY` (induk & sub-kategori dengan pemetaan ikon bersih), dan `INOUTCOME` (termasuk nominal sen/desimal secara presisi) ke `nalra.db`.
- Pencegahan duplikasi otomatis (_idempotent import_) menggunakan `external_uid` sehingga file backup yang sama aman diimpor ulang.
- Menampilkan modal ringkasan hasil migrasi.

### F-06: Backup Mandiri & Pengaturan

- **Tema Tampilan (`Ikuti Sistem` | `Terang` | `Gelap`):** Default mengikuti pengaturan tampilan sistem perangkat (`system`) dan dapat diubah manual di Pengaturan serta ikut tersimpan dalam cadangan `.nalra`.
- **Cek Pembaruan Aplikasi (`UpdateModal`):** Pengecekan rilis APK terbaru melalui GitHub Releases secara otomatis saat aplikasi dibuka (maksimal 1x per 12 jam, melewati diam-diam saat offline) dan manual dari menu Pengaturan, lengkap dengan tampilan catatan rilis, unduhan APK di dalam aplikasi, serta peluncuran installer Android.
- **Pop-up Dialog Konsisten (`NalraDialogModal`):** Seluruh dialog konfirmasi, peringatan, dan notifikasi memakai komponen pop-up custom sesuai desain & tema Nalra.
- **Kelola Kategori & Ikon:** Akses cepat ke pengaturan kategori utama dan sub-kategori.
- **Simpan Cadangan Data (`.db`):** Ekspor `nalra.db` melalui menu _Share_ perangkat.
- **Ekspor ke Excel / CSV:** Ekspor riwayat transaksi dalam format `.csv` (UTF-8 BOM).
- **Reset Data:** Menghapus seluruh data lokal setelah konfirmasi ganda.

---

## 4. Kebutuhan Non-Fungsional

- **Performa:** Waktu buka aplikasi (_cold start_) < 1,5 detik; rendering daftar ribuan transaksi historis tetap mulus menggunakan `FlatList` / `SectionList` teroptimasi.
- **Integritas Data:** Setiap mutasi saldo dan transaksi wajib dibungkus dalam transaksi SQLite (`withTransactionAsync`) dengan presisi 2 desimal agar tidak pernah terjadi selisih antara riwayat transaksi dan saldo aset.
- **Privasi:** Nol izin akses internet yang diwajibkan untuk fitur inti; seluruh data finansial hanya tersimpan di perangkat pengguna.
