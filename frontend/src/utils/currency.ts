export const DEFAULT_CURRENCY = "INR";

/**
 * Format a monetary value using its actual currency code.
 * Defaults to INR formatted with Indian grouping (e.g., ₹0, ₹2,500, ₹12,500).
 */
export function formatCurrency(
  amount: number | string | null | undefined,
  currency: string | null | undefined = DEFAULT_CURRENCY
): string {
  const num = Number(amount ?? 0);
  const safeNum = Number.isFinite(num) ? num : 0;
  const code = (currency || DEFAULT_CURRENCY).trim().toUpperCase();
  try {
    return new Intl.NumberFormat(code === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency: code,
      maximumFractionDigits: 0,
    }).format(safeNum);
  } catch {
    return `${code} ${Math.round(safeNum)}`;
  }
}
