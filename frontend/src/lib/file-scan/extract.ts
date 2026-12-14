import { classifyFile } from "./detect";
import { extractDocx } from "./docx";
import { extractPdf } from "./pdf";
import { createOcrSession } from "./ocr";
import { FileScanError, MAX_SCAN_FILE_BYTES, type Extraction } from "./types";

/** Membaca satu file sepenuhnya di browser. Isi file tidak diunggah. */
export async function extractFile(file: File, onProgress: (msg: string) => void): Promise<Extraction> {
  if (file.size > MAX_SCAN_FILE_BYTES) throw new FileScanError(`Ukuran file maksimal ${MAX_SCAN_FILE_BYTES / 1024 / 1024} MB.`);
  onProgress("Memeriksa jenis file…");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { kind, findings } = classifyFile(file.name, bytes);

  let result: Extraction;
  if (kind === "pdf") {
    result = await extractPdf(bytes, () => createOcrSession(onProgress), onProgress);
  } else if (kind === "docx") {
    onProgress("Membaca dokumen Word…");
    result = await extractDocx(bytes);
  } else {
    onProgress("Menyiapkan OCR (pertama kali bisa agak lama)…");
    const ocr = await createOcrSession(onProgress);
    try {
      const r = await ocr.recognize(file);
      result = {
        kind: "image",
        text: r.text.trim(),
        links: [],
        findings: [],
        limitations: [
          "Teks dibaca dengan OCR sehingga bisa ada huruf yang salah. Logo, wajah, kode QR, dan keaslian foto tidak diperiksa.",
          ...(r.reliable ? [] : [`Gambar sulit dibaca (keyakinan OCR ${Math.round(r.confidence)}%).`]),
        ],
        complete: r.reliable,
        usedOcr: true,
      };
    } catch (e) {
      if (e instanceof FileScanError) throw e;
      throw new FileScanError("Gambar tidak bisa dibaca. Coba file PNG atau JPG yang lebih jelas.");
    } finally {
      await ocr.close();
    }
  }
  return { ...result, findings: [...findings, ...result.findings] };
}
