/** Pengacakan sesi latihan (fungsi murni agar mudah diuji). */
export type Random = () => number;

/** Fisher–Yates; tidak mengubah array asal. */
export function shuffle<T>(items: readonly T[], random: Random = Math.random): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Memilih `count` soal secara acak (semua bila `count` tidak diisi) dan mengacak urutan pilihan jawabannya. */
export function buildSession<O, T extends { options: O[] }>(scenarios: readonly T[], count?: number, random: Random = Math.random): T[] {
  return shuffle(scenarios, random)
    .slice(0, count && count > 0 ? count : scenarios.length)
    .map((s) => ({ ...s, options: shuffle(s.options, random) }));
}
