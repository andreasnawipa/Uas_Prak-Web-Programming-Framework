# TrustGuard — Think Before You Trust

Aplikasi web untuk mengenali pesan mencurigakan, memeriksa URL, berlatih lewat skenario penipuan, dan melaporkan dugaan penipuan.

## Arsitektur
| Folder | Isi |
|---|---|
| `backend/` | REST API Go (chi, pgx, sqlc, goose). `internal/concepts` berisi concept yang berdiri sendiri, `internal/syncs` menggabungkannya, `internal/api` lapisan HTTP. |
| `frontend/` | Next.js 15. Meneruskan `/api/*` ke API Go. Tidak mengakses database. |
| `docs/` | Dokumen desain dan teknis. |

## Link live
- Frontend: (isi)
- API: (isi)

## Tim
| Nama | NIM | Role tim | Concept yang dimiliki |
|---|---|---|---|
| Claudia Cristovani Samudra | 5803025051 | Project lead | `RedFlagRule`, `Check` |
| Andreas Aminadap Nawipa | 5803024028 | Design lead | `Scenario`, `Attempt` |
| Rinaldo Rizal | 5803025024 | Frontend lead, QA dan DevOps | `ScamReport`, `Confirmation` |
| Alexander Otniel Ta'lim | 5803025014 | Backend lead, QA dan DevOps | `ActionPlan`, `UserAuth` |

## Dokumen
- [Diagram arsitektur](docs/architecture.md)
- [ERD dan data dictionary](docs/erd.md)
- [Izin per role](docs/permissions.md)
- [Site map](docs/sitemap.md)
- [API (OpenAPI)](docs/openapi.yaml)
- [Style guide](docs/style-guide.md)
- [Lighthouse](docs/lighthouse.md)
- [Log AI](docs/ai-log.md)
- [Log mingguan](docs/weekly.md)
- [Status pemindahan ke Go](docs/MIGRASI.md)
- [Laporan akhir TrustGuard](docs/Laporan_Akhir_TrustGuard.docx)

## Menjalankan dengan Docker
```bash
cp .env.example .env              # isi POSTGRES_PASSWORD dan JWT_SECRET
docker compose up -d --build --wait db api web
docker compose run --rm seed      # data awal dan admin pertama
```
Buka http://localhost:3000.

## Menjalankan tanpa Docker
Butuh Go 1.27, Node 22, PostgreSQL 16.
```bash
cd backend
export DATABASE_URL="postgres://USER:PASSWORD@localhost:5432/trustguard?sslmode=disable"
export JWT_SECRET="$(openssl rand -hex 32)" COOKIE_SECURE=false
go run ./cmd/seed    # isi SEED_ADMIN_EMAIL dan SEED_ADMIN_PASSWORD bila ingin admin
go run ./cmd/api     # port 8080, migrasi dijalankan otomatis

cd ../frontend
npm ci && npm run dev
```

## Variabel lingkungan API
`DATABASE_URL`, `JWT_SECRET` (wajib). `PORT` (8080), `FRONTEND_ORIGIN` (http://localhost:3000), `COOKIE_SECURE` (true), `TRUST_PROXY` (false), `UPLOAD_DIR` (uploads), `APP_TIMEZONE_OFFSET_MINUTES` (420), `SAFE_BROWSING_API_KEY` (opsional).

`TRUST_PROXY=true` hanya bila API tidak bisa diakses langsung dari internet.

## Akun demo
Isi `SEED_DEMO_PASSWORD` sebelum seed untuk membuat `sari@demo.local` (USER, sudah punya riwayat dan laporan). Jangan diisi di produksi.

## Coverage (statement, lokal, 13 Des 2026)
| Paket | Coverage | Batas |
|---|--:|--:|
| concepts: accounts, audit, categories, guides | 91, 86, 94, 92% | 80% |
| concepts: practice, reporting, rewards, scanning | 92, 88, 96, 96% | 80% |
| syncs | 81% | 80% |
| api | 82% | 70% |

## Tes
```bash
cd backend
export TEST_DATABASE_URL="postgres://USER:PASSWORD@localhost:5432/trustguard_test?sslmode=disable"
go test ./... -coverpkg=./internal/... -coverprofile=cover.out && sh scripts/coverage.sh cover.out

cd ../frontend
npm test && npm run lint && npm run typecheck
npm run test:e2e     # butuh aplikasi berjalan dan data seed
```
Tanpa `TEST_DATABASE_URL`, tes yang memakai database dilewati.

Mengubah query: edit `queries.sql`, lalu `sqlc generate` (sqlc 1.27.0) di folder `backend`.

## Health check
`GET /healthz` pada API: 200 bila database terjangkau, 503 bila tidak.
