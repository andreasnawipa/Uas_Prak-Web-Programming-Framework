import { listZip, readEntry, type ZipEntry } from "./zip";
import { FileScanError, MAX_FILE_TEXT_LENGTH, type DocumentLink, type Extraction, type FileFinding } from "./types";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

export function decodeXml(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e: string) => {
    if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? m;
    const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : m;
  });
}

/** Mengambil teks yang terlihat dari XML WordprocessingML. */
export function wordXmlToText(xml: string): string {
  let out = "";
  const re = /<w:(t|instrText|delText)(?:\s[^>]*)?>([^<]*)<\/w:\1>|<w:(tab|br|cr)\b[^>]*\/>|<\/w:p>/g;
  for (let m = re.exec(xml); m; m = re.exec(xml)) {
    if (m[1] === "t") out += decodeXml(m[2]);
    else if (m[3]) out += m[3] === "tab" ? " " : "\n";
    else if (!m[1]) out += "\n";
  }
  return out.replace(/\n{3,}/g, "\n\n").trim();
}

function attr(tag: string, name: string): string | undefined {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`));
  return m ? decodeXml(m[1] ?? m[2]) : undefined;
}

interface Relationship { id: string; type: string; target: string; external: boolean }

export function parseRelationships(xml: string): Relationship[] {
  return (xml.match(/<Relationship\b[^>]*>/g) ?? []).map((tag) => ({
    id: attr(tag, "Id") ?? "",
    type: attr(tag, "Type") ?? "",
    target: attr(tag, "Target") ?? "",
    external: attr(tag, "TargetMode") === "External",
  }));
}

export async function extractDocx(bytes: Uint8Array): Promise<Extraction> {
  const entries = listZip(bytes);
  const byName = new Map(entries.map((e) => [e.name, e]));
  if (!byName.has("word/document.xml")) throw new FileScanError("File ini bukan dokumen Word (.docx) yang valid.");

  const decoder = new TextDecoder();
  const read = async (e: ZipEntry) => decoder.decode(await readEntry(bytes, e));

  const parts = entries.filter((e) => /^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/.test(e.name));
  parts.sort((a, b) => Number(b.name === "word/document.xml") - Number(a.name === "word/document.xml"));

  const texts: string[] = [];
  const links: DocumentLink[] = [];
  const findings: FileFinding[] = [];
  const limitations: string[] = [];
  const add = (f: FileFinding) => { if (!findings.some((x) => x.id === f.id)) findings.push(f); };

  for (const part of parts) {
    const xml = await read(part);
    texts.push(wordXmlToText(xml));

    const relEntry = byName.get(part.name.replace(/^word\//, "word/_rels/") + ".rels");
    const rels = relEntry ? parseRelationships(await read(relEntry)) : [];
    const targets = new Map(rels.filter((r) => r.external && /\/hyperlink$/.test(r.type)).map((r) => [r.id, r.target]));
    const used = new Set<string>();
    const linkRe = /<w:hyperlink\b([^>]*)>([\s\S]*?)<\/w:hyperlink>/g;
    for (let m = linkRe.exec(xml); m; m = linkRe.exec(xml)) {
      const id = attr(`<x${m[1]}>`, "r:id");
      const url = id ? targets.get(id) : undefined;
      if (url) { links.push({ url, label: wordXmlToText(m[2]) }); used.add(id!); }
    }
    for (const [id, url] of targets) if (!used.has(id)) links.push({ url });
    // Tautan model "field code": HYPERLINK "https://..."
    const instr = decodeXml((xml.match(/<w:instrText(?:\s[^>]*)?>[^<]*<\/w:instrText>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, "")).join(""));
    for (const m of instr.matchAll(/HYPERLINK\s+"([^"]+)"/g)) links.push({ url: m[1] });
    if (/\bDDE(AUTO)?\b/.test(instr)) {
      add({ id: "dde", name: "Perintah otomatis (DDE)", severity: "HIGH", weight: 60, explanation: "Dokumen berisi perintah DDE yang dapat menjalankan program lain di komputermu." });
    }
  }

  // Template / objek eksternal diambil dari internet saat dokumen dibuka.
  for (const e of entries.filter((x) => /^word\/_rels\/.*\.rels$/.test(x.name))) {
    for (const r of parseRelationships(await read(e))) {
      if (r.external && /\/(attachedTemplate|oleObject|frame|subDocument)$/.test(r.type) && /^(https?:|\\\\|file:\/\/[^/])/i.test(r.target)) {
        add({ id: "remote-template", name: "Memuat konten dari server luar", severity: "HIGH", weight: 60, explanation: "Dokumen otomatis mengambil template atau objek dari alamat luar. Teknik ini dipakai untuk menyusupkan malware." });
        links.push({ url: r.target });
      }
    }
  }
  if (entries.some((e) => /vbaProject\.bin$/i.test(e.name))) {
    add({ id: "macro", name: "Dokumen berisi macro", severity: "HIGH", weight: 60, explanation: "Macro adalah program di dalam dokumen. Jangan tekan “Enable Content” pada file dari pengirim yang tidak kamu percaya." });
  }
  if (entries.some((e) => /^word\/(embeddings|activeX)\//i.test(e.name))) {
    add({ id: "embedded-object", name: "Ada file atau objek tersisip", severity: "MEDIUM", weight: 20, explanation: "Dokumen menyimpan objek lain di dalamnya. Isinya tidak diperiksa, jadi jangan dibuka bila pengirim tidak jelas." });
    limitations.push("Isi objek yang tersisip di dalam dokumen tidak diperiksa.");
  }

  let text = texts.filter(Boolean).join("\n");
  const hasImages = entries.some((e) => /^word\/media\/.+\.(png|jpe?g|gif|bmp|tiff?|webp|emf|wmf)$/i.test(e.name));
  if (hasImages) limitations.push("Tulisan di dalam gambar pada dokumen Word tidak dibaca. Simpan gambarnya lalu pindai terpisah bila berisi teks.");
  let complete = !(hasImages && text.length < 200);
  if (text.length > MAX_FILE_TEXT_LENGTH) {
    text = text.slice(0, MAX_FILE_TEXT_LENGTH);
    complete = false;
    limitations.push(`Hanya ${MAX_FILE_TEXT_LENGTH.toLocaleString("id-ID")} karakter pertama yang diperiksa.`);
  }
  return { kind: "docx", text, links, findings, limitations, complete, usedOcr: false };
}
