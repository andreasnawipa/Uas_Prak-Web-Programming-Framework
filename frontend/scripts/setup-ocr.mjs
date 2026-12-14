// Menyalin aset Tesseract.js dari node_modules ke public/ocr agar OCR berjalan tanpa CDN.
import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const nm = path.join(root, "node_modules");
const out = path.join(root, "public", "ocr");

function copy(from, to) {
  if (!existsSync(from)) throw new Error(`tidak ditemukan: ${path.relative(root, from)}`);
  mkdirSync(path.dirname(to), { recursive: true });
  copyFileSync(from, to);
}

function langFile(lang) {
  const base = path.join(nm, "@tesseract.js-data", lang);
  for (const dir of ["4.0.0_best_int", "4.0.0"]) {
    const file = path.join(base, dir, `${lang}.traineddata.gz`);
    if (existsSync(file)) return file;
  }
  throw new Error(`data bahasa "${lang}" tidak ditemukan`);
}

try {
  copy(path.join(nm, "tesseract.js", "dist", "tesseract.esm.min.js"), path.join(out, "tesseract.esm.min.js"));
  copy(path.join(nm, "tesseract.js", "dist", "worker.min.js"), path.join(out, "worker.min.js"));
  const core = path.join(nm, "tesseract.js-core");
  if (!existsSync(core)) throw new Error("tidak ditemukan: node_modules/tesseract.js-core");
  for (const f of readdirSync(core)) {
    if (/^tesseract-core.*\.(js|wasm)$/.test(f)) copy(path.join(core, f), path.join(out, "core", f));
  }
  for (const lang of ["ind", "eng"]) copy(langFile(lang), path.join(out, "lang", `${lang}.traineddata.gz`));
  console.log("✓ aset OCR disalin ke public/ocr");
} catch (e) {
  // Tidak menggagalkan install/build: PDF teks dan Word tetap berfungsi tanpa OCR.
  console.warn(`! OCR belum siap (${e.message}). Jalankan "npm install" lalu "npm run setup:ocr".`);
}
