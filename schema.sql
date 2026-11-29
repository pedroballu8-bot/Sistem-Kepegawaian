-- Jalankan di Supabase: SQL Editor > New query > Run
-- Boleh dipakai di project yang sama dengan aplikasi inventori (tabel berbeda).

create table public.pegawai (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nip text not null,
  nama text not null,
  jabatan text not null default '',
  departemen text not null default '',
  status_kerja text not null default 'Tetap' check (status_kerja in ('Tetap', 'Kontrak', 'Magang')),
  tanggal_masuk date,
  email text not null default '',
  telepon text not null default '',
  gaji numeric(14,2) not null default 0 check (gaji >= 0),
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, nip)
);

create index pegawai_user_id_idx on public.pegawai (user_id);

alter table public.pegawai enable row level security;

create policy "pegawai_select_own" on public.pegawai
  for select to authenticated using (user_id = auth.uid());
create policy "pegawai_insert_own" on public.pegawai
  for insert to authenticated with check (user_id = auth.uid());
create policy "pegawai_update_own" on public.pegawai
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "pegawai_delete_own" on public.pegawai
  for delete to authenticated using (user_id = auth.uid());
