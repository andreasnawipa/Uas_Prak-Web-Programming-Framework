// Konstanta bersama (aman dipakai di client maupun server; tanpa import server-only).

export const ROLES = ["USER", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABEL: Record<Role, string> = { USER: "Pengguna", ADMIN: "Administrator" };

export const ACCOUNT_STATUSES = ["ACTIVE", "SUSPENDED"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const RISK_LEVELS = ["LOW", "MEDIUM", "HIGH"] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];
export type Severity = RiskLevel;

export const RISK_LABEL: Record<RiskLevel, string> = { LOW: "Rendah", MEDIUM: "Sedang", HIGH: "Tinggi" };
export const SEVERITY_LABEL = RISK_LABEL;

/** Rentang skor (inklusif). Didokumentasikan di README. */
export const RISK_RANGES: Record<RiskLevel, readonly [number, number]> = {
  LOW: [0, 29],
  MEDIUM: [30, 59],
  HIGH: [60, 100],
};

export const SEVERITY_DEFAULT_WEIGHT: Record<Severity, number> = { LOW: 6, MEDIUM: 14, HIGH: 24 };

export const INDICATOR_CATEGORIES = [
  "URGENCY",
  "FINANCIAL_REQUEST",
  "CREDENTIAL_THEFT",
  "OTP_REQUEST",
  "SUSPICIOUS_LINK",
  "IMPERSONATION",
  "PRIZE_GIVEAWAY",
  "SUSPICIOUS_EMPLOYMENT",
] as const;
export type IndicatorCategory = (typeof INDICATOR_CATEGORIES)[number];

export const INDICATOR_CATEGORY_LABEL: Record<IndicatorCategory, string> = {
  URGENCY: "Urgency",
  FINANCIAL_REQUEST: "Financial Request",
  CREDENTIAL_THEFT: "Credential Theft",
  OTP_REQUEST: "OTP Request",
  SUSPICIOUS_LINK: "Suspicious Link",
  IMPERSONATION: "Impersonation",
  PRIZE_GIVEAWAY: "Prize/Giveaway",
  SUSPICIOUS_EMPLOYMENT: "Suspicious Employment Offer",
};

export const RULE_TYPES = ["KEYWORD", "REGEX"] as const;
export type RuleType = (typeof RULE_TYPES)[number];

export const DIFFICULTIES = ["EASY", "MEDIUM", "HARD"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { EASY: "Mudah", MEDIUM: "Menengah", HARD: "Sulit" };

export const REPORT_STATUSES = ["PENDING", "UNDER_REVIEW", "VERIFIED", "REJECTED", "CLOSED"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];
export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  PENDING: "Menunggu",
  UNDER_REVIEW: "Sedang ditinjau",
  VERIFIED: "Terverifikasi",
  REJECTED: "Ditolak",
  CLOSED: "Ditutup",
};

export const MAX_SCAN_TEXT_LENGTH = 5000;
export const MAX_EVIDENCE_BYTES = 3 * 1024 * 1024;
export const ALLOWED_EVIDENCE_MIME = ["image/png", "image/jpeg", "application/pdf"] as const;

export const SCAN_DISCLAIMER =
  "Skor adalah indikator heuristik berdasarkan aturan yang cocok, bukan probabilitas penipuan dan bukan bukti pasti. Tetap verifikasi lewat kanal resmi.";
export const REPORT_DISCLAIMER =
  "Laporan yang masuk belum otomatis menjadi bukti penipuan terverifikasi. Status Terverifikasi hanya diberikan setelah ditinjau admin.";
