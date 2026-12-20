import React from "react";
import { Loader2 } from "lucide-react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "amber";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  disabled,
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-tealaccent-500/35 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100";
  const variants = {
    primary: "bg-forest-800 text-white hover:bg-forest-700 dark:bg-tealaccent-600 dark:hover:bg-tealaccent-500 shadow-sm",
    secondary: "bg-tealaccent-600 text-white hover:bg-forest-700 shadow-sm",
    amber: "bg-amberaccent-500 text-forest-950 hover:bg-amberaccent-400 shadow-sm",
    outline:
      "border border-sand-300 dark:border-navy-600 bg-white dark:bg-navy-900 text-forest-800 dark:text-slate-100 hover:bg-sand-100 dark:hover:bg-navy-700/70 hover:border-forest-300",
    ghost: "text-charcoal dark:text-slate-200 hover:bg-sand-100 dark:hover:bg-navy-800",
    danger: "bg-rose-600 text-white hover:bg-rose-700 shadow-sm",
  };
  const sizes = {
    sm: "text-xs px-3.5 py-2",
    md: "text-sm px-4 py-2.5",
    lg: "text-sm sm:text-base px-6 py-3",
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}
