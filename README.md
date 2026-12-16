# nalra

**Nalar di setiap arah uang.**  
Aplikasi pencatat keuangan pribadi yang tenang, bebas iklan, dan berjalan sepenuhnya di perangkat Anda.

---

## Unduh Aplikasi (Android APK)

Aplikasi Nalra tersedia gratis tanpa iklan dan bisa langsung dipasang di ponsel Android Anda:

1. Buka halaman **[Rilis Terbaru Nalra](https://github.com/OkaWiyana/nalra/releases/latest)**.
2. Unduh file **`.apk`** pada bagian **Assets**.
3. Buka file `.apk` di ponsel Anda lalu izinkan pemasangan aplikasi (*Install unknown apps*).

> **Pembaruan Berikutnya Lebih Praktis:** Setelah terpasang, Anda dapat memeriksa dan mengunduh pembaruan versi terbaru langsung dari menu **Pengaturan → Cek Pembaruan** di dalam aplikasi tanpa menghapus catatan keuangan Anda.

---

## Tentang Nalra

Banyak aplikasi keuangan justru membuat penggunanya lelah oleh iklan yang mengganggu, istilah akuntansi yang kaku, atau tampilan yang terlalu ramai.

**Nalra** (*Nalar* + *Arah*) lahir sebagai ruang yang lebih tenang dan manusiawi—layaknya buku catatan jurnal yang rapi dan lapang. Fokusnya sederhana: membantu Anda berhenti sejenak, melihat arus keluar-masuk dengan jernih, dan mengarahkan setiap rupiah secara sadar.

> *"Sadar arah setiap rupiah — uang punya arah."*

---

## Fokus Utama

- **Tenang & Membumi**  
  Menggunakan bahasa sehari-hari yang mudah dipahami pemula, tanpa iklan, dan tanpa tekanan angka yang menghakimi.
- **Cepat Saat Mencatat**  
  Form pencatatan dibuat ringkas tanpa perlu gulir panjang. Pilihan aset dan kategori muncul saat diketuk, lengkap dengan saran riwayat ketikan terakhir dan foto bukti nota.
- **Rapi Sesuai Kebutuhan**  
  Kategori tampil sederhana pada kategori utama, namun tetap memberi keleluasaan untuk mengaktifkan sub-kategori di masing-masing kategori bila diperlukan.
- **Privasi Penuh di Perangkat Anda**  
  Seluruh catatan keuangan tersimpan lokal di ponsel Anda tanpa perlu membuat akun atau bergantung pada server luar.

---

## Fitur Utama

- **Transaksi Harian, Kalender & Tahunan:** Catat pengeluaran, pemasukan, dan pindah saldo antar-aset; pantau ringkasan bulanan, kalender harian, serta rekap tahunan.
- **Statistik Arus Kas:** Filter periode harian, mingguan, bulanan, atau tahunan; filter per aset; cari catatan berdasarkan kata kunci; dan telusuri rincian tiap kategori.
- **Aset & Kantong:** Kelola tunai, rekening bank, e-wallet, tabungan, investasi, hingga pinjaman dalam satu ringkasan Aset Bersih, serta ketuk tiap aset untuk melihat laporan harian, mingguan, bulanan, hingga tahunan lengkap dengan grafik arus uang dan rincian kategorinya.
- **Kategori & Ikon Fleksibel:** Tambah atau ubah kategori sesuka hati, aktifkan sub-kategori per kategori jika perlu, dan cari ikon dengan mudah.
- **Tema Terang & Gelap Otomatis:** Secara bawaan mengikuti tema perangkat Anda, atau bisa dipilih manual antara mode Terang dan Gelap di menu Pengaturan.
- **Pindah Data & Cadangan Mandiri:** Dukung impor riwayat backup `.mmbak` dari Realbyte Money Manager tanpa duplikasi, serta ekspor cadangan data dan laporan CSV kapan saja.

---

## Menjalankan Proyek (Pengembang)

Dibangun menggunakan **React Native (Expo)**, **TypeScript**, **SQLite lokal (`expo-sqlite`)**, dan **Zustand**.

```bash
# 1. Instal dependensi
npm install

# 2. Jalankan aplikasi
npm start

# 3. Cek tipe TypeScript
npx tsc --noEmit
```

Dokumen pendukung proyek: [PRD.md](./PRD.md) • [DESIGN.md](./DESIGN.md) • [AGENTS.md](./AGENTS.md) • [LICENSE](./LICENSE)
