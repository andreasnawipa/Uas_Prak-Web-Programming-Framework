import type { FileFinding, ScanFileKind } from "./types";
import { FileScanError, MAX_SCAN_FILE_BYTES } from "./types";

export type DetectedFormat = "pdf" | "zip" | "png" | "jpg" | "webp" | "bmp" | "gif" | "ole" | "exe" | "unknown";

const starts = (b: Uint8Array, sig: number[], offset = 0) => sig.every((v, i) => b[offset + i] === v);

/** Deteksi berdasarkan isi (magic bytes), bukan nama file. */
export function detectFormat(b: Uint8Array): DetectedFormat {
  if (starts(b, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf";
  if (starts(b, [0x50, 0x4b, 0x03, 0x04])) return "zip";
  if (starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (starts(b, [0xff, 0xd8, 0xff])) return "jpg";
  if (starts(b, [0x52, 0x49, 0x46, 0x46]) && starts(b, [0x57, 0x45, 0x42, 0x50], 8)) return "webp";
  if (starts(b, [0x42, 0x4d])) return "bmp";
  if (starts(b, [0x47, 0x49, 0x46, 0x38])) return "gif";
  if (starts(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return "ole";
  if (starts(b, [0x4d, 0x5a])) return "exe";
  return "unknown";
}

const EXPECTED: Record<string, DetectedFormat[]> = {
  pdf: ["pdf"], docx: ["zip"], docm: ["zip"], png: ["png"], jpg: ["jpg"], jpeg: ["jpg"], webp: ["webp"], bmp: ["bmp"], gif: ["gif"],
};
const EXECUTABLE_EXT = /\.(apk|exe|scr|msi|bat|cmd|com|jar|vbs|js|ps1|lnk|hta)$/i;
const DOUBLE_EXT = /\.(pdf|docx?|xlsx?|jpe?g|png|txt)\s*\.(apk|exe|scr|msi|bat|cmd|com|jar|vbs|js|ps1|lnk|hta)$/i;

/** Menentukan jenis file yang bisa dipindai dan temuan terkait nama/format. Melempar FileScanError bila tidak didukung. */
export function classifyFile(name: string, bytes: Uint8Array): { kind: ScanFileKind; findings: FileFinding[] } {
  if (bytes.length === 0) throw new FileScanError("File kosong.");
  if (bytes.length > MAX_SCAN_FILE_BYTES) throw new FileScanError(`Ukuran file maksimal ${MAX_SCAN_FILE_BYTES / 1024 / 1024} MB.`);

  const format = detectFormat(bytes);
  const ext = name.toLowerCase().split(".").pop() ?? "";

  if (format === "exe" || EXECUTABLE_EXT.test(name)) {
    throw new FileScanError("BERBAHAYA: ini file program/aplikasi (bukan dokumen atau gambar). Jangan dibuka atau dipasang bila berasal dari pesan yang tidak kamu minta.");
  }
  if (format === "ole") {
    throw new FileScanError("Format Word lama (.doc) atau dokumen berpassword tidak bisa dibaca. Buka di Word lalu simpan sebagai .docx tanpa password. Waspada: file .doc dari pengirim asing bisa berisi macro.");
  }

  let kind: ScanFileKind;
  if (format === "pdf") kind = "pdf";
  else if (format === "zip" && (ext === "docx" || ext === "docm" || ext === "dotx" || ext === "dotm")) kind = "docx";
  else if (format === "png" || format === "jpg" || format === "webp" || format === "bmp" || format === "gif") kind = "image";
  else throw new FileScanError("Jenis file tidak didukung. Gunakan PDF, Word (.docx), atau gambar (PNG, JPG, WEBP, BMP, GIF).");

  const findings: FileFinding[] = [];
  if (DOUBLE_EXT.test(name)) {
    findings.push({ id: "double-extension", name: "Ekstensi ganda", severity: "HIGH", weight: 35, explanation: "Nama file memakai dua ekstensi untuk menyamarkan jenis aslinya." });
  }
  const expected = EXPECTED[ext];
  if (expected && !expected.includes(format)) {
    const bothImages = kind === "image" && ["png", "jpg", "jpeg", "webp", "bmp", "gif"].includes(ext);
    if (!bothImages) {
      findings.push({ id: "extension-mismatch", name: "Ekstensi tidak sesuai isi file", severity: "HIGH", weight: 30, explanation: `Nama file berakhiran .${ext}, tetapi isinya bukan format tersebut.` });
    }
  }
  return { kind, findings };
}
