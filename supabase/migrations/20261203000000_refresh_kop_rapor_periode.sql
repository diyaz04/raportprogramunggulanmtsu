-- Tombol "Perbarui Kop Rapor Terkunci" di Pengaturan: admin pilih 1 periode, lalu SEMUA rapor
-- yang sudah TERKUNCI (lintas program) di periode itu di-refresh bagian "kop surat"-nya saja
-- (nama madrasah, alamat, kepala madrasah, logo, watermark, tanggal rapor) supaya mengikuti
-- Pengaturan/Periode yang terbaru -- nilai akhir, predikat, indikator, dan catatan narasi siswa
-- di snapshot SAMA SEKALI TIDAK disentuh (itu tetap persis seperti saat dikunci).
-- SECURITY INVOKER (bukan definer): mengandalkan RLS admin yang sudah ada di tabel rapor,
-- sama seperti reset_data_periode.
-- Jalankan SETELAH 20261104000000_foto_guru.sql.

create function public.refresh_kop_rapor_periode(p_periode_id uuid)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_pengaturan jsonb;
  v_tanggal_rapor date;
  v_jumlah int := 0;
begin
  if public.app_role() <> 'admin' then
    raise exception 'Hanya admin yang boleh memperbarui kop rapor terkunci';
  end if;

  select jsonb_build_object(
    'instansi_induk', instansi_induk,
    'nama_madrasah', nama_madrasah,
    'alamat', alamat,
    'wilayah', wilayah,
    'kota', kota,
    'kepala_nama', kepala_nama,
    'kepala_nip', kepala_nip,
    'logo_kiri_url', logo_kiri_url,
    'logo_kanan_url', logo_kanan_url,
    'watermark_aktif', watermark_aktif,
    'watermark_teks', watermark_teks
  ) into v_pengaturan
  from public.pengaturan where id = true;

  if v_pengaturan is null then
    raise exception 'Data pengaturan madrasah belum ada';
  end if;

  select tanggal_rapor into v_tanggal_rapor from public.periode where id = p_periode_id;

  -- coalesce ke jsonb 'null' literal: kalau tanggal_rapor NULL, to_jsonb() balikin SQL NULL
  -- (bukan JSON null), dan jsonb_set() dengan argumen SQL NULL bakal balikin NULL juga --
  -- yang kalau nggak dijaga bisa ngosongin SELURUH snapshot, bukan cuma field tanggalnya.
  update public.rapor r
  set snapshot = jsonb_set(
    jsonb_set(r.snapshot, '{pengaturan}', v_pengaturan, true),
    '{periode,tanggal_rapor}', coalesce(to_jsonb(v_tanggal_rapor), 'null'::jsonb), true
  )
  from public.peserta_program pp
  where pp.id = r.peserta_program_id
    and pp.periode_id = p_periode_id
    and r.status = 'terkunci'
    and r.snapshot is not null;
  get diagnostics v_jumlah = row_count;

  insert into public.audit_log (siapa, tabel, aksi, data_baru)
  values (
    (select auth.uid()),
    'rapor',
    'refresh_kop_rapor_periode',
    jsonb_build_object('periode_id', p_periode_id, 'rapor_diperbarui', v_jumlah)
  );

  return jsonb_build_object('rapor_diperbarui', v_jumlah);
end;
$$;

revoke execute on function public.refresh_kop_rapor_periode(uuid) from public, anon;
grant execute on function public.refresh_kop_rapor_periode(uuid) to authenticated;
