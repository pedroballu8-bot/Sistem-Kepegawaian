Sistem Kepegawaian Coffee Shop (HTML + CSS + JavaScript + Supabase)
================================================================

Setup
1. Di Supabase (boleh project yang sama dengan aplikasi inventori), buka SQL Editor,
   tempel isi schema.sql, lalu Run. Ini membuat tabel "pegawai" dan aturan RLS.
2. Isi config.js dengan Project URL dan Publishable/anon key (Project Settings > API Keys).
   Jangan pakai Secret key atau service_role key.
3. Buka index.html di browser (atau lewat Live Server / npx serve).

Fitur
- Registrasi dan login (Supabase Auth, memakai email)
- Dashboard: total pegawai, pegawai aktif, jumlah departemen, total gaji pokok,
  pegawai per departemen, status kerja, dan pegawai terbaru
- Data pegawai: tambah, ubah, hapus, cari, filter departemen/status/keaktifan, urutkan kolom
- Tema biru navy dan putih (terang/gelap mengikuti perangkat)

Catatan
- Setiap akun hanya melihat data pegawai yang ia input sendiri (Row Level Security).
  Belum ada peran admin/HRD terpisah.
- Data gaji dan kontak pegawai bersifat pribadi: jangan bagikan akun, dan jangan unggah
  config.js berisi key yang salah ke tempat publik.

Absensi dan jadwal kerja (v2)
- Jalankan juga schema-absensi.sql di SQL Editor Supabase (setelah schema.sql).
- Menu Absensi: pilih tanggal, lalu catat Masuk dan Pulang (jam sekarang) atau ubah status
  (Hadir, Terlambat, Izin, Sakit, Alpa). Terlambat otomatis jika masuk lebih dari 15 menit
  setelah jam mulai shift pada jadwal hari itu.
- Menu Jadwal kerja: pilih shift (Pagi, Siang, Malam, Libur) per pegawai per hari untuk satu minggu.
  Pagi 07.00-15.00, Siang 11.00-19.00, Malam 15.00-23.00. Tersimpan otomatis.
- Dashboard menampilkan jumlah pegawai hadir hari ini.

Versi Coffee Shop
- Kolom "Departemen" menjadi "Bagian" (saran: Bar, Kasir, Dapur, Pelayanan, Manajemen).
- Saran jabatan: Barista, Kasir, Pelayan, Koki, Supervisor, Manajer.
- Jam shift bisa diubah di app.js (SHIFTS) dan teks petunjuknya di index.html.
- Tidak ada perubahan database: tabel dari schema.sql dan schema-absensi.sql tetap dipakai.

Penggajian dan laporan (v3)
- Jalankan juga schema-gaji.sql di SQL Editor Supabase (setelah schema.sql dan schema-absensi.sql).
- Menu Penggajian: pilih bulan, klik "Hitung gaji bulan ini" untuk membuat slip semua pegawai aktif.
  Potongan alpa = gaji pokok / 26 hari kerja x jumlah alpa pada absensi bulan itu (ubah HARI_KERJA di app.js).
  Tunjangan, bonus, dan potongan bisa diubah; tombol Bayar menandai slip dibayar (lalu terkunci), Slip mencetak slip gaji.
- Menu Laporan: Daftar pegawai, Rekap absensi bulanan, Rekap penggajian bulanan. Tombol cetak
  membuka jendela cetak; pilih "Simpan sebagai PDF" untuk membuat PDF.

Login terpisah admin dan pegawai (v4)
1. Buka schema-peran.sql, GANTI 'GANTI-KODE-ADMIN' dengan kode rahasia pilihanmu, lalu jalankan di SQL Editor
   (setelah schema.sql, schema-absensi.sql, dan schema-gaji.sql). Akun lama yang sudah punya data otomatis jadi admin.
2. Admin: pilih peran "Admin", tab Daftar, isi kode admin. Admin mengelola semua data seperti sebelumnya.
3. Admin mengisi NIP dan EMAIL tiap pegawai di menu Pegawai.
4. Pegawai: pilih peran "Pegawai", tab Daftar, isi NIP dan email yang SAMA dengan data dari admin.
   Pegawai hanya bisa melihat profil, jadwal, absensi, dan slip gaji miliknya (slip yang sudah Dibayar).
5. Di tabel Pegawai (admin), tulisan "Akun aktif" menandai pegawai yang sudah mendaftar.

Tanpa kode admin (v5)
- Kode admin dihapus. Langkah "ganti GANTI-KODE-ADMIN" di bagian v4 tidak diperlukan lagi.
- Jalankan schema-tanpa-kode.sql SETELAH schema-peran.sql.
- Admin pertama mendaftar (atau login, untuk akun lama) tanpa kode. Setelah ada admin, pendaftaran admin baru ditutup.
- Menambah admin lain: jalankan perintah update di bagian bawah schema-tanpa-kode.sql.

Data pegawai lengkap (v6)
- Jalankan schema-data-lengkap.sql satu kali di SQL Editor (menambah kolom: NIK, jenis kelamin, tempat dan tanggal lahir,
  status pernikahan, pendidikan, alamat, kontak darurat, bank dan nomor rekening). Data lama tetap aman.
- Form Tambah/Ubah pegawai dibagi: Data kepegawaian, Data pribadi, Kontak, Rekening gaji.
- Tombol Detail di tabel Pegawai menampilkan semua data. Pegawai melihat data dirinya di Portal Pegawai.
- Opsional: data-lengkap-50.sql mengisi data lengkap fiktif untuk 50 pegawai contoh.
- Data NIK dan rekening bersifat pribadi: jangan simpan data asli di project yang dibagikan.
