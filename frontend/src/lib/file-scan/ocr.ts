/*
 * OCR (membaca tulisan pada gambar) di browser memakai Tesseract.js.
 * Aset disalin ke /public/ocr oleh `scripts/setup-ocr.mjs` (otomatis saat npm install),
 * sehingga gambar tidak dikirim ke server mana pun.
 */
import { FileScanError } from "./types";

export interface OcrResult {
  text: string;
  confidence: number;
  /** false bila hasil bacaan terlalu buruk untuk dijadikan dasar kesimpulan. */
  reliable: boolean;
}
export interface OcrSession {
  recognize(image: Blob | HTMLCanvasElement): Promise<OcrResult>;
  close(): Promise<void>;
}

export const OCR_MIN_CONFIDENCE = 55;
const BASE = "/ocr";
const SETUP_HINT = "Mesin OCR belum terpasang. Jalankan `npm install` (atau `npm run setup:ocr`) lalu muat ulang.";

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function createOcrSession(onProgress: (msg: string) => void = () => {}): Promise<OcrSession> {
  let worker: any;
  try {
    const url = `${BASE}/tesseract.esm.min.js`;
    const mod: any = await import(/* webpackIgnore: true */ url);
    const createWorker = mod.createWorker ?? mod.default?.createWorker;
    // errorHandler + race: tanpa ini, kegagalan di dalam worker bisa membuat proses menggantung.
    let fail: (e: unknown) => void = () => {};
    const failed = new Promise<never>((_, reject) => { fail = reject; });
    const timer = setTimeout(() => fail(new Error("timeout")), 90_000);
    try {
      worker = await Promise.race([
        createWorker(["ind", "eng"], 1, {
          workerPath: `${BASE}/worker.min.js`,
          corePath: `${BASE}/core`,
          langPath: `${BASE}/lang`,
          workerBlobURL: false,
          errorHandler: (e: unknown) => fail(e),
          logger: (m: any) => {
            if (m?.status === "recognizing text") onProgress(`Membaca tulisan pada gambar… ${Math.round((m.progress ?? 0) * 100)}%`);
          },
        }),
        failed,
      ]);
    } finally {
      clearTimeout(timer);
    }
  } catch {
    throw new FileScanError(SETUP_HINT);
  }
  return {
    async recognize(image) {
      const { data } = await worker.recognize(image);
      const text = String(data?.text ?? "");
      const confidence = Number(data?.confidence ?? 0);
      return { text, confidence, reliable: confidence >= OCR_MIN_CONFIDENCE };
    },
    async close() {
      await worker?.terminate();
    },
  };
}
