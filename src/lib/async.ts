/**
 * `map` async dengan batas berapa yang jalan BERSAMAAN. Dipakai saat menghitung data rapor
 * banyak siswa sekaligus (leger, peringkat) biar nggak nge-flood koneksi Supabase, tapi tetap
 * jauh lebih cepat daripada 1-per-1 sekuensial. Urutan hasil sama dengan urutan `items`.
 */
export async function petaTerbatas<T, R>(items: T[], batas: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const hasil: R[] = new Array(items.length);
  let berikut = 0;
  async function pekerja() {
    while (berikut < items.length) {
      const i = berikut++;
      hasil[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(batas, items.length) }, pekerja));
  return hasil;
}
