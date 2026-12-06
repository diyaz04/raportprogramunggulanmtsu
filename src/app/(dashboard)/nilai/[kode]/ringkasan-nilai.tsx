"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { formatAngka, hitungRangking, ringkasBaris, type Rangking, type RingkasanBaris } from "@/lib/nilai-ringkasan";
import { cn } from "@/lib/utils";

/**
 * Wadah nilai grid di browser: tiap NilaiCell melapor angka yang sedang diketik (belum perlu tersimpan),
 * lalu kolom Jumlah / Rata-rata / Rangking dihitung ulang seketika.
 *
 * Dua context terpisah supaya sel nilai (yang hanya butuh fungsi lapor, nilainya stabil) tidak ikut
 * render ulang tiap ketikan; yang render ulang hanya sel ringkasan.
 */

type Lapor = (pesertaId: string, indikatorId: string, nilai: number | null) => void;
type DataRingkasan = RingkasanBaris & { rangking: Rangking | null };

/** Aksi grid (referensinya stabil, jadi pemakainya tidak ikut render ulang tiap ketikan). */
export type AksiGrid = {
  /** NilaiCell melapor angka yang sedang diketik. */
  lapor: Lapor;
  /** NilaiCell mendaftar supaya bisa diisi dari luar (isi massal). Mengembalikan fungsi berhenti-dengar. */
  dengar: (pesertaId: string, indikatorId: string, terima: (nilai: number) => void) => () => void;
  /** Setelah isi massal tersimpan: perbarui sel-sel terkait + ringkasan. */
  aturMassal: (indikatorId: string, pesertaIds: string[], nilai: number) => void;
  /** Nilai terkini di grid (termasuk yang sedang diketik). */
  bacaNilai: (pesertaId: string, indikatorId: string) => number | null;
};

const LaporContext = createContext<AksiGrid | null>(null);
const RingkasanContext = createContext<Map<string, DataRingkasan> | null>(null);

export type BarisRingkasan = {
  id: string;
  /** Angkatan (7/8/9) — rangking dihitung per angkatan. */
  tingkat: number | null;
  /** Indikator yang berlaku untuk peserta ini, beserta bobotnya. */
  kolom: { id: string; bobot: number }[];
};

export function RingkasanNilaiProvider({
  baris,
  nilaiAwal,
  children,
}: {
  baris: BarisRingkasan[];
  nilaiAwal: Record<string, Record<string, number | null>>;
  children: ReactNode;
}) {
  const [nilai, setNilai] = useState(nilaiAwal);
  // Cermin state untuk dibaca dari event handler tanpa membuat fungsi aksi berubah-ubah.
  const nilaiRef = useRef(nilai);
  useEffect(() => {
    nilaiRef.current = nilai;
  }, [nilai]);
  const pendengar = useRef(new Map<string, Set<(n: number) => void>>());

  const lapor = useCallback<Lapor>((pesertaId, indikatorId, n) => {
    setNilai((prev) =>
      prev[pesertaId]?.[indikatorId] === n ? prev : { ...prev, [pesertaId]: { ...prev[pesertaId], [indikatorId]: n } },
    );
  }, []);

  const aksi = useMemo<AksiGrid>(
    () => ({
      lapor,
      dengar: (pesertaId, indikatorId, terima) => {
        const kunci = `${pesertaId}:${indikatorId}`;
        const set = pendengar.current.get(kunci) ?? new Set();
        set.add(terima);
        pendengar.current.set(kunci, set);
        return () => {
          set.delete(terima);
        };
      },
      aturMassal: (indikatorId, pesertaIds, n) => {
        setNilai((prev) => {
          const next = { ...prev };
          for (const id of pesertaIds) next[id] = { ...next[id], [indikatorId]: n };
          return next;
        });
        for (const id of pesertaIds) pendengar.current.get(`${id}:${indikatorId}`)?.forEach((terima) => terima(n));
      },
      bacaNilai: (pesertaId, indikatorId) => nilaiRef.current[pesertaId]?.[indikatorId] ?? null,
    }),
    [lapor],
  );

  const ringkasan = useMemo(() => {
    const perBaris = baris.map((b) => ({ b, r: ringkasBaris(nilai[b.id] ?? {}, b.kolom) }));
    const rangking = hitungRangking(
      perBaris.map(({ b, r }) => ({ id: b.id, grup: b.tingkat, skor: r.lengkap ? r.rataRata : null })),
    );
    return new Map(perBaris.map(({ b, r }) => [b.id, { ...r, rangking: rangking.get(b.id) ?? null }]));
  }, [baris, nilai]);

  return (
    <LaporContext value={aksi}>
      <RingkasanContext value={ringkasan}>{children}</RingkasanContext>
    </LaporContext>
  );
}

/** Dipakai NilaiCell & IsiMassal. null kalau dipakai di luar grid. */
export function useAksiGrid(): AksiGrid | null {
  return useContext(LaporContext);
}

function useRingkasan(pesertaId: string): DataRingkasan | undefined {
  return useContext(RingkasanContext)?.get(pesertaId);
}

function infoBelumLengkap(r: DataRingkasan) {
  return `Nilai belum lengkap (${r.terisi}/${r.total} indikator terisi)`;
}

export function SelJumlah({ pesertaId }: { pesertaId: string }) {
  const r = useRingkasan(pesertaId);
  if (!r || r.terisi === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <span
      className={cn("tabular-nums", !r.lengkap && "text-muted-foreground")}
      title={r.lengkap ? undefined : infoBelumLengkap(r)}
    >
      {formatAngka(r.jumlah)}
    </span>
  );
}

export function SelRataRata({ pesertaId }: { pesertaId: string }) {
  const r = useRingkasan(pesertaId);
  if (!r || r.rataRata == null) return <span className="text-muted-foreground">—</span>;
  return (
    <span
      className={cn("tabular-nums", r.lengkap ? "font-medium" : "text-muted-foreground")}
      title={r.lengkap ? "Rata-rata berbobot (rumus nilai akhir rapor)" : `Sementara. ${infoBelumLengkap(r)}`}
    >
      {formatAngka(r.rataRata)}
    </span>
  );
}

const WARNA_RANGKING: Record<number, string> = {
  1: "bg-amber-100 text-amber-800",
  2: "bg-zinc-200 text-zinc-700",
  3: "bg-orange-100 text-orange-800",
};

export function SelRangking({ pesertaId }: { pesertaId: string }) {
  const r = useRingkasan(pesertaId);
  if (!r?.rangking) {
    return (
      <span className="text-muted-foreground" title={r ? infoBelumLengkap(r) : undefined}>
        —
      </span>
    );
  }
  const { peringkat, dari } = r.rangking;
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap" title={`Peringkat ${peringkat} dari ${dari} peserta seangkatan yang nilainya lengkap`}>
      <span
        className={cn(
          "inline-flex min-w-6 justify-center rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums",
          WARNA_RANGKING[peringkat] ?? "bg-muted text-foreground",
        )}
      >
        {peringkat}
      </span>
      <span className="text-xs text-muted-foreground tabular-nums">/{dari}</span>
    </span>
  );
}
