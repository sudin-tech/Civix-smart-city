import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin text-brand-700" aria-hidden="true" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: ReactNode;
  title: string;
  body?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
      {icon && <div className="mb-1 rounded-full bg-slate-100 p-3 text-slate-500">{icon}</div>}
      <h3 className="font-display text-lg font-bold text-slate-900">{title}</h3>
      {body && <p className="max-w-md text-sm text-slate-600">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
      <div className="mb-1 rounded-full bg-red-50 p-3 text-red-600">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="font-display text-lg font-bold text-slate-900">Something went wrong</h3>
      <p className="text-sm text-slate-600">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn-secondary mt-3">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          Try again
        </button>
      )}
    </div>
  );
}

function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-slate-200/70 ${className}`} aria-hidden="true" />;
}

function SkeletonLine({ className = "" }: { className?: string }) {
  return <SkeletonBlock className={`h-3.5 ${className}`} />;
}

export function SkeletonStatCard() {
  return (
    <div className="card flex items-center gap-4 p-4">
      <SkeletonBlock className="h-11 w-11 rounded-lg" />
      <div className="min-w-0 flex-1">
        <SkeletonLine className="w-20" />
        <SkeletonBlock className="mt-2 h-7 w-24" />
        <SkeletonLine className="mt-2.5 w-28" />
      </div>
    </div>
  );
}

export function SkeletonStatGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonStatCard key={i} />
      ))}
    </div>
  );
}

export function SkeletonListRow() {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div className="min-w-0 flex-1">
        <SkeletonLine className="w-1/3" />
        <SkeletonLine className="mt-2 w-2/3" />
        <SkeletonLine className="mt-1.5 w-1/4" />
      </div>
      <SkeletonBlock className="h-6 w-16 shrink-0" />
    </div>
  );
}

export function SkeletonList({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-slate-100 px-3">
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonListRow key={i} />
      ))}
    </div>
  );
}

export function SkeletonTableRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className="divide-y divide-slate-100">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
          <SkeletonBlock className="h-6 w-24 shrink-0" />
          <SkeletonBlock className="h-5 w-14 shrink-0 rounded-full" />
          <SkeletonBlock className="h-5 w-16 shrink-0 rounded-full" />
          <SkeletonBlock className="ml-auto hidden h-4 w-24 md:block" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="card p-5">
      <SkeletonLine className="w-1/2" />
      <SkeletonLine className="mt-2.5 w-3/4" />
      <SkeletonBlock className="mt-4 h-24" />
    </div>
  );
}

export function SkeletonMap() {
  return (
    <div className="relative overflow-hidden rounded-xl bg-slate-200/40">
      <SkeletonBlock className="absolute inset-0 rounded-none" />
      <div className="absolute inset-0 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-brand-400" aria-hidden="true" />
      </div>
    </div>
  );
}
