# Style Guide TrustGuard

Sumber nilai: `frontend/tailwind.config.ts` dan `frontend/src/app/globals.css`. Tema gelap.

## Warna
| Token | Nilai | Pakai untuk |
|---|---|---|
| ink-900 | #0a1428 | latar halaman |
| ink-950 | #060d1b | panel gelap, teks di atas tombol utama |
| ink-800 / ink-700 | #0e1b35 / #132446 | panel, hover |
| line | #1d2f55 | garis pemisah |
| signal / signal-strong | #22d3ee / #06b6d4 | aksi utama, tautan, fokus |
| risk low / medium / high | #34d399 / #fbbf24 / #fb7185 | tingkat risiko (selalu disertai teks) |

## Huruf
Segoe UI, Inter, system-ui. Monospace untuk URL. Judul `text-2xl font-semibold`, isi `text-sm`.

## Komponen (`src/components/ui`)
- Tombol: `primary`, `secondary`, `ghost`, `danger`; ukuran `sm`, `md`.
- Data: selalu sediakan keadaan loading (`Skeleton`), kosong (`EmptyState`), dan error (`ErrorState`).
- Form: `Field` dengan label dan pesan error.

## Aksesibilitas
Fokus terlihat (garis signal), bisa dipakai dengan keyboard, `prefers-reduced-motion` dihormati.
