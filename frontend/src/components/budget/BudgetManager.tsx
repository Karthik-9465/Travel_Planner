import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Check, Edit3, Plus, Trash2, Wallet, X } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis } from "recharts";
import { budgetApi } from "../../api/services";
import { extractApiError } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { expenseSchema } from "../../validations/schemas";
import type { Expense } from "../../types";
import { Button } from "../common/Button";
import { Skeleton } from "../common/Skeleton";
import { ErrorState } from "../common/States";
import { Badge } from "../common/UiAtoms";

const CHART_COLORS = ["#0f766e", "#102a43", "#d97706", "#0284c7", "#7c3aed", "#64748b"];

export function BudgetManager({ tripId, currency }: { tripId: number; currency: string }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const { data: summary, isLoading: sumLoading, error: sumErr, refetch } = useQuery({
    queryKey: ["budget-summary", tripId],
    queryFn: () => budgetApi.summary(tripId),
  });

  const { data: expensesPage, isLoading: expLoading } = useQuery({
    queryKey: ["expenses", tripId],
    queryFn: () => budgetApi.expenses(tripId),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      category: "food" as const,
      title: "",
      amount: 0,
      currency,
      expense_date: new Date().toISOString().slice(0, 10),
      notes: "",
      is_estimated: false,
    },
  });

  const addMut = useMutation({
    mutationFn: (payload: Record<string, unknown>) => budgetApi.addExpense({ ...payload, trip: tripId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["budget-summary", tripId] });
      queryClient.invalidateQueries({ queryKey: ["expenses", tripId] });
      reset({
        category: "food",
        title: "",
        amount: 0,
        currency,
        expense_date: new Date().toISOString().slice(0, 10),
        notes: "",
        is_estimated: false,
      });
      showToast("Expense logged.", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Record<string, unknown> }) =>
      budgetApi.updateExpense(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["budget-summary", tripId] });
      queryClient.invalidateQueries({ queryKey: ["expenses", tripId] });
      setEditingExpense(null);
      showToast("Expense updated.", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const delMut = useMutation({
    mutationFn: (id: number) => budgetApi.deleteExpense(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["budget-summary", tripId] });
      queryClient.invalidateQueries({ queryKey: ["expenses", tripId] });
      showToast("Expense deleted.", "info");
    },
  });

  if (sumLoading || expLoading) return <Skeleton className="h-72 w-full rounded-2xl" />;
  if (sumErr || !summary) return <ErrorState message={extractApiError(sumErr)} onRetry={() => refetch()} />;

  const nonZeroBreakdown = summary.category_breakdown.filter((c) => c.amount > 0);
  const expenses = expensesPage?.results || [];

  return (
    <div className="space-y-6">
      {summary.alerts.map((alert, i) => (
        <div
          key={i}
          className={`rounded-xl p-4 flex items-center gap-3 text-sm font-medium border ${
            alert.level === "danger"
              ? "bg-rose-50 text-rose-900 border-rose-200 dark:bg-rose-900/20 dark:text-rose-200 dark:border-rose-800"
              : "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-900/20 dark:text-amber-200 dark:border-amber-800"
          }`}
        >
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{alert.message}</span>
        </div>
      ))}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-5">
          <span className="text-xs text-slate-500">Planned Trip Budget</span>
          <p className="text-2xl font-bold text-navy-900 dark:text-white mt-1">
            {summary.currency} {summary.total_estimated_budget.toFixed(2)}
          </p>
          <span className="text-xs text-slate-500">Itinerary est: {summary.currency} {summary.itinerary_estimated_cost.toFixed(2)}</span>
        </div>
        <div className="card-surface p-5">
          <span className="text-xs text-slate-500">Actual Spent</span>
          <p className="text-2xl font-bold text-tealaccent-600 mt-1">
            {summary.currency} {summary.total_spent.toFixed(2)}
          </p>
          <span className="text-xs text-slate-500">{summary.utilization_percent}% of planned budget</span>
        </div>
        <div className="card-surface p-5">
          <span className="text-xs text-slate-500">Remaining Budget</span>
          <p className={`text-2xl font-bold mt-1 ${summary.remaining_amount < 0 ? "text-rose-600" : "text-navy-900 dark:text-white"}`}>
            {summary.currency} {summary.remaining_amount.toFixed(2)}
          </p>
        </div>
        <div className="card-surface p-5">
          <span className="text-xs text-slate-500">Spent Per Traveler ({summary.travelers_count})</span>
          <p className="text-2xl font-bold text-navy-900 dark:text-white mt-1">
            {summary.currency} {summary.cost_per_person.toFixed(2)}
          </p>
        </div>
      </div>

      {summary.conversion_note && (
        <p className="text-xs text-slate-500">{summary.conversion_note}</p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5">
          <h4 className="font-semibold text-navy-900 dark:text-white mb-4 flex items-center gap-2">
            <Wallet className="w-4 h-4 text-tealaccent-600" /> Spending by Category
          </h4>
          {nonZeroBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500 py-12 text-center">Log actual expenses to view category charts.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={nonZeroBreakdown} dataKey="amount" nameKey="label" cx="50%" cy="50%" outerRadius={85} label>
                    {nonZeroBreakdown.map((entry, idx) => (
                      <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card-surface p-5">
          <h4 className="font-semibold text-navy-900 dark:text-white mb-4">Category Comparison ({summary.currency})</h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.category_breakdown}>
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="amount" fill="#0f766e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card-surface p-5 space-y-4">
        <h4 className="font-semibold text-navy-900 dark:text-white">Log New Expense</h4>
        <form onSubmit={handleSubmit((v) => addMut.mutate(v))} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-start">
          <div>
            <select
              {...register("category")}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            >
              <option value="transportation">Transportation</option>
              <option value="accommodation">Accommodation</option>
              <option value="food">Food</option>
              <option value="activities">Activities</option>
              <option value="shopping">Shopping</option>
              <option value="miscellaneous">Miscellaneous</option>
            </select>
          </div>
          <div className="lg:col-span-2">
            <input
              {...register("title")}
              placeholder="Expense description (e.g. Shinkansen tickets)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
            {errors.title && <p className="text-xs text-rose-600 mt-1">{errors.title.message}</p>}
          </div>
          <div>
            <input
              type="number"
              step="0.01"
              {...register("amount")}
              placeholder="Amount"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
            {errors.amount && <p className="text-xs text-rose-600 mt-1">{errors.amount.message}</p>}
          </div>
          <div>
            <select
              {...register("currency")}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            >
              {["USD", "EUR", "GBP", "JPY", "INR", "CAD", "AUD", "CHF", "THB", "SGD"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <input
              type="date"
              {...register("expense_date")}
              className="flex-1 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
            <Button type="submit" size="sm" loading={addMut.isPending}>
              <Plus className="w-4 h-4" /> Add
            </Button>
          </div>
        </form>
      </div>

      <div className="card-surface p-5">
        <h4 className="font-semibold text-navy-900 dark:text-white mb-3">Expense History ({expenses.length})</h4>
        {expenses.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">No expenses logged for this trip yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-navy-700">
            {expenses.map((exp) => (
              <div key={exp.id} className="py-3">
                {editingExpense?.id === exp.id ? (
                  <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-center">
                    <select
                      value={editingExpense.category}
                      onChange={(e) => setEditingExpense({ ...editingExpense, category: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs"
                    >
                      <option value="transportation">Transportation</option>
                      <option value="accommodation">Accommodation</option>
                      <option value="food">Food</option>
                      <option value="activities">Activities</option>
                      <option value="shopping">Shopping</option>
                      <option value="miscellaneous">Miscellaneous</option>
                    </select>
                    <input
                      value={editingExpense.title}
                      onChange={(e) => setEditingExpense({ ...editingExpense, title: e.target.value })}
                      className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={editingExpense.amount}
                      onChange={(e) => setEditingExpense({ ...editingExpense, amount: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs"
                    />
                    <input
                      type="date"
                      value={editingExpense.expense_date}
                      onChange={(e) => setEditingExpense({ ...editingExpense, expense_date: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs"
                    />
                    <div className="flex items-center gap-1 justify-end">
                      <Button
                        size="sm"
                        loading={updateMut.isPending}
                        onClick={() =>
                          updateMut.mutate({
                            id: exp.id,
                            payload: {
                              category: editingExpense.category,
                              title: editingExpense.title,
                              amount: Number(editingExpense.amount),
                              expense_date: editingExpense.expense_date,
                            },
                          })
                        }
                      >
                        <Check className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingExpense(null)}>
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-navy-900 dark:text-white">{exp.title}</span>
                        <Badge variant="navy">{exp.category}</Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{exp.expense_date}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-navy-900 dark:text-white mr-1">
                        {exp.currency} {Number(exp.amount).toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingExpense(exp)}
                        className="p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-700 rounded-lg"
                        aria-label="Edit expense"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => delMut.mutate(exp.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg"
                        aria-label="Delete expense"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
