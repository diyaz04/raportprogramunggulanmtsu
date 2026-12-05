import "server-only";
import { petaTerbatas } from "@/lib/async";
import type { CurrentUser } from "@/lib/auth";
import { getPesertaProgram, getProgramIdUntukGuru, getProgramList, type Program, type ProgramDenganJumlah } from "@/lib/data/program";
import { rakitDataRapor, type RaporData } from "@/lib/data/rapor";
import { nilaiLengkap, peringkatPerTingkat, skorPresisi, type CalonPeringkat, type PeringkatTingkat } from "@/lib/rapor/peringkat";
import { createClient } from "@/lib/supabase/server";

const BATAS_KONKUREN = 8;
const CHUNK = 150;

export type PeringkatProgram = {
  /** 3 besar per angkatan (VII, VIII, IX), lihat peringkatPerTingkat. */
  perTingkat: PeringkatTingkat[];
  jumlahPeserta: number;
};

/**
 * Program yang boleh dilihat peringkatnya: admin/koordinator/kepala semua program,
 * guru hanya program yang ia ampu pada periode itu. Peringkatnya mencakup seluruh peserta program di angkatan
 * tersebut, bukan hanya kelompok/kelas yang diampu guru.
 */
export async function getProgramUntukPeringkat(user: CurrentUser, periodeId: string): Promise<ProgramDenganJumlah[]> {
  const semua = await getProgramList(periodeId);
  if (user.role !== "guru") return semua;
  const izin = new Set(await getProgramIdUntukGuru(user.id, periodeId));
  return semua.filter((p) => izin.has(p.id));
}

/**
 * 3 besar satu program, per angkatan. Sumber nilai SAMA dengan rapor & leger: snapshot kalau rapor sudah terkunci,
 * selain itu dihitung langsung dari nilai terkini.
 */
export async function getPeringkatProgram(
  program: Pick<Program, "id" | "bobot_hafalan">,
  periodeId: string,
): Promise<PeringkatProgram> {
  const peserta = await getPesertaProgram(program.id, periodeId);
  if (peserta.length === 0) return { perTingkat: [], jumlahPeserta: 0 };

  // Ambil snapshot rapor terkunci sekaligus (bukan per siswa) supaya cepat.
  const supabase = await createClient();
  const snapshotTerkunci = new Map<string, RaporData>();
  const ids = peserta.map((p) => p.id);
  for (let i = 0; i < ids.length; i += CHUNK) {
    const { data, error } = await supabase
      .from("rapor")
      .select("peserta_program_id, snapshot")
      .eq("status", "terkunci")
      .in("peserta_program_id", ids.slice(i, i + CHUNK));
    if (error) throw new Error(`Gagal memuat rapor: ${error.message}`);
    for (const r of data ?? []) if (r.snapshot) snapshotTerkunci.set(r.peserta_program_id, r.snapshot as RaporData);
  }

  const dataSemua = await petaTerbatas(peserta, BATAS_KONKUREN, (p) =>
    snapshotTerkunci.has(p.id) ? Promise.resolve(snapshotTerkunci.get(p.id)!) : rakitDataRapor(p.id),
  );

  const bobotHafalan = program.bobot_hafalan ?? 60;
  const entri = peserta.map((p, i): { tingkat: number | null; calon: CalonPeringkat | null } => {
    const data = dataSemua[i];
    const skor = data && nilaiLengkap(data) ? skorPresisi(data, bobotHafalan) : null;
    if (!data || skor == null || data.nilai_akhir == null) return { tingkat: p.kelas_tingkat, calon: null };
    return {
      tingkat: p.kelas_tingkat,
      calon: {
        pesertaProgramId: p.id,
        nama: p.siswa.nama,
        nis: p.siswa.nis,
        kelas: p.kelas_nama,
        kelompok: p.kelompok_nama,
        nilaiAkhir: data.nilai_akhir,
        skorPresisi: skor,
        predikat: data.predikat,
      },
    };
  });

  return { perTingkat: peringkatPerTingkat(entri), jumlahPeserta: peserta.length };
}
