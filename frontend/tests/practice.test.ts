import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSession, shuffle } from "../src/lib/practice";

const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

describe("pengacakan latihan", () => {
  const items = Array.from({ length: 20 }, (_, i) => ({ id: i, options: [1, 2, 3, 4] }));
  it("tidak mengubah array asal dan tidak kehilangan elemen", () => {
    const src = [1, 2, 3, 4, 5];
    const out = shuffle(src, seeded(7));
    assert.deepEqual(src, [1, 2, 3, 4, 5]);
    assert.deepEqual([...out].sort(), src);
  });
  it("mengambil sejumlah soal unik dan mengacak pilihan", () => {
    const s = buildSession(items, 5, seeded(3));
    assert.equal(s.length, 5);
    assert.equal(new Set(s.map((x) => x.id)).size, 5);
    for (const x of s) assert.deepEqual([...x.options].sort(), [1, 2, 3, 4]);
    assert.deepEqual(items[0].options, [1, 2, 3, 4]);
  });
  it("tanpa jumlah = semua soal; jumlah berlebih tidak menggandakan", () => {
    assert.equal(buildSession(items).length, 20);
    assert.equal(buildSession(items, 99).length, 20);
  });
  it("hasil berbeda antar sesi", () => {
    assert.notDeepEqual(buildSession(items, 20, seeded(1)).map((x) => x.id), buildSession(items, 20, seeded(99)).map((x) => x.id));
  });
});
