// Ringkasan per baris di grid Input Nilai: jumlah, rata-rata, rangking. Modul murni (tanpa
// Next/Supabase) karena dipakai langsung di browser saat guru mengetik, dan supaya bisa di-unit-test.
//
// Konsisten dengan rapor & menu 3 Besar:
// - rata-rata = rata-rata BERBOBOT (rumus nilai akhir rapor, hitungNilaiAkhirStandar) tapi tanpa pembulatan;
// - rangking hanya untuk peserta yang nilainya LENGKAP, dihitung per angkatan (kelas VII/VIII/IX),
//   model kompetisi "1, 2, 2, 4" untuk nilai yang sama persis.

const EPS = 1e-9;

export type RingkasanBaris = {
  jumlah: number;
  /** null kalau belum ada nilai sama sekali. */
  rataRata: number | null;
  terisi: number;
  /** Jumlah indikator yang berlaku untuk peserta ini. */
  total: number;
  lengkap: boolean;
};

export function ringkasBaris(
  nilai: Record<string, number | null | undefined>,
  kolom: { id: string; bobot: number }[],
): RingkasanBaris {
  let jumlah = 0;
  let totalBobot = 0;
  let totalBerbobot = 0;
  let terisi = 0;
  for (const k of kolom) {
    const n = nilai[k.id];
    if (n == null) continue;
    terisi++;
    jumlah += n;
    totalBobot += k.bobot;
    totalBerbobot += n * k.bobot;
  }
  return {
    jumlah,
    rataRata: terisi > 0 && totalBobot > 0 ? totalBerbobot / totalBobot : null,
    terisi,
    total: kolom.length,
    lengkap: kolom.length > 0 && terisi === kolom.length,
  };
}

export type Rangking = { peringkat: number; dari: number };

/**
 * Rangking per grup (angkatan). Peserta dengan `skor: null` (belum lengkap) tidak dirangking dan
 * tidak dihitung dalam `dari`.
 */
export function hitungRangking(baris: { id: string; grup: number | null; skor: number | null }[]): Map<string, Rangking> {
  const perGrup = new Map<number | null, { id: string; skor: number }[]>();
  for (const b of baris) {
    if (b.skor == null) continue;
    const g = perGrup.get(b.grup) ?? [];
    g.push({ id: b.id, skor: b.skor });
    perGrup.set(b.grup, g);
  }

  const hasil = new Map<string, Rangking>();
  for (const anggota of perGrup.values()) {
    for (const a of anggota) {
      const lebihTinggi = anggota.filter((lain) => lain.skor > a.skor + EPS).length;
      hasil.set(a.id, { peringkat: lebihTinggi + 1, dari: anggota.length });
    }
  }
  return hasil;
}

/** 86.5 -> "86,5"; 90 -> "90"; maksimal 2 angka di belakang koma. */
export function formatAngka(n: number): string {
  return n.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}
