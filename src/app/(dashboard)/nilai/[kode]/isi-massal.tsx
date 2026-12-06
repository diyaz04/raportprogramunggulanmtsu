"use client";

import { useState, useTransition } from "react";
import { CopyCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { isiNilaiMassal, type ModeIsiMassal } from "./actions";
import { useAksiGrid } from "./ringkasan-nilai";

/**
 * Kotak "isi semua" di header satu kolom indikator: satu nilai untuk semua peserta yang tampil
 * (yang indikatornya berlaku). Selalu lewat konfirmasi: isi yang kosong saja, atau timpa semua.
 */
export function IsiMassal({
  programId,
  periodeId,
  indikatorId,
  indikatorNama,
  pesertaIds,
  cakupan,
}: {
  programId: string;
  periodeId: string;
  indikatorId: string;
  indikatorNama: string;
  /** Peserta yang tampil di tabel dan indikator ini berlaku untuknya. */
  pesertaIds: string[];
  /** Mis. "Kelas VII" atau "semua tingkat", untuk teks konfirmasi. */
  cakupan: string;
}) {
  const aksi = useAksiGrid();
  const [teks, setTeks] = useState("");
  const [buka, setBuka] = useState(false);
  const [sudahTerisi, setSudahTerisi] = useState(0);
  const [pending, startTransition] = useTransition();

  const nilai = teks.trim() === "" ? null : Number(teks);
  const valid = nilai !== null && Number.isInteger(nilai) && nilai >= 0 && nilai <= 100;
  const jumlah = pesertaIds.length;
  const kosong = jumlah - sudahTerisi;

  function mulai() {
    if (!valid || jumlah === 0) return;
    setSudahTerisi(pesertaIds.filter((id) => aksi?.bacaNilai(id, indikatorId) != null).length);
    setBuka(true);
  }

  function terapkan(mode: ModeIsiMassal) {
    if (!valid || nilai === null) return;
    startTransition(async () => {
      const hasil = await isiNilaiMassal(programId, periodeId, indikatorId, pesertaIds, nilai, mode);
      if (hasil.error) {
        toast.error(hasil.error);
        return;
      }
      if (hasil.diisi?.length) aksi?.aturMassal(indikatorId, hasil.diisi, nilai);
      toast.success(hasil.message ?? "Nilai diisi");
      setBuka(false);
      setTeks("");
    });
  }

  return (
    <>
      <div className="mt-1 flex items-center gap-1">
        <Input
          type="number"
          min={0}
          max={100}
          inputMode="numeric"
          placeholder="Isi semua"
          aria-label={`Isi semua nilai ${indikatorNama}`}
          className="h-7 w-[4.5rem] px-1.5 text-xs font-normal"
          value={teks}
          aria-invalid={teks !== "" && !valid}
          disabled={jumlah === 0}
          onChange={(e) => setTeks(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              mulai();
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          disabled={!valid || jumlah === 0}
          title={`Isi nilai ini ke ${jumlah} peserta`}
          aria-label={`Terapkan ke semua peserta untuk ${indikatorNama}`}
          onClick={mulai}
        >
          <CopyCheck />
        </Button>
      </div>

      <Dialog open={buka} onOpenChange={(o) => !pending && setBuka(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Isi nilai {nilai} untuk {indikatorNama}?
            </DialogTitle>
            <DialogDescription>
              Berlaku untuk {jumlah} peserta yang tampil di tabel ({cakupan}). {sudahTerisi} di antaranya sudah punya
              nilai.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:flex-wrap">
            <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>Batal</DialogClose>
            <Button type="button" variant="outline" disabled={pending || sudahTerisi === 0} onClick={() => terapkan("timpa")}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              Timpa semua ({jumlah})
            </Button>
            <Button type="button" disabled={pending || kosong === 0} onClick={() => terapkan("kosong")}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              Isi yang kosong saja ({kosong})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
