import type { SkalaPredikat } from "@/lib/data/indikator";
import type { Pengaturan } from "@/lib/data/master";
import type { PeringkatProgram } from "@/lib/data/peringkat";
import { labelTingkat } from "@/lib/format";
import type { BarisPeringkat, PeringkatTingkat } from "@/lib/rapor/peringkat";
import { BlokTandaTangan, type GuruTtd } from "./blok-tanda-tangan";
import { KopRapor } from "./kop-rapor";
import { Watermark } from "./watermark";

type PeriodeCetak = { tahun_ajaran: string; semester: "ganjil" | "genap"; tanggal_rapor: string | null };
type ProgramCetak = { kode: string; nama: string; judul_rapor: string };

const semesterLabel = (p: PeriodeCetak) => `Semester ${p.semester === "ganjil" ? "Ganjil" : "Genap"} Tahun Ajaran ${p.tahun_ajaran}`;

const desimal = (n: number) => n.toFixed(2).replace(".", ",");

/** "90" atau "90 (90,33)" kalau nilai bulatnya seri dan urutannya diputus nilai sebelum pembulatan. */
function teksNilai(b: BarisPeringkat) {
  return b.diputusPresisi ? `${b.nilaiAkhir} (${desimal(b.skorPresisi)})` : String(b.nilaiAkhir);
}

function teksPredikat(b: BarisPeringkat, skala: SkalaPredikat[]) {
  if (!b.predikat) return "—";
  const label = skala.find((s) => s.kode === b.predikat)?.label;
  return label ? `${b.predikat} (${label})` : b.predikat;
}

function Lembar({ pengaturan, children }: { pengaturan: Pengaturan; children: React.ReactNode }) {
  return (
    <div
      className="relative min-h-[297mm] w-[210mm] bg-white p-[12mm] text-[11px] text-black print:shadow-none"
      style={{ fontFamily: "var(--font-sans)" }}
    >
      {pengaturan.watermark_aktif ? <Watermark teks={pengaturan.watermark_teks} /> : null}
      <div className="relative z-10 grid gap-3">
        <KopRapor {...pengaturan} />
        {children}
      </div>
    </div>
  );
}

function Judul({ baris, periode }: { baris: string[]; periode: PeriodeCetak }) {
  return (
    <div className="mt-1 text-center">
      {baris.map((b) => (
        <p key={b} className="text-[1.1em] font-bold uppercase">
          {b}
        </p>
      ))}
      <p className="mt-0.5">{semesterLabel(periode)}</p>
    </div>
  );
}

function CatatanKaki({ juara }: { juara: BarisPeringkat[] }) {
  const adaPresisi = juara.some((b) => b.diputusPresisi);
  const adaSeri = juara.some((b) => b.seri);
  if (!adaPresisi && !adaSeri) return null;
  return (
    <div className="grid gap-0.5 text-[0.8em] italic">
      {adaPresisi ? (
        <p>* Nilai akhir yang sama diurutkan berdasarkan nilai sebelum pembulatan (angka dalam kurung).</p>
      ) : null}
      {adaSeri ? <p>* Peserta dengan nilai yang sama persis menempati peringkat yang sama.</p> : null}
    </div>
  );
}

function infoPeserta(t: PeringkatTingkat) {
  return `Jumlah peserta: ${t.jumlahPeserta}.${
    t.belumLengkap > 0 ? ` ${t.belumLengkap} peserta belum lengkap nilainya sehingga tidak ikut diperingkat.` : ""
  }`;
}

