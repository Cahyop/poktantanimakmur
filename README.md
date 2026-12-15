# Poktantanimakmur

Buat aplikasi web responsif bernama **CombiLedger**, yaitu sistem pencatatan dan pengelolaan laporan keuangan pekerjaan Combi.

Buat aplikasi yang benar-benar berfungsi, bukan sekadar desain UI atau prototype statis.

### 1. Teknologi dan batasan
- Gunakan React + Vite.
- Gunakan Tailwind CSS.
- Gunakan Lovable Cloud untuk menyimpan data ledger dan snapshot laporan yang dipublikasikan.
- Dashboard, Periode & Laporan, Konsolidasi, dan pratinjau Export dapat dilihat publik tanpa login, tetapi tidak dapat mengubah data.
- Hanya akun admin yang dibuat secara manual yang dapat login dan mengelola data; pendaftaran publik harus dinonaktifkan.
- Data sumber admin tetap privat. Hanya data yang dipublikasikan pada snapshot publik yang dapat dibaca pengunjung.
- Impor data LocalStorage lama pada login pertama tanpa menghapus atau menimpa nilai aslinya; simpan cache lokal terpisah per pengguna.
- Pastikan data tetap tersimpan setelah browser ditutup dan dibuka kembali.
- Gunakan Bahasa Indonesia.
- Desain modern, profesional, bersih, dan mobile-first.
- Jangan menambahkan fitur di luar kebutuhan utama.

### 2. Struktur aplikasi

Buat menu:
1. Dashboard
2. Periode Laporan
3. Laporan Pekerjaan
4. Konsolidasi
5. Pengeluaran Gabungan
6. Export Laporan

### 3. Periode laporan
Pengguna dapat membuat periode berdasarkan bulan dan tahun, misalnya:
- Maret 2026
- April 2026
- Juli 2026

Setiap periode memiliki laporan pekerjaan dan pengeluaran gabungan masing-masing. Data antarperiode harus terpisah.

### 4. Laporan pekerjaan
Dalam satu periode, pengguna dapat membuat beberapa laporan pekerjaan, misalnya:
- Hasil Combi
- Hasil Combi Luar Daerah

Setiap laporan pekerjaan memiliki:
- Nama laporan
- Persentase Helper
- Persentase Perawatan
- Daftar pemasukan
- Daftar biaya operasional

Setiap transaksi dapat ditambah, diedit, dan dihapus.

### 5. Aturan perhitungan keuangan

Gunakan rumus berikut secara konsisten:

Gross = Total seluruh pemasukan.

Biaya Operasional = Total seluruh pengeluaran operasional dalam laporan tersebut.

Helper = Persentase Helper × Gross.

After = Gross − Biaya Operasional − Helper.

Perawatan = Persentase Perawatan × After.

Saldo Akhir Laporan = After − Perawatan.

PENTING:
- Helper dihitung berdasarkan Gross, bukan After.
- Perawatan dihitung berdasarkan After.
- Jangan membatasi nilai After menjadi nol. Jika hasilnya negatif, tampilkan nilai negatif sesuai perhitungan.
- Semua perhitungan harus otomatis diperbarui ketika transaksi atau persentase berubah.

### 6. Konsolidasi
Dalam setiap periode, buat halaman konsolidasi yang mengambil saldo akhir dari seluruh laporan pekerjaan pada periode tersebut.

Contoh:
- Saldo akhir Hasil Combi
- Saldo akhir Hasil Combi Luar Daerah

Saldo Gabungan = Penjumlahan seluruh saldo akhir laporan pekerjaan.

Jangan menghitung ulang Helper atau Perawatan pada halaman konsolidasi. Gunakan saldo akhir masing-masing laporan sebagai sumber data.

### 7. Pengeluaran gabungan
Setelah saldo gabungan diperoleh, pengguna dapat mencatat biaya tambahan di luar laporan pekerjaan.

Setiap pengeluaran memiliki:
- Tanggal
- Nama atau keterangan pengeluaran
- Nominal

Pengeluaran ini tidak boleh mengubah perhitungan laporan pekerjaan sebelumnya.

Rumus:
Saldo Akhir Keseluruhan = Saldo Gabungan − Total Pengeluaran Gabungan.

### 8. Dashboard
Tampilkan ringkasan periode terpilih:
- Total Gross
- Total biaya operasional
- Total Helper
- Total Perawatan
- Saldo Gabungan
- Total Pengeluaran Gabungan
- Saldo Akhir Keseluruhan

Tampilkan juga rincian saldo akhir setiap laporan pekerjaan.

### 9. Export laporan
Sediakan dua fitur:

- Fitur cetak/PDF dan CSV tersedia untuk admin. Pengunjung publik hanya dapat melihat pratinjau tanpa tombol export.

A. Export PDF:
- Gunakan tampilan cetak yang rapi dan profesional.
- Bisa menggunakan browser Print / Save as PDF.
- Tampilkan identitas periode, rincian masing-masing laporan, konsolidasi, pengeluaran gabungan, dan saldo akhir keseluruhan.

B. Export Excel:
- Sediakan export CSV yang dapat dibuka di Microsoft Excel.
- Sertakan rincian transaksi dan rekapitulasi perhitungan.

### 10. Desain UI
Gunakan desain dashboard keuangan modern:
- Sidebar pada desktop.
- Navigasi yang nyaman pada HP.
- Kartu ringkasan keuangan.
- Tabel transaksi yang mudah dibaca.
- Tombol tambah, edit, hapus yang jelas.
- Format Rupiah (Rp) dengan pemisah ribuan.
- Warna profesional: navy, putih, dan biru.
- Pastikan tidak ada elemen yang terpotong pada layar HP.

### 11. Validasi dan kualitas
- Semua tombol harus berfungsi.
- Form tidak boleh menerima nominal negatif untuk transaksi pemasukan dan pengeluaran.
- Berikan konfirmasi sebelum menghapus data.
- Pastikan pergantian periode tidak mencampur data.
- Pastikan perubahan transaksi langsung memperbarui seluruh perhitungan terkait.
- Buat kode yang rapi dan mudah dikembangkan.

### 12. Data awal untuk pengujian
Buat dua periode kosong:
- Maret 2026
- Juli 2026

Jangan mengisi transaksi atau nominal contoh secara otomatis. Pengguna akan memasukkan data sendiri.

### Instruksi pengerjaan
Bangun seluruh aplikasi sesuai spesifikasi di atas dalam satu implementasi. Jangan berhenti pada wireframe atau halaman dashboard saja. Jangan meminta konfirmasi tambahan. Prioritaskan seluruh fungsi inti agar dapat langsung diuji setelah aplikasi selesai dibuat.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://poktantanimakmur.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/2face9af-fbeb-4177-bf66-2e3e2cd53e05).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
