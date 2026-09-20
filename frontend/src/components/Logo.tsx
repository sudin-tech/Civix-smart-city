export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#125134" />
      <path d="M8 22 L16 8 L24 22 Z" fill="none" stroke="#7dd6a2" strokeWidth="2.4" strokeLinejoin="round" />
      <circle cx="16" cy="20" r="2.4" fill="#bedce8" />
    </svg>
  );
}

export function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <Logo />
      <span className={`font-display text-lg font-bold ${light ? "text-white" : "text-slate-900"}`}>
        Civic<span className="text-brand-600">OS</span>
      </span>
    </span>
  );
}