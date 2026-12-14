# Status pemindahan ke Go

## Selesai dan diuji
- Struktur `/backend`, `/frontend`, `/docs`.
- API Go di `/api/v1` dengan 47 endpoint dan 2 role (USER, ADMIN). Readme menulis minimal 3 role; simpan persetujuan tertulis dosen, PostgreSQL, sqlc, goose.
- Login di Go (bcrypt, JWT di cookie HttpOnly), rate limit, pemeriksaan Origin.
- Concept dan syncs. Aturan "concept tidak saling impor" dijaga oleh `depguard` dan `internal/arch_test.go`.
- Frontend memanggil API Go; Prisma dan Auth.js dihapus.
- Unit test, integration test, 4 tes E2E, batas coverage.

## Belum diverifikasi
- Build Docker dan `docker compose up`: Docker Hub tidak terjangkau saat pengerjaan. Hanya sintaks compose yang diperiksa.
- CI GitHub Actions belum pernah dijalankan.
- `govulncheck` belum dijalankan (vuln.go.dev tidak terjangkau). Library Go sudah dinaikkan ke versi terbaru.
- Google Safe Browsing belum diuji dengan API key asli.

## Belum ada
- Link live (perlu akun hosting tim), branch protection, project board, tag milestone.
- Dokumen Part A dan B (analisis nilai, spesifikasi concept dan sync, wireframe, user flow, journey), laporan D1-D3, AI Use Report, video, presentasi.
- Repo yang dimulai dari starter repo mata kuliah: kode ini tidak dibuat dari sana. Cocokkan strukturnya.

## Perubahan perilaku
- Teks pesan dan teks yang dibaca dari file kini dikirim ke server untuk dianalisis. Tidak disimpan tanpa persetujuan. Teks di tampilan sudah disesuaikan.
- Akun dan data lama di MySQL tidak dipindahkan.
- Pola regex aturan memakai RE2: tanpa lookahead dan backreference.
- Penyamaran data tidak mencakup nomor telepon (sama seperti versi lama).
- Rate limit disimpan di memori, cukup untuk satu instance.
- Analisis URL sekarang pustaka biasa (`internal/urlcheck`), bukan concept, karena tidak punya state.

## Tugas tim
- Tulis spesifikasi concept dan sync sendiri. Nama folder saat ini hanya usulan.
- Baca kodenya sampai bisa menjelaskan.
- Minta persetujuan dosen bila Safe Browsing dipakai.
