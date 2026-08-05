# 📊 My Investment Tracker Syariah

Aplikasi web untuk mencatat arus kas investasi saham syariah secara lokal, lengkap dengan laporan keuangan, performa saham DES (Daftar Efek Syariah), dan analisis portofolio berbasis AI. Dibangun dengan **Next.js 14+**, **TypeScript**, **Tailwind CSS**, dan **Dexie.js** (IndexedDB) agar data tetap aman di perangkat Anda.

---

## ✨ Fitur Utama

### 📈 Manajemen Transaksi
- Catat transaksi **Beli**, **Jual**, dan **Dividen** saham.
- Perhitungan otomatis total dana keluar/masuk termasuk biaya (fee).
- Autocomplete kode saham berdasarkan riwayat transaksi.
- Hapus transaksi dengan konfirmasi.

### 📊 Dashboard Interaktif
- Ringkasan: Saldo Kas, Total Investasi, Total Dividen, Total Fee, dan Saham Aktif.
- Portofolio saham: jumlah lembar, harga rata‑rata, nilai buku, dan alokasi (%).
- Nilai pasar portofolio terkini (harga dari Yahoo Finance via API proxy).
- Tampilan unrealized gain/loss dan persentase.

### 💰 Kelola Kas (RDN)
- Catat setoran dan penarikan uang ke RDN Syariah.
- Riwayat kas lengkap dengan filter tipe (Setoran, Penarikan, Pembelian, Penjualan, Dividen).
- Sorting dan filter per saham.
- Perbaikan saldo otomatis jika input mundur (recalculate).

### 📋 Laporan Keuangan Lengkap
- **Neraca** – posisi aset, liabilitas, dan ekuitas.
- **Laporan Laba Rugi** – pendapatan dividen, keuntungan realisasi, beban fee, laba bersih.
- **Arus Kas** – setoran, penjualan, dividen, pembelian, penarikan, saldo awal & akhir.
- Filter periode & pilih tahun.
- Kesimpulan otomatis tentang kesehatan investasi.

### 🕌 Performa Saham Syariah
- Daftar saham dalam Daftar Efek Syariah (DES) yang dapat diperbarui.
- Harga pasar terkini, perubahan harga (Rp & %).
- Indikator jika saham dimiliki di portofolio Anda.

### 🔍 Analisis AI (Opsional)
- Kirim data portofolio ke OpenAI (GPT‑4o‑mini) untuk mendapatkan analisis menyeluruh.
- Skor kesehatan portofolio, rekomendasi alokasi aset, saran strategi, dan peringatan.
- Semua hasil disimpan dan dapat ditinjau ulang.

### 📥 Ekspor & Impor Data
- Ekspor seluruh data ke file JSON (backup).
- Impor data dari file JSON (restore).
- Backup otomatis ke `localStorage` untuk mencegah kehilangan data.

### 🌙 Dark Mode
- Dukungan penuh dark mode mengikuti preferensi sistem (atau toggle manual).

---

## 🛠️ Teknologi

| Kategori          | Teknologi                                 |
| ----------------- | ----------------------------------------- |
| Framework         | Next.js 14 (App Router)                   |
| Bahasa            | TypeScript                                |
| Styling           | Tailwind CSS                              |
| Database Lokal    | Dexie.js (IndexedDB wrapper)              |
| Notifikasi        | react-hot-toast                           |
| API Harga Saham   | Yahoo Finance (via server proxy)          |
| Analisis AI       | OpenAI API (gpt-4o-mini)                  |
| Deployment        | Vercel / Netlify                          |

---

## 🚀 Instalasi & Menjalankan

### 1. Clone repositori
```bash
git clone https://github.com/username/my-investment-tracker.git
cd my-investment-tracker