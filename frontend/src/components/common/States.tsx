import React from "react";
import { AlertTriangle, Compass } from "lucide-react";
import { Button } from "./Button";

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="card-surface p-10 sm:p-12 text-center flex flex-col items-center justify-center max-w-lg mx-auto">
      <div className="w-14 h-14 rounded-2xl bg-forest-50 dark:bg-forest-900/60 text-forest-800 dark:text-amberaccent-400 border border-forest-100 dark:border-forest-700/60 flex items-center justify-center mb-4">
        {icon || <Compass className="w-7 h-7" />}
      </div>
      <h3 className="font-display text-lg font-bold text-charcoal dark:text-white">{title}</h3>
      <p className="text-sm text-mutedslate dark:text-slate-300 mt-1.5 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <Button className="mt-6 rounded-full" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="card-surface border-rose-200 dark:border-rose-900/60 p-8 sm:p-10 text-center flex flex-col items-center max-w-lg mx-auto">
      <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-900/30 text-rose-600 border border-rose-200/70 flex items-center justify-center mb-3">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h3 className="font-display text-base font-bold text-charcoal dark:text-white">{title}</h3>
      <p className="text-sm text-mutedslate dark:text-slate-300 mt-1.5 max-w-md">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-5 rounded-full" onClick={onRetry}>
          Try Again
        </Button>
      )}
    </div>
  );
}
