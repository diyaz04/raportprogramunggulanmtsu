"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { PredikatBadge } from "@/components/nilai/predikat-badge";
import { Input } from "@/components/ui/input";
import { hitungPredikat, type RentangPredikat } from "@/lib/deskripsi/engine";
import { simpanNilai } from "./actions";
import { useAksiGrid } from "./ringkasan-nilai";

const keAngka = (teks: string): number | null => {
  if (teks.trim() === "") return null;
  const n = Number(teks);
  return Number.isInteger(n) && n >= 0 && n <= 100 ? n : null;
};

/** Satu sel nilai: autosave saat blur/Enter, badge predikat berubah warna langsung saat diketik. */
export function NilaiCell({
  pesertaProgramId,
  indikatorId,
  nilaiAwal,
  skala,
}: {
  pesertaProgramId: string;
  indikatorId: string;
  nilaiAwal: number | undefined;
  skala: RentangPredikat[];
}) {
  const [value, setValue] = useState(nilaiAwal != null ? String(nilaiAwal) : "");
  const [tersimpan, setTersimpan] = useState(nilaiAwal);
  const [pending, startTransition] = useTransition();
  const aksi = useAksiGrid();

  // Isi massal dari header kolom: nilai sudah tersimpan di server, sel cukup ikut menampilkan.
  useEffect(
    () =>
      aksi?.dengar(pesertaProgramId, indikatorId, (n) => {
        setValue(String(n));
        setTersimpan(n);
      }),
    [aksi, pesertaProgramId, indikatorId],
  );

  const angka = keAngka(value);
  const valid = angka !== null;
  const predikat = angka !== null ? hitungPredikat(angka, skala) : null;

  function simpan() {
    if (angka === null || angka === tersimpan) return;
    const formData = new FormData();
    formData.set("nilai", String(angka));
    startTransition(async () => {
      const result = await simpanNilai(pesertaProgramId, indikatorId, {}, formData);
      if (result.error) toast.error(result.error);
      else setTersimpan(angka);
    });
  }

  return (
    <div className="flex items-center gap-1.5">
      <Input
        type="number"
        min={0}
        max={100}
        inputMode="numeric"
        className="h-8 w-16"
        value={value}
        disabled={pending}
        aria-label="Nilai"
        aria-invalid={value !== "" && !valid}
        onChange={(e) => {
          setValue(e.target.value);
          // Jumlah/rata-rata/rangking ikut berubah seketika, sebelum nilainya tersimpan.
          aksi?.lapor(pesertaProgramId, indikatorId, keAngka(e.target.value));
        }}
        onBlur={simpan}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
      {predikat ? <PredikatBadge predikat={predikat} /> : null}
    </div>
  );
}