function TabelAngkatan({ t, skala }: { t: PeringkatTingkat; skala: SkalaPredikat[] }) {
  return (
    <div className="grid gap-1">
      <p className="font-bold uppercase">{labelTingkat(t.tingkat)}</p>
      <table className="w-full table-fixed border-collapse text-[0.9em]">
        <thead>
          <tr>
            <th className="w-20 border border-black p-1.5">Peringkat</th>
            <th className="border border-black p-1.5 text-left">Nama Peserta</th>
            <th className="w-36 border border-black p-1.5">NIS</th>
            <th className="w-16 border border-black p-1.5">Kelas</th>
            <th className="w-24 border border-black p-1.5">Nilai Akhir</th>
            <th className="w-28 border border-black p-1.5">Predikat</th>
          </tr>
        </thead>
        <tbody>
          {t.juara.length === 0 ? (
            <tr>
              <td colSpan={6} className="border border-black p-1.5 text-center italic">
                Belum ada peserta dengan nilai lengkap.
              </td>
            </tr>
          ) : (
            t.juara.map((b) => (
              <tr key={b.pesertaProgramId}>
                <td className="border border-black p-1.5 text-center font-bold">{b.peringkat}</td>
                <td className="border border-black p-1.5 font-semibold">{b.nama}</td>
                <td className="border border-black p-1.5 text-center">{b.nis}</td>
                <td className="border border-black p-1.5 text-center">{b.kelas ?? "—"}</td>
                <td className="border border-black p-1.5 text-center">{teksNilai(b)}</td>
                <td className="border border-black p-1.5 text-center">{teksPredikat(b, skala)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <p className="text-[0.8em]">{infoPeserta(t)}</p>
    </div>
  );
}

/** Lembar 3 besar satu program, satu tabel per angkatan, ditandatangani guru program + Kepala Madrasah. */
export function LembarPeringkatProgram({
  pengaturan,
  periode,
  program,
  peringkat,
  skala,
  penandaTangan,
}: {
  pengaturan: Pengaturan;
  periode: PeriodeCetak;
  program: ProgramCetak;
  peringkat: PeringkatProgram;
  skala: SkalaPredikat[];
  penandaTangan: GuruTtd[];
}) {
  return (
    <Lembar pengaturan={pengaturan}>
      <Judul baris={["Daftar Peserta Terbaik", `Program Unggulan ${program.judul_rapor}`]} periode={periode} />

      {peringkat.perTingkat.length === 0 ? (
        <p className="rounded border border-black p-3 text-center">Belum ada peserta.</p>
      ) : (
        peringkat.perTingkat.map((t) => <TabelAngkatan key={t.tingkat ?? "tanpa"} t={t} skala={skala} />)
      )}

      <CatatanKaki juara={peringkat.perTingkat.flatMap((t) => t.juara)} />

      <BlokTandaTangan
        guru={penandaTangan}
        kepalaNama={pengaturan.kepala_nama}
        kepalaNip={pengaturan.kepala_nip}
        kota={pengaturan.kota}
        tanggalRapor={periode.tanggal_rapor}
      />

      <p className="mt-2 text-right text-[0.75em]">Peserta Terbaik _ {program.kode}</p>
    </Lembar>
  );
}

/** Rekap 3 besar semua program untuk SATU angkatan, ditandatangani Kepala Madrasah. */
export function LembarRekapPeringkat({
  pengaturan,
  periode,
  tingkat,
  daftar,
}: {
  pengaturan: Pengaturan;
  periode: PeriodeCetak;
  tingkat: number | null;
  /** Hanya program yang punya peserta di angkatan ini. */
  daftar: { program: ProgramCetak; peringkat: PeringkatTingkat }[];
}) {
  return (
    <Lembar pengaturan={pengaturan}>
      <Judul baris={["Rekapitulasi Peserta Terbaik", `Program Unggulan ${labelTingkat(tingkat)}`]} periode={periode} />

      <table className="w-full border-collapse text-[0.8em]">
        <thead>
          <tr>
            <th className="w-7 border border-black p-1">No</th>
            <th className="w-36 border border-black p-1 text-left">Program</th>
            <th className="w-16 border border-black p-1">Peringkat</th>
            <th className="border border-black p-1 text-left">Nama Peserta</th>
            <th className="w-14 border border-black p-1">Kelas</th>
            <th className="w-20 border border-black p-1">Nilai Akhir</th>
          </tr>
        </thead>
        <tbody>
          {daftar.map(({ program, peringkat }, i) => {
            const baris = peringkat.juara;
            if (baris.length === 0) {
              return (
                <tr key={program.kode}>
                  <td className="border border-black p-1 text-center">{i + 1}</td>
                  <td className="border border-black p-1 font-semibold">{program.nama}</td>
                  <td colSpan={4} className="border border-black p-1 text-center italic">
                    Belum ada peserta dengan nilai lengkap
                  </td>
                </tr>
              );
            }
            return baris.map((b, j) => (
              <tr key={b.pesertaProgramId}>
                {j === 0 ? (
                  <>
                    <td rowSpan={baris.length} className="border border-black p-1 text-center align-top">
                      {i + 1}
                    </td>
                    <td rowSpan={baris.length} className="border border-black p-1 align-top font-semibold">
                      {program.nama}
                    </td>
                  </>
                ) : null}
                <td className="border border-black p-1 text-center font-bold">{b.peringkat}</td>
                <td className="border border-black p-1">{b.nama}</td>
                <td className="border border-black p-1 text-center">{b.kelas ?? "—"}</td>
                <td className="border border-black p-1 text-center">{teksNilai(b)}</td>
              </tr>
            ));
          })}
        </tbody>
      </table>

      <CatatanKaki juara={daftar.flatMap((d) => d.peringkat.juara)} />

      <BlokTandaTangan
        guru={[]}
        kepalaNama={pengaturan.kepala_nama}
        kepalaNip={pengaturan.kepala_nip}
        kota={pengaturan.kota}
        tanggalRapor={periode.tanggal_rapor}
      />
    </Lembar>
  );
}
