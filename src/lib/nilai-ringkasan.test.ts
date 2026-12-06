import { describe, expect, it } from "vitest";
import { formatAngka, hitungRangking, ringkasBaris } from "./nilai-ringkasan";

const kolom = [
  { id: "a", bobot: 1 },
  { id: "b", bobot: 1 },
  { id: "c", bobot: 1 },
];

describe("ringkasBaris", () => {
  it("jumlah, rata-rata, dan lengkap saat semua terisi", () => {
    expect(ringkasBaris({ a: 90, b: 80, c: 85 }, kolom)).toEqual({
      jumlah: 255,
      rataRata: 85,
      terisi: 3,
      total: 3,
      lengkap: true,
    });
  });

  it("belum lengkap: rata-rata dari yang terisi saja", () => {
    const r = ringkasBaris({ a: 90, b: null }, kolom);
    expect(r.jumlah).toBe(90);
    expect(r.rataRata).toBe(90);
    expect(r.terisi).toBe(1);
    expect(r.lengkap).toBe(false);
  });

  it("belum ada nilai sama sekali", () => {
    expect(ringkasBaris({}, kolom)).toEqual({ jumlah: 0, rataRata: null, terisi: 0, total: 3, lengkap: false });
  });

  it("rata-rata berbobot, sama dengan rumus nilai akhir rapor (tanpa pembulatan)", () => {
    const r = ringkasBaris({ a: 100, b: 50 }, [
      { id: "a", bobot: 3 },
      { id: "b", bobot: 1 },
    ]);
    expect(r.rataRata).toBe(87.5);
    expect(r.jumlah).toBe(150);
  });

  it("nilai 0 tetap dihitung sebagai terisi", () => {
    const r = ringkasBaris({ a: 0, b: 100, c: 50 }, kolom);
    expect(r.lengkap).toBe(true);
    expect(r.rataRata).toBe(50);
  });

  it("tanpa indikator tidak dianggap lengkap", () => {
    expect(ringkasBaris({}, []).lengkap).toBe(false);
  });
});

describe("hitungRangking", () => {
  it("rangking dihitung terpisah per angkatan", () => {
    const r = hitungRangking([
      { id: "A7", grup: 7, skor: 80 },
      { id: "B7", grup: 7, skor: 90 },
      { id: "A8", grup: 8, skor: 99 },
    ]);
    expect(r.get("B7")).toEqual({ peringkat: 1, dari: 2 });
    expect(r.get("A7")).toEqual({ peringkat: 2, dari: 2 });
    expect(r.get("A8")).toEqual({ peringkat: 1, dari: 1 });
  });

  it("yang belum lengkap tidak dirangking dan tidak ikut dihitung", () => {
    const r = hitungRangking([
      { id: "A", grup: 7, skor: 80 },
      { id: "B", grup: 7, skor: null },
    ]);
    expect(r.get("A")).toEqual({ peringkat: 1, dari: 1 });
    expect(r.has("B")).toBe(false);
  });

  it("nilai sama persis berbagi rangking (1, 2, 2, 4)", () => {
    const r = hitungRangking([
      { id: "A", grup: 7, skor: 95 },
      { id: "B", grup: 7, skor: 90 },
      { id: "C", grup: 7, skor: 90 },
      { id: "D", grup: 7, skor: 80 },
    ]);
    expect([r.get("A"), r.get("B"), r.get("C"), r.get("D")].map((x) => x?.peringkat)).toEqual([1, 2, 2, 4]);
  });

  it("selisih desimal tetap membedakan rangking", () => {
    const r = hitungRangking([
      { id: "A", grup: null, skor: 86.67 },
      { id: "B", grup: null, skor: 86.33 },
    ]);
    expect(r.get("A")?.peringkat).toBe(1);
    expect(r.get("B")?.peringkat).toBe(2);
  });
});

describe("formatAngka", () => {
  it("format Indonesia, maksimal 2 desimal", () => {
    expect(formatAngka(86.5)).toBe("86,5");
    expect(formatAngka(90)).toBe("90");
    expect(formatAngka(86.666666)).toBe("86,67");
  });
});
