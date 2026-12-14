import { cn } from "@/lib/utils";
import { RISK_LABEL, REPORT_STATUS_LABEL, DIFFICULTY_LABEL, type RiskLevel, type ReportStatus, type Difficulty } from "@/lib/constants";

const tones = {
  low: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  medium: "bg-amber-500/10 text-amber-300 border-amber-500/30",
  high: "bg-rose-500/10 text-rose-300 border-rose-500/30",
  info: "bg-signal/10 text-cyan-300 border-signal/30",
  neutral: "bg-ink-700 text-slate-300 border-line",
};

export function Badge({ tone = "neutral", children, className }: { tone?: keyof typeof tones; children: React.ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium", tones[tone], className)}>{children}</span>;
}

export function RiskBadge({ level }: { level: RiskLevel }) {
  return <Badge tone={level === "HIGH" ? "high" : level === "MEDIUM" ? "medium" : "low"}>Risiko {RISK_LABEL[level].toLowerCase()}</Badge>;
}

export function SeverityBadge({ severity }: { severity: RiskLevel }) {
  return <Badge tone={severity === "HIGH" ? "high" : severity === "MEDIUM" ? "medium" : "low"}>{RISK_LABEL[severity]}</Badge>;
}

const statusTone: Record<ReportStatus, keyof typeof tones> = { PENDING: "neutral", UNDER_REVIEW: "info", VERIFIED: "low", REJECTED: "high", CLOSED: "medium" };
export function StatusBadge({ status }: { status: ReportStatus }) {
  return <Badge tone={statusTone[status]}>{REPORT_STATUS_LABEL[status]}</Badge>;
}

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  return <Badge tone={difficulty === "HARD" ? "high" : difficulty === "MEDIUM" ? "medium" : "low"}>{DIFFICULTY_LABEL[difficulty]}</Badge>;
}
