-- MENGHAPUS KODE ADMIN
-- Jalankan SETELAH schema-peran.sql (satu kali, di SQL Editor Supabase).
--
-- Aturan baru:
--  * Admin PERTAMA mendaftar tanpa kode.
--  * Setelah ada satu admin, pendaftaran admin baru DITUTUP (supaya orang asing tidak bisa
--    menjadi admin dan melihat data gaji dan kontak pegawai).
--  * Akun lama yang belum punya peran otomatis menjadi admin saat login sebagai Admin,
--    selama belum ada admin sama sekali.

create or replace function public.tangani_user_baru() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_peran text := coalesce(new.raw_user_meta_data->>'peran', 'pegawai');
  v_nama text := coalesce(new.raw_user_meta_data->>'nama', '');
  v_id uuid;
begin
  if v_peran = 'admin' then
    if exists (select 1 from public.profil where role = 'admin') then
      raise exception 'Admin sudah ada';
    end if;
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
  update auth.users set raw_user_meta_data = raw_user_meta_data - 'kode' where id = new.id;
  return new;
end $$;

create or replace function public.jadikan_admin_pertama() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or exists (select 1 from public.profil where role = 'admin') then
    return false;
  end if;
  insert into public.profil (id, nama, role)
  select u.id, coalesce(u.raw_user_meta_data->>'nama', ''), 'admin' from auth.users u where u.id = auth.uid()
  on conflict (id) do update set role = 'admin';
  return true;
end $$;

revoke all on function public.jadikan_admin_pertama() from public;
grant execute on function public.jadikan_admin_pertama() to authenticated;

drop table if exists public.pengaturan;  -- tempat kode admin lama

-- Menambah admin kedua (opsional): akun harus sudah terdaftar, lalu ganti emailnya
-- update public.profil set role = 'admin' where id = (select id from auth.users where email = 'emailnya@gmail.com');
