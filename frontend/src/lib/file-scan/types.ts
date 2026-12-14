import type { Severity } from "../constants";

export const MAX_SCAN_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_FILE_TEXT_LENGTH = 100_000;
export const MAX_PDF_PAGES = 30;
export const MAX_OCR_PAGES = 5;

export type ScanFileKind = "pdf" | "docx" | "image";

/** Temuan dari struktur file (bukan dari isi kalimat). */
export interface FileFinding {
  id: string;
  name: string;
  severity: Severity;
  weight: number;
  explanation: string;
}

export interface DocumentLink {
  url: string;
  /** Teks yang terlihat oleh pembaca untuk tautan ini (bila diketahui). */
  label?: string;
}

export interface Extraction {
  kind: ScanFileKind;
  text: string;
  links: DocumentLink[];
  findings: FileFinding[];
  /** Catatan tentang bagian file yang tidak bisa diperiksa. */
  limitations: string[];
  /** false bila ada bagian isi yang tidak terbaca, sehingga hasil "tanpa indikasi" tidak boleh diberikan. */
  complete: boolean;
  pages?: number;
  usedOcr: boolean;
}

export class FileScanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FileScanError";
  }
}
