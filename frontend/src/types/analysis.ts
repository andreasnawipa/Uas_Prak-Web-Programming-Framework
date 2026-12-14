// Bentuk data dari API Go. Penilaian dilakukan di backend; file ini hanya tipe dan label.
import type { IndicatorCategory, RiskLevel, Severity } from "@/lib/constants";
import type { FileFinding } from "@/lib/file-scan/types";

export interface Indicator {
  ruleId: string;
  name: string;
  category: IndicatorCategory;
  severity: Severity;
  weight: number;
  explanation: string;
}

export interface AnalysisResult {
  score: number;
  level: RiskLevel;
  indicators: Indicator[];
  categories: IndicatorCategory[];
  recommendations: string[];
}

export interface UrlIndicator {
  id: string;
  name: string;
  severity: Severity;
  weight: number;
  explanation: string;
}

export interface UrlAnalysis {
  valid: boolean;
  error?: string;
  input: string;
  normalizedUrl?: string;
  protocol?: string;
  isHttps?: boolean;
  hostname?: string;
  registrableDomain?: string;
  subdomainCount?: number;
  riskScore: number;
  riskLevel: RiskLevel;
  indicators: UrlIndicator[];
  limitations: string[];
}

export type Verdict = "DANGEROUS" | "SUSPICIOUS" | "NO_INDICATOR" | "UNVERIFIABLE";

export const VERDICT_LABEL: Record<Verdict, string> = {
  DANGEROUS: "Tidak aman — kemungkinan besar penipuan atau berbahaya",
  SUSPICIOUS: "Mencurigakan — verifikasi dulu sebelum bertindak",
  NO_INDICATOR: "Tidak ditemukan tanda penipuan",
  UNVERIFIABLE: "Belum bisa dipastikan",
};

export interface CheckedLink {
  url: string;
  label?: string;
  analysis: UrlAnalysis;
}

export interface FileAssessment {
  verdict: Verdict;
  score: number;
  level: RiskLevel;
  textResult: AnalysisResult;
  findings: FileFinding[];
  links: CheckedLink[];
  recommendations: string[];
}
