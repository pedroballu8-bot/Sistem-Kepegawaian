-- Jalankan SETELAH schema.sql: SQL Editor > New query > Run

create table public.gaji (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pegawai_id uuid not null references public.pegawai(id) on delete cascade,
  periode text not null check (periode ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  gaji_pokok numeric(14,2) not null default 0 check (gaji_pokok >= 0),
  tunjangan numeric(14,2) not null default 0 check (tunjangan >= 0),
  bonus numeric(14,2) not null default 0 check (bonus >= 0),
  potongan_alpa numeric(14,2) not null default 0 check (potongan_alpa >= 0),
  potongan_lain numeric(14,2) not null default 0 check (potongan_lain >= 0),
  total numeric(14,2) generated always as (gaji_pokok + tunjangan + bonus - potongan_alpa - potongan_lain) stored,
  alpa integer not null default 0,
  status text not null default 'Draf' check (status in ('Draf', 'Dibayar')),
  dibayar_pada date,
  created_at timestamptz not null default now(),
  unique (pegawai_id, periode)
);

create index gaji_user_periode_idx on public.gaji (user_id, periode);

alter table public.gaji enable row level security;

create policy "gaji_own" on public.gaji for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.pegawai p where p.id = pegawai_id and p.user_id = auth.uid()));
