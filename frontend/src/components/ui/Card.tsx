import type { ReactNode } from "react";
import { useCountUp } from "@/hooks/useCountUp";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`card p-5 ${className}`}>{children}</div>;
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h3 className="font-display text-lg font-bold text-slate-900">{title}</h3>
        {subtitle && <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: "default" | "danger" | "success" | "warn";
}) {
  const tones: Record<string, string> = {
    default: "bg-brand-50 text-brand-700",
    danger: "bg-red-50 text-red-600",
    success: "bg-emerald-50 text-emerald-600",
    warn: "bg-amber-50 text-amber-600",
  };
  const isNumeric = typeof value === "number";
  const animatedValue = useCountUp(isNumeric ? value : 0);
  return (
    <div className="card flex items-center gap-4 p-4">
      {icon && <div className={`shrink-0 rounded-lg p-2.5 ${tones[tone]}`}>{icon}</div>}
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className="mt-0.5 truncate font-display text-3xl font-bold tabular-nums leading-none text-slate-900">
          {isNumeric ? animatedValue : value}
        </p>
        {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
      </div>
    </div>
  );
}