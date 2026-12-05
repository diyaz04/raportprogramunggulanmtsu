import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LembarPeringkatProgram, LembarRekapPeringkat } from "@/components/rapor/lembar-peringkat";
import { Skeleton } from "@/components/ui/skeleton";
import { petaTerbatas } from "@/lib/async";
import { requireRole } from "@/lib/auth";
import { getSkalaPredikatGlobal } from "@/lib/data/indikator";
import { getPengaturan, getPeriodeList } from "@/lib/data/master";
import { getPeringkatProgram, getProgramUntukPeringkat } from "@/lib/data/peringkat";
import { getPenandaTangan } from "@/lib/data/program";
import { TombolCetak } from "../tombol-cetak";

export const metadata: Metadata = { title: "Cetak 3 Besar" };

// Tiap program sendiri sudah menghitung 8 siswa bersamaan; 2 program sekaligus = maks. 16.
const PROGRAM_BERSAMAAN = 2;

export default function CetakPeringkatPage(props: PageProps<"/cetak/peringkat">) {
  return (
    <div className="min-h-screen bg-zinc-200 py-6 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3 px-2">
        <p className="text-sm text-zinc-600">
          Pratinjau cetak 3 besar. Nilai diambil dari rapor terkunci, atau dihitung langsung kalau rapornya belum terkunci.
        </p>
        <TombolCetak />
      </div>
      <Suspense fallback={<Skeleton className="mx-auto h-[297mm] w-[210mm]" />}>
        <Isi searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Isi({ searchParams }: { searchParams: PageProps<"/cetak/peringkat">["searchParams"] }) {
  const user = await requireRole("admin", "koordinator", "guru", "kepala");
  const sp = await searchParams;
  const periodeParam = Array.isArray(sp.periode) ? sp.periode[0] : sp.periode;
  const kodeProgram = Array.isArray(sp.program) ? sp.program[0] : sp.program;

  const daftarPeriode = await getPeriodeList();
  const periode =
    daftarPeriode.find((p) => p.id === periodeParam) ?? daftarPeriode.find((p) => p.aktif) ?? daftarPeriode[0];
  if (!periode) notFound();

  const boleh = await getProgramUntukPeringkat(user, periode.id);
  const dicetak = kodeProgram ? boleh.filter((p) => p.kode === kodeProgram) : boleh;
  // Program yang tidak diampu guru diperlakukan sama seperti program yang tidak ada.
  if (dicetak.length === 0) notFound();

  const [pengaturan, skala] = await Promise.all([getPengaturan(), getSkalaPredikatGlobal()]);
  const daftar = await petaTerbatas(dicetak, PROGRAM_BERSAMAAN, async (program) => {
    const [peringkat, penandaTangan] = await Promise.all([
      getPeringkatProgram(program, periode.id),
      getPenandaTangan(program.id, periode.id),
    ]);
    return {
      program,
      peringkat,
      penandaTangan: penandaTangan.map((t) => ({ nama: t.guru.nama, nip: t.guru.nip, label_jabatan: t.label_jabatan })),
    };
  });

  // Cetak lebih dari satu program: rekap 1 halaman per angkatan (VII, VIII, IX) di depan.
  const angkatan =
    daftar.length > 1
      ? [...new Set(daftar.flatMap((d) => d.peringkat.perTingkat.map((t) => t.tingkat)))].sort(
          (a, b) => (a ?? Infinity) - (b ?? Infinity),
        )
      : [];

  return (
    <div className="grid gap-4 print:gap-0">
      {angkatan.map((tingkat) => (
        <section key={tingkat ?? "tanpa"} data-halaman-rapor className="mx-auto w-[210mm] shadow-md print:shadow-none">
          <LembarRekapPeringkat
            pengaturan={pengaturan}
            periode={periode}
            tingkat={tingkat}
            daftar={daftar.flatMap((d) => {
              const t = d.peringkat.perTingkat.find((x) => x.tingkat === tingkat);
              return t ? [{ program: d.program, peringkat: t }] : [];
            })}
          />
        </section>
      ))}
      {daftar.map((d) => (
        <section key={d.program.id} data-halaman-rapor className="mx-auto w-[210mm] shadow-md print:shadow-none">
          <LembarPeringkatProgram
            pengaturan={pengaturan}
            periode={periode}
            program={d.program}
            peringkat={d.peringkat}
            skala={skala}
            penandaTangan={d.penandaTangan}
          />
        </section>
      ))}
    </div>
  );
}
