import { Medal, Trophy } from "lucide-react";
import { labelTingkat } from "@/lib/format";
import type { BarisPeringkat, PeringkatTingkat } from "@/lib/rapor/peringkat";
import { cn } from "@/lib/utils";

const GAYA_PERINGKAT: Record<number, string> = {
  1: "bg-amber-100 text-amber-700",
  2: "bg-zinc-100 text-zinc-600",
  3: "bg-orange-100 text-orange-700",
};

/** Daftar juara satu program (tampilan saja, tanpa ambil data). */
export function DaftarJuara({ juara }: { juara: BarisPeringkat[] }) {
  return (
    <ol className="grid gap-2">
      {juara.map((b) => {
        const Ikon = b.peringkat === 1 ? Trophy : Medal;
        return (
          <li key={b.pesertaProgramId} className="flex items-center gap-3 rounded-lg border p-2.5">
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-full",
                GAYA_PERINGKAT[b.peringkat] ?? "bg-muted text-muted-foreground",
              )}
              aria-label={`Peringkat ${b.peringkat}`}
            >
              <Ikon className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug font-medium break-words">
                {b.nama}
                {b.seri ? <span className="ml-1.5 text-xs font-normal text-muted-foreground">(seri)</span> : null}
              </p>
              <p className="mt-0.5 text-xs break-words text-muted-foreground">
                Peringkat {b.peringkat} · {b.kelas ?? "tanpa kelas"}
                {b.kelompok ? ` · ${b.kelompok}` : ""}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-base font-semibold tabular-nums">{b.nilaiAkhir}</p>
              {b.diputusPresisi ? (
                <p className="text-[11px] text-muted-foreground tabular-nums" title="Nilai sebelum pembulatan, dipakai memutus nilai akhir yang sama">
                  {b.skorPresisi.toFixed(2).replace(".", ",")}
                </p>
              ) : b.predikat ? (
                <p className="text-[11px] text-muted-foreground">Predikat {b.predikat}</p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Tiga kolom angkatan (VII, VIII, IX) berdampingan kalau kartunya cukup lebar, bertumpuk kalau sempit.
 * Jumlah kolom mengikuti lebar KARTU (container query), bukan lebar layar. minmax(0,1fr) + min-w-0
 * membuat kolom boleh menyempit, jadi nama panjang membungkus dan tidak menimpa kolom sebelah.
 */
export function PeringkatPerAngkatan({ perTingkat }: { perTingkat: PeringkatTingkat[] }) {
  return (
    <div className="@container">
      <div className="grid gap-5 @3xl:grid-cols-[repeat(3,minmax(0,1fr))]">
        {perTingkat.map((t) => (
          <section key={t.tingkat ?? "tanpa"} className="grid min-w-0 content-start gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <h3 className="text-sm font-semibold">{labelTingkat(t.tingkat)}</h3>
              <span className="text-xs text-muted-foreground">
                {t.jumlahPeserta} peserta
                {t.belumLengkap > 0 ? ` · ${t.belumLengkap} belum lengkap` : ""}
              </span>
            </div>
            {t.juara.length === 0 ? (
              <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                Belum ada peserta dengan nilai lengkap.
              </p>
            ) : (
              <DaftarJuara juara={t.juara} />
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
