# ERD dan Data Dictionary

Dibuat dari skema hasil migrasi (`backend/migrations`). Garis putus-putus adalah *reference by ID* tanpa foreign key.

## Kelompok per concept

| Concept | Entitas |
|---|---|
| accounts (autentikasi) | users |
| categories | scam_categories |
| scanning | detection_rules, scans, scan_indicators |
| practice | scenarios, scenario_options, attempts |
| reporting | reports |
| rewards | progress, achievements |
| guides | guide_checks, guide_claims |
| audit | admin_logs |

Relasi many-to-many: pengguna dan skenario lewat `attempts`; scan dan aturan deteksi lewat `scan_indicators`.

## Diagram

```mermaid
erDiagram
    scans ||--o{ scan_indicators : "has"
    detection_rules |o--o{ scan_indicators : "matched by"
    scenarios ||--o{ scenario_options : "has"
    scenarios ||--o{ attempts : "answered in"
    scenario_options |o--o{ attempts : "chosen in"
    users ||..o{ scans : "owns (reference by ID)"
    users ||..o{ reports : "files (reference by ID)"
    users ||..o{ attempts : "makes (reference by ID)"
    users ||..o{ progress : "has (reference by ID)"
    users ||..o{ achievements : "unlocks (reference by ID)"
    users ||..o{ guide_checks : "ticks (reference by ID)"
    users ||..o{ guide_claims : "completes (reference by ID)"
    users ||..o{ admin_logs : "acts (reference by ID)"
    scam_categories ||..o{ reports : "classifies (reference by ID)"
    scam_categories ||..o{ scenarios : "classifies (reference by ID)"
    users {
        text id PK
        varchar name
        varchar email UK
        text password_hash
        text role
        text status
        boolean auto_save_scans
        timestamptz created_at
        timestamptz updated_at
    }
    scam_categories {
        text id PK
        varchar slug UK
        varchar name
        varchar description
        boolean is_active
        timestamptz created_at
    }
    detection_rules {
        text id PK
        varchar name UK
        text category
        text type
        text pattern
        text severity
        integer weight
        text explanation
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
    scans {
        text id PK
        text user_id
        varchar title
        integer risk_score
        text risk_level
        integer text_length
        text original_text
        boolean raw_text_consent
        integer xp_awarded
        timestamptz created_at
    }
    scan_indicators {
        text id PK
        text scan_id FK
        text rule_id FK
        varchar name
        text category
        text severity
        integer weight
        text explanation
    }
    scenarios {
        text id PK
        varchar title
        text description
        text category_id
        text difficulty
        text explanation
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
    scenario_options {
        text id PK
        text scenario_id FK
        text text
        boolean is_correct
        text feedback
        integer position
    }
    attempts {
        text id PK
        text user_id
        text scenario_id FK
        text option_id FK
        boolean is_correct
        integer xp_awarded
        timestamptz created_at
    }
    reports {
        text id PK
        text user_id
        text category_id
        varchar title
        text description
        date incident_date
        text status
        text admin_note
        text reviewed_by_id
        timestamptz reviewed_at
        varchar evidence_path
        varchar evidence_name
        varchar evidence_mime
        integer evidence_size
        integer xp_awarded
        timestamptz created_at
        timestamptz updated_at
    }
    progress {
        text user_id PK
        integer xp
        timestamptz updated_at
    }
    achievements {
        text user_id PK
        varchar key PK
        timestamptz unlocked_at
    }
    guide_checks {
        text user_id PK
        text guide_id PK
        text item_id PK
        timestamptz checked_at
    }
    guide_claims {
        text user_id PK
        text guide_id PK
        timestamptz claimed_at
    }
    admin_logs {
        text id PK
        text admin_id
        varchar action
        varchar target_type
        varchar target_id
        jsonb details
        varchar ip_address
        timestamptz created_at
    }
```

## Data dictionary

