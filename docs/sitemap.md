# Site Map (dari halaman yang ada)

```mermaid
flowchart TD
    H["/ (Tamu)"] --> LG["/login"]
    H --> RG["/register"]
    LG --> D["/dashboard (USER, ADMIN)"]
    RG --> LG
    D --> SC["/scanner"]
    D --> HI["/history"] --> HD["/history/[id]"]
    D --> U["/url-checker"]
    D --> CH["/challenge"]
    D --> SG["/safety-guide"]
    D --> RP["/report"]
    D --> AC["/achievements"]
    D --> PR["/profile"]
    D --> ST["/settings"]
    AR["/admin/reports (ADMIN)"]
    D --> AD["/admin (ADMIN)"]
    AD --> AR
    AD --> AU["/admin/users (ADMIN)"]
    AD --> AL["/admin/rules (ADMIN)"]
    AD --> AC2["/admin/challenges (ADMIN)"]
    AD --> LO["/admin/logs (ADMIN)"]
```
