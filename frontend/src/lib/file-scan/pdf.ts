/* Hanya dijalankan di browser. pdf.js disajikan dari /public/vendor/pdfjs (tanpa CDN). */
import { FileScanError, MAX_FILE_TEXT_LENGTH, MAX_OCR_PAGES, MAX_PDF_PAGES, type DocumentLink, type Extraction, type FileFinding } from "./types";
import type { OcrSession } from "./ocr";

const BASE = "/vendor/pdfjs/";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function loadPdfJs(): Promise<any> {
  const url = `${BASE}pdf.min.mjs`;
  try {
    const lib: any = await import(/* webpackIgnore: true */ url);
    lib.GlobalWorkerOptions.workerSrc = `${BASE}pdf.worker.min.mjs`;
    return lib;
  } catch {
    throw new FileScanError("Pembaca PDF gagal dimuat. Muat ulang halaman, atau gunakan browser versi terbaru.");
  }
}

export async function extractPdf(bytes: Uint8Array, createOcr: () => Promise<OcrSession>, onProgress: (msg: string) => void): Promise<Extraction> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({
    data: bytes.slice(),
    cMapUrl: `${BASE}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${BASE}standard_fonts/`,
    wasmUrl: `${BASE}wasm/`,
    isEvalSupported: false,
  });
  let ocr: OcrSession | null = null;
  try {
    let doc: any;
    try {
      doc = await task.promise;
    } catch (e: any) {
      if (e?.name === "PasswordException") throw new FileScanError("PDF dikunci password sehingga tidak bisa diperiksa. Waspadai PDF berpassword dari pengirim yang tidak kamu kenal.");
      throw new FileScanError("PDF rusak atau tidak bisa dibaca.");
    }

    const links: DocumentLink[] = [];
    const findings: FileFinding[] = [];
    const limitations: string[] = [];
    const texts: string[] = [];
    const scanned: number[] = [];
    let complete = true;
    let hasScript = false;

    const jsActions = await doc.getJSActions();
    if (jsActions && Object.keys(jsActions).length) hasScript = true;
    const openAction = await doc.getOpenAction();
    if (openAction?.action === "Launch") hasScript = true;

    const pages = Math.min(doc.numPages, MAX_PDF_PAGES);
    if (doc.numPages > MAX_PDF_PAGES) {
      complete = false;
      limitations.push(`Hanya ${MAX_PDF_PAGES} dari ${doc.numPages} halaman yang diperiksa.`);
    }
    for (let n = 1; n <= pages; n++) {
      onProgress(`Membaca halaman ${n} dari ${pages}…`);
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const text = content.items.map((i: any) => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : "")).join("");
      texts.push(text);
      if (text.replace(/\s+/g, "").length < 20) scanned.push(n);
      if (await page.getJSActions()) hasScript = true;
      for (const a of await page.getAnnotations()) {
        const url: string | undefined = a.unsafeUrl || a.url;
        if (url) links.push({ url });
        if (a.actions && Object.keys(a.actions).length) hasScript = true;
        if (a.file) findings.push({ id: "attachment", name: "Ada file terlampir di PDF", severity: "MEDIUM", weight: 25, explanation: "PDF menyimpan file lain di dalamnya. Jangan membukanya bila pengirim tidak jelas." });
      }
    }

    // Halaman tanpa teks (hasil scan/foto) dibaca dengan OCR.
    let usedOcr = false;
    if (scanned.length) {
      const targets = scanned.slice(0, MAX_OCR_PAGES);
      try {
        ocr = await createOcr();
        for (const n of targets) {
          onProgress(`OCR halaman ${n}…`);
          const page = await doc.getPage(n);
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: Math.min(2.5, 2000 / Math.max(base.width, base.height)) });
          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
          const result = await ocr.recognize(canvas);
          usedOcr = true;
          texts[n - 1] = `${texts[n - 1]}\n${result.text}`;
          if (!result.reliable) complete = false;
        }
        if (scanned.length > targets.length) {
          complete = false;
          limitations.push(`OCR dibatasi ${MAX_OCR_PAGES} halaman; ${scanned.length - targets.length} halaman bergambar tidak dibaca.`);
        }
        if (usedOcr) limitations.push("Sebagian teks dibaca dengan OCR sehingga bisa ada huruf yang salah.");
      } catch (e) {
        complete = false;
        limitations.push(`${scanned.length} halaman tidak punya teks dan tidak bisa dibaca. ${e instanceof Error ? e.message : ""}`.trim());
      }
    }

    const attachments = await doc.getAttachments();
    const attachmentNames: string[] = attachments
      ? (attachments instanceof Map ? Array.from(attachments.values()) : Object.values(attachments)).map((a: any) => String(a?.filename ?? ""))
      : [];
    if (attachmentNames.length) {
      const dangerous = attachmentNames.some((f) => /\.(apk|exe|scr|msi|bat|cmd|com|jar|vbs|js|ps1|lnk|hta|docm|xlsm)$/i.test(f));
      findings.push({
        id: "attachment",
        name: dangerous ? "Ada file program terlampir di PDF" : "Ada file terlampir di PDF",
        severity: dangerous ? "HIGH" : "MEDIUM",
        weight: dangerous ? 60 : 25,
        explanation: "PDF menyimpan file lain di dalamnya. Isinya tidak diperiksa; jangan membukanya bila pengirim tidak jelas.",
      });
    }
    if (hasScript) {
      findings.push({ id: "pdf-script", name: "PDF menjalankan skrip atau aksi otomatis", severity: "MEDIUM", weight: 30, explanation: "Formulir resmi kadang memakai skrip, tetapi PDF dari pengirim asing yang berisi aksi otomatis perlu diwaspadai." });
    }

    let text = texts.join("\n").trim();
    if (text.length > MAX_FILE_TEXT_LENGTH) {
      text = text.slice(0, MAX_FILE_TEXT_LENGTH);
      complete = false;
      limitations.push(`Hanya ${MAX_FILE_TEXT_LENGTH.toLocaleString("id-ID")} karakter pertama yang diperiksa.`);
    }
    const unique = findings.filter((f, i) => findings.findLastIndex((x) => x.id === f.id) === i);
    return { kind: "pdf", text, links, findings: unique, limitations, complete, pages: doc.numPages, usedOcr };
  } finally {
    await ocr?.close();
    await task.destroy();
  }
}
