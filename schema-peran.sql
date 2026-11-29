-- PERAN: ADMIN DAN PEGAWAI
-- Jalankan SETELAH schema.sql, schema-absensi.sql, dan schema-gaji.sql.
-- SEBELUM Run: ganti 'GANTI-KODE-ADMIN' di bawah dengan kode rahasia pilihanmu
-- (kode ini diminta saat admin mendaftar). Pendaftaran admin DITOLAK selama kode belum diganti.

create table public.profil (
  id uuid primary key references auth.users(id) on delete cascade,
  nama text not null default '',
  role text not null default 'pegawai' check (role in ('admin', 'pegawai')),
  pegawai_id uuid unique references public.pegawai(id) on delete set null,
  created_at timestamptz not null default now()
);
create table public.pengaturan (kunci text primary key, nilai text not null);
alter table public.profil enable row level security;
alter table public.pengaturan enable row level security;  -- tanpa policy: tidak bisa diakses dari browser
insert into public.pengaturan (kunci, nilai) values ('kode_admin', 'GANTI-KODE-ADMIN') on conflict do nothing;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.profil where id = auth.uid() and role = 'admin') $$;

create or replace function public.my_pegawai_id() returns uuid
language sql stable security definer set search_path = public as
$$ select pegawai_id from public.profil where id = auth.uid() $$;

-- Dipanggil otomatis saat ada akun baru. Pendaftaran yang tidak valid DIBATALKAN seluruhnya.
create or replace function public.tangani_user_baru() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_peran text := coalesce(new.raw_user_meta_data->>'peran', 'pegawai');
  v_nama text := coalesce(new.raw_user_meta_data->>'nama', '');
  v_kode text := coalesce(new.raw_user_meta_data->>'kode', '');
  v_kunci text := (select nilai from public.pengaturan where kunci = 'kode_admin');
  v_id uuid;
begin
  if v_peran = 'admin' then
    if v_kunci = 'GANTI-KODE-ADMIN' then raise exception 'Kode admin belum diganti'; end if;
    if v_kode is distinct from v_kunci then raise exception 'Kode admin salah'; end if;
    insert into public.profil (id, nama, role) values (new.id, v_nama, 'admin');
  else
    select p.id into v_id from public.pegawai p
     where p.nip = trim(coalesce(new.raw_user_meta_data->>'nip', ''))
       and lower(p.email) = lower(new.email) and p.aktif
       and not exists (select 1 from public.profil x where x.pegawai_id = p.id)
     limit 1;
    if v_id is null then raise exception 'NIP dan email tidak cocok'; end if;
    insert into public.profil (id, nama, role, pegawai_id) values (new.id, v_nama, 'pegawai', v_id);
  end if;
  update auth.users set raw_user_meta_data = raw_user_meta_data - 'kode' where id = new.id;  -- hapus kode dari metadata
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.tangani_user_baru();

-- Akun lama yang sudah memiliki data pegawai otomatis menjadi admin
insert into public.profil (id, nama, role)
select u.id, coalesce(u.raw_user_meta_data->>'nama', ''), 'admin'
from auth.users u where u.id in (select user_id from public.pegawai)
on conflict (id) do nothing;
-- Akun lama lain yang ingin dijadikan admin (ganti emailnya):
-- insert into public.profil (id, nama, role) select id, '', 'admin' from auth.users where email = 'emailkamu@gmail.com' on conflict (id) do nothing;

-- Hapus semua policy lama (berbasis pemilik), lalu ganti dengan policy berbasis peran
do $$
declare t text; p record;
begin
  foreach t in array array['pegawai', 'jadwal', 'absensi', 'gaji'] loop
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
  end loop;
end $$;

-- Admin: semua akses. Pegawai: hanya membaca datanya sendiri.
create policy pegawai_admin on public.pegawai for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy pegawai_baca_sendiri on public.pegawai for select to authenticated using (id = public.my_pegawai_id());

create policy jadwal_admin on public.jadwal for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy jadwal_baca_sendiri on public.jadwal for select to authenticated using (pegawai_id = public.my_pegawai_id());

create policy absensi_admin on public.absensi for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy absensi_baca_sendiri on public.absensi for select to authenticated using (pegawai_id = public.my_pegawai_id());

-- Slip gaji baru terlihat oleh pegawai setelah berstatus Dibayar
create policy gaji_admin on public.gaji for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy gaji_baca_sendiri on public.gaji for select to authenticated using (pegawai_id = public.my_pegawai_id() and status = 'Dibayar');

create policy profil_baca on public.profil for select to authenticated using (id = auth.uid() or public.is_admin());
