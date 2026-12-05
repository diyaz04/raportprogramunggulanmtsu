// Penentuan "3 besar" peserta per program. Modul murni (tanpa Next/Supabase) supaya bisa
// di-unit-test, sama seperti hitung.ts.
//
// Aturan:
// 1. Hanya peserta yang nilainya LENGKAP yang ikut diperingkat (semua indikator terisi, dan
//    untuk Tahfidz ada hafalan yang sudah dinilai). Tanpa aturan ini siswa yang baru punya
//    1 nilai 100 bisa langsung jadi juara 1.
// 2. Urut berdasar nilai akhir (yang dibulatkan, sama persis dengan rapor).
// 3. Nilai akhir sama -> diputus pakai nilai SEBELUM pembulatan (rumus yang sama, tanpa Math.round).
// 4. Masih sama persis -> peringkat dibagi (mis. dua siswa sama-sama peringkat 2, lalu peringkat 4).
//    Semua yang peringkatnya <= 3 ditampilkan, jadi bisa lebih dari 3 orang kalau ada yang seri.

import type { PredikatKode } from "@/lib/deskripsi/engine";

export const JUMLAH_JUARA = 3;
const EPS = 1e-9;

/** Potongan RaporData yang dibutuhkan untuk peringkat (bisa dari snapshot maupun hitung langsung). */
export type DataNilaiPeringkat = {
  program: { jenis: "standar" | "tahfidz" | "ksm" | "riset" };
  indikator: { nilai: number | null; bobot: number }[];
  nilai_akhir: number | null;
  predikat: PredikatKode | null;
  tahfidz?: { hafalan: { nilai: number | null }[] };
};

export function nilaiLengkap(data: DataNilaiPeringkat): boolean {
  if (data.nilai_akhir == null) return false;
  if (data.indikator.length === 0 || data.indikator.some((i) => i.nilai == null)) return false;
  if (data.program.jenis === "tahfidz" && !(data.tahfidz?.hafalan ?? []).some((h) => h.nilai != null)) return false;
  return true;
}

function rataBerbobot(baris: { nilai: number | null; bobot: number }[]): number | null {
  const terisi = baris.filter((b): b is { nilai: number; bobot: number } => b.nilai != null);
  const totalBobot = terisi.reduce((t, b) => t + b.bobot, 0);
  if (terisi.length === 0 || totalBobot === 0) return null;
  return terisi.reduce((t, b) => t + b.nilai * b.bobot, 0) / totalBobot;
}

/**
 * Nilai akhir tanpa pembulatan (pemutus seri). Rumusnya sama dengan hitungNilaiAkhirStandar /
 * hitungNilaiAkhirTahfidz di hitung.ts, hanya tanpa Math.round.
 */
export function skorPresisi(data: DataNilaiPeringkat, bobotHafalan: number): number | null {
  const kualitas = rataBerbobot(data.indikator);
  if (data.program.jenis !== "tahfidz") return kualitas;

  const dinilai = (data.tahfidz?.hafalan ?? []).filter((h): h is { nilai: number } => h.nilai != null);
  if (kualitas == null || dinilai.length === 0) return null;
  const hafalan = dinilai.reduce((t, h) => t + h.nilai, 0) / dinilai.length;
  const w = bobotHafalan / 100;
  return hafalan * w + kualitas * (1 - w);
}

export type CalonPeringkat = {
  pesertaProgramId: string;
  nama: string;
  nis: string;
  kelas: string | null;
  kelompok: string | null;
  nilaiAkhir: number;
  skorPresisi: number;
  predikat: PredikatKode | null;
};

export type BarisPeringkat = CalonPeringkat & {
  peringkat: number;
  /** true kalau ada peserta lain dengan nilai akhir (bulat) sama tapi peringkat beda: urutannya diputus nilai presisi. */
  diputusPresisi: boolean;
  /** true kalau peringkatnya dibagi dengan peserta lain (seri total). */
  seri: boolean;
};

function lebihBaik(a: CalonPeringkat, b: CalonPeringkat): boolean {
  if (a.nilaiAkhir !== b.nilaiAkhir) return a.nilaiAkhir > b.nilaiAkhir;
  return a.skorPresisi > b.skorPresisi + EPS;
}

export type PeringkatTingkat = {
  /** 7, 8, 9; null = peserta belum masuk kelas di periode ini. */
  tingkat: number | null;
  juara: BarisPeringkat[];
  jumlahPeserta: number;
  /** Peserta yang nilainya belum lengkap sehingga tidak ikut diperingkat. */
  belumLengkap: number;
};

/**
 * 3 besar dihitung TERPISAH per angkatan (kelas VII, VIII, IX): siswa hanya bersaing dengan
 * teman seangkatannya. Urut 7, 8, 9, lalu "tanpa kelas" paling akhir. Angkatan tanpa peserta tidak muncul.
 * `calon: null` = peserta ada tapi nilainya belum lengkap.
 */
export function peringkatPerTingkat(peserta: { tingkat: number | null; calon: CalonPeringkat | null }[]): PeringkatTingkat[] {
  const perTingkat = new Map<number | null, { tingkat: number | null; calon: (CalonPeringkat | null)[] }>();
  for (const p of peserta) {
    const grup = perTingkat.get(p.tingkat) ?? { tingkat: p.tingkat, calon: [] };
    grup.calon.push(p.calon);
    perTingkat.set(p.tingkat, grup);
  }

  return [...perTingkat.values()]
    .sort((a, b) => (a.tingkat ?? Infinity) - (b.tingkat ?? Infinity))
    .map((g) => {
      const lengkap = g.calon.filter((c): c is CalonPeringkat => c !== null);
      return {
        tingkat: g.tingkat,
        juara: susunPeringkat(lengkap),
        jumlahPeserta: g.calon.length,
        belumLengkap: g.calon.length - lengkap.length,
      };
    });
}

/** Peringkat model kompetisi ("1, 2, 2, 4"), lalu ambil semua yang peringkatnya <= `jumlah`. */
export function susunPeringkat(calon: CalonPeringkat[], jumlah = JUMLAH_JUARA): BarisPeringkat[] {
  const terurut = [...calon].sort(
    (a, b) => b.nilaiAkhir - a.nilaiAkhir || b.skorPresisi - a.skorPresisi || a.nama.localeCompare(b.nama, "id"),
  );

  const berperingkat = terurut.map((c) => ({
    ...c,
    peringkat: 1 + terurut.filter((lain) => lebihBaik(lain, c)).length,
  }));

  return berperingkat
    .filter((b) => b.peringkat <= jumlah)
    .map((b) => ({
      ...b,
      diputusPresisi: berperingkat.some((lain) => lain.nilaiAkhir === b.nilaiAkhir && lain.peringkat !== b.peringkat),
      seri: berperingkat.some((lain) => lain !== b && lain.peringkat === b.peringkat),
    }));
}
