import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { SAFETY_GUIDES } from "../src/lib/safety-guides";

describe("panduan keamanan", () => {
  it("ID panduan dan butir sama dengan yang dikenal backend", () => {
    const backend = JSON.parse(readFileSync("../backend/internal/seeddata/guides.json", "utf8")) as { id: string; items: { id: string }[] }[];
    const ids = (guides: { id: string; items: { id: string }[] }[]) => guides.map((g) => [g.id, g.items.map((i) => i.id)]);
    assert.deepEqual(ids(SAFETY_GUIDES as unknown as typeof backend), ids(backend));
  });
});
