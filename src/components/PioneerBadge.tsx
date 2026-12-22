import { Link } from "@tanstack/react-router";
import { useCloud } from "@/lib/cloud";

const PETALS = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2;
  return { x: 32 + Math.cos(a) * 25, y: 32 + Math.sin(a) * 25 };
});
const STAR = Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
  const r = i % 2 === 0 ? 12 : 5;
  return `${(32 + Math.cos(a) * r).toFixed(2)},${(32 + Math.sin(a) * r).toFixed(2)}`;
}).join(" ");

/** Gold scalloped seal with a star, shared by the badge and the citation. */
export function PioneerSeal({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {PETALS.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="6" fill="var(--certificate-gold)" />)}
      <circle cx="32" cy="32" r="25" fill="var(--certificate-gold)" />
      <circle cx="32" cy="32" r="21" fill="var(--certificate-gold-light)" stroke="var(--certificate-gold-shadow)" strokeWidth="1" />
      <polygon points={STAR} fill="var(--certificate-gold-shadow)" />
    </svg>
  );
}

/** Shown on School Details for schools the developer has recognised; opens the printable citation. */
export function PioneerBadge() {
  const cloud = useCloud();
  if (!cloud.pioneer) return null;
  return (
    <Link to="/pioneer-citation" data-testid="pioneer-badge" className="pioneer-badge mt-4 flex items-center gap-3 rounded-xl border-2 p-3">
      <PioneerSeal className="size-14 shrink-0" />
      <span className="min-w-0">
        <span className="block font-display font-bold leading-tight">Pioneer Partner School — {cloud.pioneer.year} Academic Year</span>
        <span className="mt-0.5 block text-xs italic text-muted-foreground">Recognized for Pioneering Digital Assessment &amp; Reporting Excellence</span>
        <span className="mt-1 block text-xs font-semibold text-primary underline">View and print the citation</span>
      </span>
    </Link>
  );
}
