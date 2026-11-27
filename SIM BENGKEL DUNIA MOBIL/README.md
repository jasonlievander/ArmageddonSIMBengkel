# Bengkel Dunia Mobil

Sistem CRM bengkel terintegrasi sesuai **PRD CRM Bengkel v1.0**: autentikasi & hak akses, dashboard per peran, CRM pelanggan & kendaraan, reservasi, manajemen layanan, transaksi & invoice, pencatatan keuangan, serta laporan.

Aplikasi berupa **web app tanpa build tool** (HTML + CSS + JavaScript), sehingga bisa langsung dibuka di browser. Data demo disimpan di `localStorage`.

## Cara Menjalankan

**Cara cepat:** buka `index.html` di browser.

**Disarankan (agar localStorage stabil):** jalankan server lokal:

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1
```

Lalu buka `http://localhost:8080`.

## Akun Demo

| Peran    | Email                | Password    |
|----------|----------------------|-------------|
| Owner    | owner@bengkel.id     | owner123    |
| Admin    | admin@bengkel.id     | admin123    |
| Customer | customer@bengkel.id  | customer123 |

Tombol login demo juga tersedia di halaman masuk. Halaman masuk hanya menyediakan form **Masuk**; pendaftaran akun customer baru tidak tersedia.

## Struktur Halaman

- `index.html` — landing page publik
- `login.html` — login & registrasi customer
- `app.html` — aplikasi (SPA) dengan sidebar sesuai peran

### Modul aplikasi

| Modul | Owner | Admin | Customer |
|---|---|---|---|
| Dashboard | Ringkasan bisnis + grafik | Ringkasan operasional tanpa tagihan belum lunas | Ringkasan pribadi |
| Reservasi | Kelola semua | Kelola semua | Buat & pantau sendiri |
| Pelanggan | CRM lengkap | CRM lengkap | — |
| Transaksi & Invoice | Semua transaksi | Buat/kelola | Invoice sendiri |
| Keuangan | Semua + koreksi + performa | — | — |
| Laporan | Semua laporan + performa | Reservasi dan servis | — |
| Akun Admin | Kelola | — | — |
| Pengaturan | Kelola | Lihat terbatas | — |
| Profil | Sendiri | Sendiri | — (data diri diisi saat reservasi) |

## Fitur yang Diimplementasikan

