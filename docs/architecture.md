# Diagram Arsitektur

```mermaid
flowchart TD
    B[Browser] --> N["Next.js (frontend/)"]
    N -- "HTTP/JSON, rewrite /api/* ke /api/v1/*" --> API["API Go: internal/api<br/>validasi, autentikasi, otorisasi"]
    API --> S["internal/syncs<br/>menggabungkan concept"]
    API --> C
    S --> C["internal/concepts<br/>accounts, audit, categories, guides,<br/>practice, reporting, rewards, scanning"]
    C --> DB[(PostgreSQL)]
    C --> F[(File bukti: UPLOAD_DIR)]
    S --> L["internal/urlcheck<br/>pustaka murni, tanpa state"]
    C --> L
    S -. opsional .-> G["internal/integrations/safebrowsing<br/>Google Safe Browsing"]
```

- Handler boleh memanggil satu concept secara langsung; gabungan beberapa concept hanya lewat syncs.
- Concept tidak saling import. Dijaga oleh `depguard` (`backend/.golangci.yml`) dan `internal/arch_test.go`.
- Safe Browsing menerima hanya URL yang diperiksa, tidak pernah alamat lokal atau data akun. Tanpa API key, pemeriksaan dilewati. Pemakaiannya butuh persetujuan dosen.
