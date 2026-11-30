-- DATA PEGAWAI LENGKAP: menambah kolom baru ke tabel pegawai
-- Jalankan satu kali di SQL Editor Supabase. Data lama tetap aman (kolom baru diisi kosong).

alter table public.pegawai
  add column if not exists nik text not null default '' check (nik = '' or nik ~ '^[0-9]{16}$'),
  add column if not exists jenis_kelamin text not null default '' check (jenis_kelamin in ('', 'Laki-laki', 'Perempuan')),
  add column if not exists tempat_lahir text not null default '',
  add column if not exists tanggal_lahir date,
  add column if not exists status_nikah text not null default '',
  add column if not exists pendidikan text not null default '',
  add column if not exists alamat text not null default '',
  add column if not exists kontak_darurat_nama text not null default '',
  add column if not exists kontak_darurat_telepon text not null default '',
  add column if not exists bank text not null default '',
  add column if not exists no_rekening text not null default '';
