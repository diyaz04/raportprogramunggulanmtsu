"use client";

import { RefreshCw } from "lucide-react";
import { Field, FormDialog } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { refreshKopRaporTerkunci } from "./actions";

export function RefreshKopRaporDialog({ daftarPeriode }: { daftarPeriode: { id: string; label: string }[] }) {
  return (
    <FormDialog
      trigger={
        <Button variant="outline" size="sm">
          <RefreshCw /> Perbarui Kop Rapor Terkunci
        </Button>
      }
      title="Perbarui kop rapor yang sudah terkunci"
      description="Rapor yang SUDAH TERKUNCI di periode terpilih (lintas semua program) akan disinkronkan ke nama madrasah, alamat, kepala madrasah, logo, watermark, dan tanggal rapor yang terbaru. Nilai akhir, predikat, indikator, dan catatan narasi siswa TIDAK berubah."
      action={refreshKopRaporTerkunci}
      submitLabel="Perbarui sekarang"
    >
      <Field label="Periode" htmlFor="periode_id">
        <NativeSelect id="periode_id" name="periode_id" className="w-full" required>
          {daftarPeriode.map((p) => (
            <NativeSelectOption key={p.id} value={p.id}>
              {p.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
    </FormDialog>
  );
}
