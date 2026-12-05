import { describe, expect, it } from "vitest";
import {
  nilaiLengkap,
  peringkatPerTingkat,
  skorPresisi,
  susunPeringkat,
  type CalonPeringkat,
  type DataNilaiPeringkat,
} from "./peringkat";

const calon = (nama: string, nilaiAkhir: number, skor = nilaiAkhir): CalonPeringkat => ({
  pesertaProgramId: nama,
  nama,
  nis: nama,
  kelas: null,
  kelompok: null,
  nilaiAkhir,
  skorPresisi: skor,
  predikat: null,
});

const ringkas = (hasil: ReturnType<typeof susunPeringkat>) => hasil.map((b) => `${b.peringkat}:${b.nama}`);

describe("susunPeringkat", () => {
  it("mengambil 3 nilai tertinggi berurutan", () => {
    const hasil = susunPeringkat([calon("A", 80), calon("B", 95), calon("C", 70), calon("D", 88)]);
    expect(ringkas(hasil)).toEqual(["1:B", "2:D", "3:A"]);
  });

  it("nilai akhir sama diputus nilai sebelum pembulatan", () => {
    const hasil = susunPeringkat([calon("A", 90, 89.6), calon("B", 90, 90.4), calon("C", 85)]);
    expect(ringkas(hasil)).toEqual(["1:B", "2:A", "3:C"]);
    expect(hasil[0].diputusPresisi).toBe(true);
    expect(hasil[1].diputusPresisi).toBe(true);
    expect(hasil[2].diputusPresisi).toBe(false);
  });

  it("seri total berbagi peringkat dan semua yang masuk 3 besar ikut tampil", () => {
    const hasil = susunPeringkat([calon("A", 95), calon("B", 90), calon("C", 90), calon("D", 90), calon("E", 80)]);
    expect(ringkas(hasil)).toEqual(["1:A", "2:B", "2:C", "2:D"]);
    expect(hasil.filter((b) => b.seri).map((b) => b.nama)).toEqual(["B", "C", "D"]);
  });

  it("seri di peringkat 3 menampilkan semua yang seri", () => {
    const hasil = susunPeringkat([calon("A", 95), calon("B", 92), calon("C", 85), calon("D", 85), calon("E", 80)]);
    expect(ringkas(hasil)).toEqual(["1:A", "2:B", "3:C", "3:D"]);
  });

  it("peringkat model kompetisi: setelah dua juara 1, berikutnya peringkat 3", () => {
    const hasil = susunPeringkat([calon("A", 95), calon("B", 95), calon("C", 90), calon("D", 85)]);
    expect(ringkas(hasil)).toEqual(["1:A", "1:B", "3:C"]);
  });

  it("peserta kurang dari 3 dan daftar kosong", () => {
    expect(ringkas(susunPeringkat([calon("A", 70)]))).toEqual(["1:A"]);
    expect(susunPeringkat([])).toEqual([]);
  });
});

describe("peringkatPerTingkat", () => {
  it("juara dihitung terpisah per angkatan, urut VII-VIII-IX lalu tanpa kelas", () => {
    const hasil = peringkatPerTingkat([
      { tingkat: 9, calon: calon("I1", 99) },
      { tingkat: 7, calon: calon("A", 80) },
      { tingkat: 7, calon: calon("B", 85) },
      { tingkat: null, calon: calon("X", 100) },
      { tingkat: 8, calon: calon("H1", 70) },
      { tingkat: 7, calon: null },
    ]);
    expect(hasil.map((t) => t.tingkat)).toEqual([7, 8, 9, null]);
    expect(ringkas(hasil[0].juara)).toEqual(["1:B", "2:A"]);
    expect(hasil[0].jumlahPeserta).toBe(3);
    expect(hasil[0].belumLengkap).toBe(1);
    // nilai 99 kelas IX tidak menggeser juara kelas VII
    expect(ringkas(hasil[2].juara)).toEqual(["1:I1"]);
  });

  it("angkatan yang semua pesertanya belum lengkap tetap muncul dengan juara kosong", () => {
    const hasil = peringkatPerTingkat([{ tingkat: 8, calon: null }]);
    expect(hasil).toEqual([{ tingkat: 8, juara: [], jumlahPeserta: 1, belumLengkap: 1 }]);
  });
});

const data = (over: Partial<DataNilaiPeringkat>): DataNilaiPeringkat => ({
  program: { jenis: "standar" },
  indikator: [
    { nilai: 90, bobot: 1 },
    { nilai: 85, bobot: 1 },
  ],
  nilai_akhir: 88,
  predikat: "B",
  ...over,
});

describe("nilaiLengkap", () => {
  it("lengkap kalau semua indikator terisi", () => {
    expect(nilaiLengkap(data({}))).toBe(true);
  });

  it("tidak lengkap kalau ada indikator kosong, tidak ada indikator, atau nilai akhir kosong", () => {
    expect(nilaiLengkap(data({ indikator: [{ nilai: 100, bobot: 1 }, { nilai: null, bobot: 1 }] }))).toBe(false);
    expect(nilaiLengkap(data({ indikator: [] }))).toBe(false);
    expect(nilaiLengkap(data({ nilai_akhir: null }))).toBe(false);
  });

  it("tahfidz butuh minimal satu hafalan yang sudah dinilai", () => {
    expect(nilaiLengkap(data({ program: { jenis: "tahfidz" }, tahfidz: { hafalan: [{ nilai: null }] } }))).toBe(false);
    expect(nilaiLengkap(data({ program: { jenis: "tahfidz" }, tahfidz: { hafalan: [{ nilai: 90 }] } }))).toBe(true);
  });
});

describe("skorPresisi", () => {
  it("standar: rata-rata berbobot tanpa pembulatan", () => {
    expect(skorPresisi(data({ indikator: [{ nilai: 100, bobot: 3 }, { nilai: 50, bobot: 1 }] }), 60)).toBe(87.5);
  });

  it("tahfidz: bobot hafalan x rata-rata hafalan + sisanya x kualitas", () => {
    const d = data({
      program: { jenis: "tahfidz" },
      indikator: [{ nilai: 80, bobot: 1 }],
      tahfidz: { hafalan: [{ nilai: 91 }, { nilai: 90 }, { nilai: null }] },
    });
    // hafalan 90.5 * 0.6 + kualitas 80 * 0.4 = 54.3 + 32 = 86.3
    expect(skorPresisi(d, 60)).toBeCloseTo(86.3, 10);
  });
});