- Login, logout, pembatasan akses berbasis role, perubahan profil & password. Pendaftaran akun customer tidak tersedia di halaman masuk.
- Dashboard berbeda untuk Owner, Admin, dan Customer. Dashboard Admin tidak menampilkan ringkasan tagihan belum lunas.
- CRUD pelanggan dan kendaraan (terhubung ke pemilik). **Jenis kendaraan hanya Mobil**; pilihan motor, truk, atau lainnya tidak tersedia. Menu **Kendaraan** dihapus dari semua peran; data kendaraan tetap dikelola melalui CRM pelanggan dan form reservasi.
- **CRM pelanggan & kendaraan**: tabel menampilkan data pelanggan, data mobil, uraian servis terakhir, harga servis, tanggal terakhir servis, dan **poin loyalty** (1 poin per Rp10.000 pembayaran). Detail pelanggan/kendaraan juga menampilkan histori servis beserta harga.
- Modul **Layanan** dihapus dari menu Owner/Admin; layanan tetap tercatat sebagai rincian jasa pada transaksi dan histori servis.
- Reservasi: customer mengisi **Identitas Customer** (nama, email, no. telepon, alamat) dan **Identitas Kendaraan** (plat, jenis, merk, model, tahun, warna) langsung pada form reservasi — data otomatis memperbarui profil customer dan kendaraan tersimpan; customer juga memilih tanggal/jam dan menuliskan keluhan (layanan ditentukan admin saat pemeriksaan). Admin dapat memilih pelanggan/kendaraan/layanan, mengecek kapasitas slot, mengonfirmasi/menolak/menjadwalkan ulang, memperbarui status servis, dan melihat riwayat perubahan.
- Customer tidak memiliki menu **Profil Saya**; data diri dikelola melalui form reservasi.
- Transaksi: form **Pencatatan Transaksi** satu halaman mengikuti alur **Identitas klien → Identitas kendaraan → Uraian pengerjaan → Spare part → Total**. Data klien dan kendaraan otomatis dicocokkan/dibuat di CRM, rincian jasa dan sparepart dihitung otomatis, lalu tombol **Simpan & cetak nota** menyimpan transaksi dan membuka detail invoice. Total otomatis tanpa PPN dan tanpa diskon; nomor invoice, pembayaran (tunai/transfer/QRIS/kartu), status **Lunas / Belum Lunas**, verifikasi, serta cetak invoice tetap tersedia.
- **Dua output invoice PDF dari satu input transaksi**: staf (Owner/Admin) memiliki tombol **Cetak Customer (PDF)** dan **Cetak Internal (PDF)** yang langsung mengunduh file PDF. Invoice Customer hanya menampilkan rincian jasa/servis tanpa sparepart, Invoice Internal menampilkan servis dan sparepart lengkap. Keduanya memakai nomor invoice dan total tagihan yang sama. Customer juga dapat mengunduh invoice PDF miliknya. Library jsPDF disimpan lokal di `assets/js/lib/` sehingga tetap berjalan tanpa internet.
- **Harga untuk Owner & Admin**: harga pekerjaan dan sparepart dapat diisi/diubah oleh Owner maupun Admin saat membuat transaksi.
- Keuangan: pemasukan otomatis dari pembayaran diterima, pencatatan pemasukan lain & pengeluaran berkategori, koreksi dengan jejak audit, ekspor CSV.
- **Performa Keuangan & Omset** di halaman Keuangan: omset bulan berjalan, pengeluaran, laba/rugi, pertumbuhan vs bulan lalu, dan grafik 6 bulan.
- **Jumlah Unit Kendaraan Masuk** di halaman Keuangan: rekap unit kendaraan unik per bulan (reservasi aktif + transaksi).
- Laporan per periode: pelanggan, reservasi, servis, transaksi (khusus Owner), **performa (omset, laba/rugi, unit kendaraan masuk)**, dan keuangan (khusus Owner), ekspor CSV & cetak. Admin hanya memiliki tab Reservasi dan Servis; tab Transaksi dan Performa tidak tersedia untuk Admin.
- Riwayat servis per kendaraan dan riwayat aktivitas sistem.
- **Chat WhatsApp untuk customer**: tombol di sidebar, topbar, dashboard, dan detail reservasi. Nomor tujuan diambil dari **Pengaturan → Telepon / WhatsApp**, pesan otomatis terisi (mis. kode reservasi).
- UI responsif untuk desktop, tablet, dan smartphone.

## Catatan Teknis

- **Data**: seluruh data disimpan di browser pada key `crm_bengkel_db_v1` (`assets/js/store.js`). Menu **Pengaturan → Reset Data Demo** mengembalikan data contoh.
- **Keamanan prototipe**: password disimpan apa adanya di localStorage karena ini demo front-end. Untuk produksi, pindahkan autentikasi & data ke backend (contoh: Laravel/Node + MySQL/PostgreSQL) dengan hashing password (bcrypt/argon2), sesi/JWT, dan otorisasi di server.
- **Ganti ke backend**: semua akses data terpusat di `assets/js/store.js`, sehingga lapisan penyimpanan dapat diganti dengan panggilan API tanpa mengubah tampilan.
- **Di luar ruang lingkup versi awal**: integrasi WhatsApp otomatis, payment gateway, manajemen stok sparepart lengkap, penggajian/absensi, aplikasi mobile native, dan integrasi software akuntansi.

## Berkas

```
index.html                  Landing page
login.html                  Login & registrasi
app.html                    Shell aplikasi
serve.ps1                   Server lokal PowerShell
assets/css/style.css        Seluruh gaya (landing + aplikasi)
assets/js/store.js          Data layer, seed demo, autentikasi, utilitas
assets/js/core.js           Shell, router, modal, toast, grafik
assets/js/feat-dashboard.js Dashboard per peran
assets/js/feat-crm.js       Pelanggan, kendaraan, layanan
assets/js/feat-reservations.js Reservasi & riwayat servis
assets/js/feat-transactions.js Transaksi, invoice, pembayaran
assets/js/feat-finance.js   Keuangan & laporan
assets/js/feat-admin.js     Akun admin, pengaturan, profil, notifikasi
```
