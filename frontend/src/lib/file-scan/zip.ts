import { FileScanError } from "./types";

/** Pembaca ZIP minimal (cukup untuk .docx). Memakai DecompressionStream bawaan browser / Node ≥ 20. */
export interface ZipEntry {
  name: string;
  method: number;
  compressedSize: number;
  size: number;
  offset: number;
}

const MAX_ENTRIES = 5000;
const MAX_ENTRY_BYTES = 15 * 1024 * 1024; // perlindungan "zip bomb"

export function listZip(b: Uint8Array): ZipEntry[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let eocd = -1;
  for (let i = b.length - 22; i >= 0 && i >= b.length - 22 - 0xffff; i--) {
    if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new FileScanError("File Word rusak atau tidak lengkap.");
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  if (count > MAX_ENTRIES) throw new FileScanError("Struktur file tidak wajar (terlalu banyak bagian).");

  const entries: ZipEntry[] = [];
  const decoder = new TextDecoder();
  for (let i = 0; i < count; i++) {
    if (p + 46 > b.length || v.getUint32(p, true) !== 0x02014b50) throw new FileScanError("File Word rusak atau tidak lengkap.");
    const nameLen = v.getUint16(p + 28, true);
    entries.push({
      name: decoder.decode(b.subarray(p + 46, p + 46 + nameLen)),
      method: v.getUint16(p + 10, true),
      compressedSize: v.getUint32(p + 20, true),
      size: v.getUint32(p + 24, true),
      offset: v.getUint32(p + 42, true),
    });
    p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return entries;
}

export async function readEntry(b: Uint8Array, e: ZipEntry): Promise<Uint8Array> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (e.offset + 30 > b.length || v.getUint32(e.offset, true) !== 0x04034b50) throw new FileScanError("File Word rusak atau tidak lengkap.");
  const start = e.offset + 30 + v.getUint16(e.offset + 26, true) + v.getUint16(e.offset + 28, true);
  if (start + e.compressedSize > b.length) throw new FileScanError("File Word rusak atau tidak lengkap.");
  const raw = b.slice(start, start + e.compressedSize);
  if (e.method === 0) {
    if (raw.length > MAX_ENTRY_BYTES) throw new FileScanError("Isi file terlalu besar untuk diperiksa.");
    return raw;
  }
  if (e.method !== 8) throw new FileScanError("Metode kompresi file tidak didukung.");

  const reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_ENTRY_BYTES) {
        await reader.cancel();
        throw new FileScanError("Isi file terlalu besar untuk diperiksa.");
      }
      chunks.push(value);
    }
  } catch (err) {
    if (err instanceof FileScanError) throw err;
    throw new FileScanError("File Word rusak atau tidak lengkap.");
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}
