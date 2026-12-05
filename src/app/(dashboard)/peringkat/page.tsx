import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { Printer } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page-header";
import { PeriodeSelect } from "@/components/periode-select";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireRole } from "@/lib/auth";
import { getPeriodeList, labelPeriode } from "@/lib/data/master";
import { getPeringkatProgram, getProgramUntukPeringkat } from "@/lib/data/peringkat";
import type { ProgramDenganJumlah } from "@/lib/data/program";
import { PeringkatPerAngkatan } from "./daftar-juara";

export const metadata: Metadata = { title: "3 Besar" };

export default function PeringkatPage(props: PageProps<"/peringkat">) {
  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <PageHeader
        title="3 Besar Peserta Terbaik"
        description="Juara 1–3 tiap program, dihitung terpisah untuk kelas VII, VIII, dan IX berdasarkan nilai akhir rapor. Hanya peserta yang nilainya sudah lengkap yang ikut diperingkat."
      />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Isi searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Isi({ searchParams }: { searchParams: PageProps<"/peringkat">["searchParams"] }) {
  const user = await requireRole("admin", "koordinator", "guru", "kepala");
  const { periode: periodeParam } = await searchParams;

  const daftarPeriode = await getPeriodeList();
  if (daftarPeriode.length === 0) {
    return <EmptyState title="Belum ada periode" description="Buat dan aktifkan periode di Master Data → Periode." />;
  }
  const dipilih =
    daftarPeriode.find((p) => p.id === (Array.isArray(periodeParam) ? periodeParam[0] : periodeParam)) ??
    daftarPeriode.find((p) => p.aktif) ??
    daftarPeriode[0];

  const program = await getProgramUntukPeringkat(user, dipilih.id);
  const bisaCetakSemua = user.role !== "guru";

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodeSelect
          current={dipilih.id}
          options={daftarPeriode.map((p) => ({ id: p.id, label: labelPeriode(p) + (p.aktif ? " (aktif)" : "") }))}
        />
        {program.length > 1 ? (
          <Button
            size="sm"
            nativeButton={false}
            render={<Link href={`/cetak/peringkat?periode=${dipilih.id}`} target="_blank" />}
          >
            <Printer /> {bisaCetakSemua ? "Cetak semua program" : "Cetak semua program saya"}
          </Button>
        ) : null}
      </div>

      {program.length === 0 ? (
        <EmptyState
          title="Belum ada program untuk Anda"
          description="Anda belum ditugaskan ke program apa pun pada periode ini."
        />
      ) : (
        <div className="grid gap-4">
          {program.map((p) => (
            <Suspense key={p.id} fallback={<KartuMemuat nama={p.nama} />}>
              <KartuProgram program={p} periodeId={dipilih.id} />
            </Suspense>
          ))}
        </div>
      )}
    </>
  );
}

async function KartuProgram({ program, periodeId }: { program: ProgramDenganJumlah; periodeId: string }) {
  const hasil = await getPeringkatProgram(program, periodeId);

  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>{program.nama}</CardTitle>
        <CardDescription>{hasil.jumlahPeserta} peserta · 3 besar dihitung per angkatan</CardDescription>
        <CardAction>
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href={`/cetak/peringkat?periode=${periodeId}&program=${program.kode}`} target="_blank" />}
          >
            <Printer /> Cetak
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {hasil.perTingkat.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">Belum ada peserta.</p>
        ) : (
          <PeringkatPerAngkatan perTingkat={hasil.perTingkat} />
        )}
      </CardContent>
    </Card>
  );
}

function KartuMemuat({ nama }: { nama: string }) {
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>{nama}</CardTitle>
        <CardDescription>Menghitung peringkat…</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5 lg:grid-cols-3">
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-44 w-full" />
      </CardContent>
    </Card>
  );
}
