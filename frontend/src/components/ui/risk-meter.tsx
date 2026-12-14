import { cn } from "@/lib/utils";
import { RISK_LABEL, type RiskLevel } from "@/lib/constants";

const color: Record<RiskLevel, string> = { LOW: "#34d399", MEDIUM: "#fbbf24", HIGH: "#fb7185" };

/** Pengukur skor 0–100 berbentuk busur setengah lingkaran. Skor adalah indikator, bukan probabilitas. */
export function RiskMeter({ score, level, className }: { score: number; level: RiskLevel; className?: string }) {
  const r = 52;
  const c = Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, score)) / 100) * c;
  return (
    <div className={cn("relative mx-auto w-40", className)} role="img" aria-label={`Skor ${score} dari 100, risiko ${RISK_LABEL[level].toLowerCase()}`}>
      <svg viewBox="0 0 120 70" className="w-full">
        <path d="M8 62 A52 52 0 0 1 112 62" fill="none" stroke="#1b3260" strokeWidth="10" strokeLinecap="round" />
        <path d="M8 62 A52 52 0 0 1 112 62" fill="none" stroke={color[level]} strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={offset} style={{ transition: "stroke-dashoffset .6s ease" }} />
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <div className="text-3xl font-semibold leading-none text-white">{score}</div>
        <div className="mt-1 text-xs text-slate-400">dari 100</div>
      </div>
    </div>
  );
}
