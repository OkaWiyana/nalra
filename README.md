# nalra

**Nalar di setiap arah uang.**  
Aplikasi pencatat keuangan pribadi *offline-first* yang tenang, bebas iklan, dan berjalan sepenuhnya di perangkat Anda.

![Versi](https://img.shields.io/badge/versi-v1.8.5-2B463C?style=flat-square)
![Platform](https://img.shields.io/badge/platform-Android%20%7C%20Expo-D69148?style=flat-square)
![Offline](https://img.shields.io/badge/penyimpanan-100%25%20offline-2E7D5B?style=flat-square)

---

## Unduh Aplikasi (Android APK)

Nalra tersedia gratis tanpa iklan dan bisa langsung dipasang di ponsel Android Anda:

1. Buka halaman **[Rilis Terbaru Nalra](https://github.com/OkaWiyana/nalra/releases/latest)**.
2. Unduh file **`.apk`** pada bagian **Assets**.
3. Buka file `.apk` di ponsel lalu izinkan pemasangan aplikasi (*Install unknown apps*). Jika muncul peringatan Google Play Protect karena APK diinstal di luar Play Store, pilih **Detail lainnya → Tetap instal**.

> **Pembaruan Berikutnya Lebih Praktis:** Setelah terpasang, Anda dapat memeriksa dan mengunduh pembaruan langsung dari menu **Pengaturan → Cek Pembaruan** tanpa menghapus catatan keuangan Anda.

---

## Tentang Nalra

Banyak aplikasi keuangan justru membuat penggunanya lelah oleh iklan yang mengganggu, istilah akuntansi yang kaku, atau tampilan yang terlalu ramai.

**Nalra** (*Nalar* + *Arah*) lahir sebagai ruang yang lebih tenang dan manusiawi—layaknya buku catatan jurnal yang rapi dan lapang. Fokusnya sederhana: membantu Anda berhenti sejenak, melihat arus keluar-masuk dengan jernih, dan mengarahkan setiap rupiah secara sadar.

> *"Sadar arah setiap rupiah — uang punya arah."*

---

## Fitur Utama

- **Transaksi Harian, Kalender & Tahunan**  
  Catat pengeluaran, pemasukan, dan pindah saldo antar-aset; lengkapi filter, pencarian catatan, tampilan kalender harian, serta **Rekap Tutup Buku Tahunan** yang dapat dicetak atau dibagikan sebagai **PDF**.
- **Catat Cepat & Kalkulator Bawaan**  
  Form ringkas dengan dukungan format Rupiah dua digit desimal (`,00`), tombol **Kalkulator Cepat** (`+ − × ÷`, koma desimal, pintasan `00` / `000`), lampiran **multi-foto bukti nota**, saran ketikan terbaru, serta validasi yang langsung mengarahkan ke kolom wajib yang belum terisi.
- **Statistik Arus Kas**  
  Filter periode harian, mingguan, bulanan, atau tahunan; filter per aset; pencarian kata kunci; grafik donat & rincian kategori yang bisa diketuk untuk melihat daftar transaksinya; serta sinkronisasi bulan otomatis dengan layar Transaksi.
- **Nalra Wrapped (Kilas Balik Tahunan)**  
  Rekap interaktif 7 slide bergaya story yang menampilkan arus kas tahunan, Top 3 pengeluaran, ritme bulanan, kebiasaan belanja, dan persona keuangan Anda. Dilengkapi mode **Sembunyikan Nominal** dan ekspor **gambar PNG 1080×1920** siap dibagikan ke Instagram / WhatsApp Story.
- **Aset & Jenis Aset Fleksibel**  
  Kelola Tunai, Bank, E-Wallet, Tabungan, Investasi, Piutang, hingga Pinjaman dalam satu ringkasan **Aset Bersih**. Tambahkan atau ubah **Jenis Aset** sesuka hati, tinjau laporan arus uang per aset, dan gunakan fitur **Arsipkan** untuk menutup aset lama tanpa menghapus riwayat laporan tahunan.
- **Kategori & Ikon Fleksibel**  
  Bebas tambah, ubah nama, dan hapus kategori pengeluaran/pemasukan; aktifkan sub-kategori hanya pada kategori yang membutuhkannya; dan cari ratusan ikon garis Lucide dengan cepat.
- **Pengingat Catat Harian Pintar**  
  Notifikasi lokal 100% offline dengan jam pengingat yang bisa diatur dan tombol uji notifikasi. Pengingat otomatis dilewati jika Anda sudah mencatat transaksi pada hari tersebut.
- **Cadangan Mandiri & Migrasi Data**  
  - Ekspor & pulihkan cadangan lengkap **`.nalra`** (termasuk foto bukti nota) dengan opsi **Pulihkan Penuh** atau **Gabung Tanpa Duplikasi**.
  - Ekspor riwayat transaksi ke **Excel / CSV**.
  - **Impor dari Realbyte Money Manager (`.mmbak`)** tanpa duplikasi.
  - **Impor dari Money+ (`.MoneyPlusPack`)** lengkap dengan pembersihan awalan `basedata.` dan rekonsiliasi saldo akhir.
- **Tema Terang & Gelap Otomatis**  
  Mengikuti tema perangkat secara bawaan, atau dapat diatur manual antara mode Terang dan Gelap di menu Pengaturan.
- **100% Offline & Tanpa Iklan**  
  Seluruh data keuangan disimpan lokal di perangkat (`nalra.db`) tanpa akun, tanpa server eksternal, dan tanpa iklan.

---

## Menjalankan Proyek (Pengembang)

Dibangun menggunakan:
- **React Native 0.88** + **Expo SDK 58** (**TypeScript `strict: true`**)
- **Database Lokal:** `expo-sqlite` (API asinkron modern)
- **State Management:** `zustand`
- **Visualisasi & Media:** `react-native-gifted-charts`, `react-native-svg`, `react-native-view-shot`, `expo-print`, `expo-image-picker`
- **File, Arsip & Notifikasi:** `expo-file-system`, `expo-document-picker`, `expo-sharing`, `fflate`, `expo-notifications`
- **Ikon:** `lucide-react-native`

```bash
# 1. Instal dependensi
npm install

# 2. Jalankan server pengembangan Expo
npm start

# 3. Verifikasi tipe TypeScript
npx tsc --noEmit
```

Dokumen pendukung proyek: [PRD.md](./PRD.md) • [DESIGN.md](./DESIGN.md) • [LICENSE](./LICENSE)

---

## Copyright & Pengembang

© 2026 **OkaWiyana** (`com.iglowdev.nalra`). All rights reserved.  
Dikembangkan oleh **[OkaWiyana](https://github.com/OkaWiyana)** — dibuat untuk membantu pencatatan keuangan pribadi yang lebih jernih, mandiri, dan bebas gangguan.
