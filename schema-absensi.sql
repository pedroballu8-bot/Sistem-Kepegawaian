-- Jalankan SETELAH schema.sql: SQL Editor > New query > Run

create table public.jadwal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pegawai_id uuid not null references public.pegawai(id) on delete cascade,
  tanggal date not null,
  shift text not null check (shift in ('Pagi', 'Siang', 'Malam', 'Libur')),
  created_at timestamptz not null default now(),
  unique (pegawai_id, tanggal)
);

create table public.absensi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pegawai_id uuid not null references public.pegawai(id) on delete cascade,
  tanggal date not null,
  jam_masuk timestamptz,
  jam_keluar timestamptz,
  status text not null check (status in ('Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa')),
  created_at timestamptz not null default now(),
  unique (pegawai_id, tanggal)
);

create index jadwal_user_tanggal_idx on public.jadwal (user_id, tanggal);
create index absensi_user_tanggal_idx on public.absensi (user_id, tanggal);

alter table public.jadwal enable row level security;
alter table public.absensi enable row level security;

-- Hanya pemilik data, dan pegawai_id harus milik pemilik yang sama
create policy "jadwal_own" on public.jadwal for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.pegawai p where p.id = pegawai_id and p.user_id = auth.uid()));

create policy "absensi_own" on public.absensi for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.pegawai p where p.id = pegawai_id and p.user_id = auth.uid()));
