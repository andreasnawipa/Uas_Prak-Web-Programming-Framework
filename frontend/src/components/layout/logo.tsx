import Link from "next/link";

export function Logo({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2.5 ${className}`} aria-label="TRUSTGUARD — beranda">
      <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden>
        <path d="M16 3 5 7.5v8.2c0 6.2 4.4 11.4 11 13.3 6.6-1.9 11-7.1 11-13.3V7.5L16 3Z" fill="#0e1b35" stroke="#22d3ee" strokeWidth="1.8" />
        <path d="m11.5 16 3.4 3.4 6.1-6.8" stroke="#22d3ee" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-[15px] font-semibold tracking-wide text-white">TRUSTGUARD</span>
    </Link>
  );
}
