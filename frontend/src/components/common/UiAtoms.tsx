import React from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";

export function Badge({
  children,
  variant = "neutral",
}: {
  children: React.ReactNode;
  variant?: "neutral" | "teal" | "amber" | "navy" | "rose";
}) {
  const styles = {
    neutral: "bg-sand-100 text-charcoal/80 border border-sand-200/80 dark:bg-navy-700 dark:text-slate-200 dark:border-navy-600",
    teal: "bg-tealaccent-50 text-tealaccent-700 border border-tealaccent-200/70 dark:bg-tealaccent-700/30 dark:text-tealaccent-100 dark:border-tealaccent-600/40",
    amber: "bg-amberaccent-50 text-amberaccent-700 border border-amberaccent-200/80 dark:bg-amberaccent-700/25 dark:text-amberaccent-200 dark:border-amberaccent-600/40",
    navy: "bg-forest-50 text-forest-800 border border-forest-200/70 dark:bg-forest-900/60 dark:text-forest-100 dark:border-forest-700/60",
    rose: "bg-rose-50 text-rose-700 border border-rose-200/70 dark:bg-rose-900/30 dark:text-rose-200 dark:border-rose-800/40",
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide ${styles[variant]}`}>
      {children}
    </span>
  );
}

export function Pagination({
  page,
  totalCount,
  pageSize = 12,
  onPageChange,
}: {
  page: number;
  totalCount: number;
  pageSize?: number;
  onPageChange: (p: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between pt-8">
      <p className="text-sm text-mutedslate dark:text-slate-400">
        Page <strong className="text-charcoal dark:text-white">{page}</strong> of{" "}
        <strong className="text-charcoal dark:text-white">{totalPages}</strong> ({totalCount} results)
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="w-9 h-9 rounded-full border border-sand-200 dark:border-navy-700 bg-white dark:bg-navy-900 flex items-center justify-center disabled:opacity-40 hover:border-tealaccent-300 hover:text-forest-800 transition-colors"
          aria-label="Previous page"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="w-9 h-9 rounded-full border border-sand-200 dark:border-navy-700 bg-white dark:bg-navy-900 flex items-center justify-center disabled:opacity-40 hover:border-tealaccent-300 hover:text-forest-800 transition-colors"
          aria-label="Next page"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function StarRating({ value, count }: { value: number; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-charcoal dark:text-slate-100 bg-amberaccent-50 dark:bg-amberaccent-700/20 px-2 py-0.5 rounded-full border border-amberaccent-200/70 dark:border-amberaccent-600/30">
      <Star className="w-3.5 h-3.5 fill-amberaccent-500 text-amberaccent-500" />
      <span>{value ? value.toFixed(1) : "New"}</span>
      {typeof count === "number" && count > 0 && <span className="text-[11px] text-mutedslate">({count})</span>}
    </span>
  );
}