| Concept | Entity | Attribute | Type | Constraints | Description |
|---|---|---|---|---|---|
| accounts | users | id | text | PK | Pengenal unik |
| accounts | users | name | varchar(80) | wajib | Nama |
| accounts | users | email | varchar(191) | unique, check, wajib | Email login, huruf kecil |
| accounts | users | password_hash | text | wajib | Hash bcrypt |
| accounts | users | role | text | check, wajib | USER atau ADMIN |
| accounts | users | status | text | check, wajib | Status |
| accounts | users | auto_save_scans | boolean | wajib | Simpan hasil scan otomatis |
| accounts | users | created_at | timestamptz | wajib | Waktu dibuat |
| accounts | users | updated_at | timestamptz | wajib | Waktu diubah |
| categories | scam_categories | id | text | PK | Pengenal unik |
| categories | scam_categories | slug | varchar(80) | unique, wajib | Nama untuk URL |
| categories | scam_categories | name | varchar(100) | wajib | Nama |
| categories | scam_categories | description | varchar(300) | - | Uraian |
| categories | scam_categories | is_active | boolean | wajib | Masih dipakai |
| categories | scam_categories | created_at | timestamptz | wajib | Waktu dibuat |
| scanning | detection_rules | id | text | PK | Pengenal unik |
| scanning | detection_rules | name | varchar(120) | unique, wajib | Nama |
| scanning | detection_rules | category | text | check, wajib | Jenis indikator |
| scanning | detection_rules | type | text | check, wajib | KEYWORD atau REGEX |
| scanning | detection_rules | pattern | text | wajib | Kata kunci atau regex |
| scanning | detection_rules | severity | text | check, wajib | LOW, MEDIUM, HIGH |
| scanning | detection_rules | weight | integer | check, wajib | Bobot skor 1-40 |
| scanning | detection_rules | explanation | text | wajib | Penjelasan untuk pengguna |
| scanning | detection_rules | is_active | boolean | wajib | Masih dipakai |
| scanning | detection_rules | created_at | timestamptz | wajib | Waktu dibuat |
| scanning | detection_rules | updated_at | timestamptz | wajib | Waktu diubah |
| scanning | scans | id | text | PK | Pengenal unik |
| scanning | scans | user_id | text | wajib | Pemilik (reference by ID ke users) |
| scanning | scans | title | varchar(120) | - | Judul |
| scanning | scans | risk_score | integer | check, wajib | Skor 0-100 |
| scanning | scans | risk_level | text | check, wajib | LOW, MEDIUM, HIGH |
| scanning | scans | text_length | integer | wajib | Panjang teks asli |
| scanning | scans | original_text | text | check | Teks yang sudah disamarkan, hanya bila disetujui |
| scanning | scans | raw_text_consent | boolean | check, wajib | Persetujuan menyimpan teks |
| scanning | scans | xp_awarded | integer | wajib | XP yang diberikan |
| scanning | scans | created_at | timestamptz | wajib | Waktu dibuat |
| scanning | scan_indicators | id | text | PK | Pengenal unik |
| scanning | scan_indicators | scan_id | text | FK, wajib | Scan induk |
| scanning | scan_indicators | rule_id | text | FK | Aturan yang cocok |
| scanning | scan_indicators | name | varchar(120) | wajib | Nama |
| scanning | scan_indicators | category | text | wajib | Jenis indikator |
| scanning | scan_indicators | severity | text | wajib | LOW, MEDIUM, HIGH |
| scanning | scan_indicators | weight | integer | wajib | Bobot skor 1-40 |
| scanning | scan_indicators | explanation | text | wajib | Penjelasan untuk pengguna |
| practice | scenarios | id | text | PK | Pengenal unik |
| practice | scenarios | title | varchar(150) | wajib | Judul |
| practice | scenarios | description | text | wajib | Uraian |
| practice | scenarios | category_id | text | wajib | Reference by ID ke scam_categories |
| practice | scenarios | difficulty | text | check, wajib | EASY, MEDIUM, HARD |
| practice | scenarios | explanation | text | wajib | Penjelasan untuk pengguna |
| practice | scenarios | is_active | boolean | wajib | Masih dipakai |
| practice | scenarios | created_at | timestamptz | wajib | Waktu dibuat |
| practice | scenarios | updated_at | timestamptz | wajib | Waktu diubah |
| practice | scenario_options | id | text | PK | Pengenal unik |
| practice | scenario_options | scenario_id | text | FK, wajib | Skenario induk |
| practice | scenario_options | text | text | wajib | Isi pilihan |
| practice | scenario_options | is_correct | boolean | wajib | Jawaban benar |
| practice | scenario_options | feedback | text | - | Umpan balik pilihan |
| practice | scenario_options | position | integer | wajib | Urutan tampil |
| practice | attempts | id | text | PK | Pengenal unik |
| practice | attempts | user_id | text | wajib | Pemilik (reference by ID ke users) |
| practice | attempts | scenario_id | text | FK, wajib | Skenario induk |
| practice | attempts | option_id | text | FK | Pilihan yang diambil |
| practice | attempts | is_correct | boolean | wajib | Jawaban benar |
| practice | attempts | xp_awarded | integer | wajib | XP yang diberikan |
| practice | attempts | created_at | timestamptz | wajib | Waktu dibuat |
| reporting | reports | id | text | PK | Pengenal unik |
| reporting | reports | user_id | text | wajib | Pemilik (reference by ID ke users) |
| reporting | reports | category_id | text | wajib | Reference by ID ke scam_categories |
| reporting | reports | title | varchar(150) | wajib | Judul |
| reporting | reports | description | text | wajib | Uraian |
| reporting | reports | incident_date | date | wajib | Tanggal kejadian |
| reporting | reports | status | text | check, wajib | Status |
| reporting | reports | admin_note | text | - | Catatan peninjau |
| reporting | reports | reviewed_by_id | text | - | Peninjau (reference by ID ke users) |
| reporting | reports | reviewed_at | timestamptz | - | Waktu ditinjau |
| reporting | reports | evidence_path | varchar(200) | - | Nama file bukti di server |
| reporting | reports | evidence_name | varchar(200) | - | Nama file asli (dibersihkan) |
| reporting | reports | evidence_mime | varchar(100) | - | Tipe file |
| reporting | reports | evidence_size | integer | - | Ukuran byte |
| reporting | reports | xp_awarded | integer | wajib | XP yang diberikan |
| reporting | reports | created_at | timestamptz | wajib | Waktu dibuat |
| reporting | reports | updated_at | timestamptz | wajib | Waktu diubah |
| rewards | progress | user_id | text | PK | Pemilik (reference by ID ke users) |
| rewards | progress | xp | integer | wajib | Total XP |
| rewards | progress | updated_at | timestamptz | wajib | Waktu diubah |
| rewards | achievements | user_id | text | PK | Pemilik (reference by ID ke users) |
| rewards | achievements | key | varchar(60) | PK | Kode badge |
| rewards | achievements | unlocked_at | timestamptz | wajib | Waktu badge terbuka |
| guides | guide_checks | user_id | text | PK | Pemilik (reference by ID ke users) |
| guides | guide_checks | guide_id | text | PK | Panduan (dari data tetap) |
| guides | guide_checks | item_id | text | PK | Butir checklist |
| guides | guide_checks | checked_at | timestamptz | wajib | Waktu dicentang |
| guides | guide_claims | user_id | text | PK | Pemilik (reference by ID ke users) |
| guides | guide_claims | guide_id | text | PK | Panduan (dari data tetap) |
| guides | guide_claims | claimed_at | timestamptz | wajib | Waktu panduan selesai |
| audit | admin_logs | id | text | PK | Pengenal unik |
| audit | admin_logs | admin_id | text | wajib | Admin (reference by ID) |
| audit | admin_logs | action | varchar(60) | wajib | Jenis tindakan |
| audit | admin_logs | target_type | varchar(40) | wajib | Jenis objek |
| audit | admin_logs | target_id | varchar(191) | - | ID objek |
| audit | admin_logs | details | jsonb | - | Rincian JSON |
| audit | admin_logs | ip_address | varchar(64) | - | Alamat IP |
| audit | admin_logs | created_at | timestamptz | wajib | Waktu dibuat |
