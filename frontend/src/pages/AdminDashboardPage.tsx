import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Check, Plus, ShieldCheck, Trash2, Users } from "lucide-react";
import { analyticsApi, destinationsApi } from "../api/services";
import { extractApiError } from "../api/client";
import { useToast } from "../context/ToastContext";
import { Button } from "../components/common/Button";
import { Skeleton } from "../components/common/Skeleton";
import { ErrorState } from "../components/common/States";
import { Badge } from "../components/common/UiAtoms";

export function AdminDashboardPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [tab, setTab] = useState<"overview" | "users" | "reviews" | "destinations">("overview");
  const [newDest, setNewDest] = useState({
    name: "",
    slug: "",
    country: "",
    region: "",
    description: "",
    image_url: "https://images.unsplash.com/photo-1500835556837-99ac94a94552?auto=format&fit=crop&w=1200&q=80",
    estimated_daily_budget: "150",
    currency: "INR",
    latitude: "35.6762",
    longitude: "139.6503",
  });

  const overviewQuery = useQuery({ queryKey: ["admin-overview"], queryFn: analyticsApi.adminOverview });
  const usersQuery = useQuery({ queryKey: ["admin-users"], queryFn: analyticsApi.adminUsers, enabled: tab === "users" });
  const reviewsQuery = useQuery({ queryKey: ["admin-reviews"], queryFn: analyticsApi.adminReviews, enabled: tab === "reviews" });
  const destsQuery = useQuery({
    queryKey: ["admin-destinations"],
    queryFn: () => destinationsApi.list({ page_size: 50 }),
    enabled: tab === "destinations",
  });

  const userMut = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: { is_active?: boolean; is_staff?: boolean } }) =>
      analyticsApi.adminUpdateUser(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      showToast("User permissions updated.", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const modReviewMut = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: { is_approved?: boolean; is_flagged?: boolean } }) =>
      analyticsApi.adminModerateReview(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
      showToast("Review moderation updated.", "success");
    },
  });

  const delReviewMut = useMutation({
    mutationFn: (id: number) => analyticsApi.adminDeleteReview(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
      showToast("Review deleted.", "info");
    },
  });

  const createDestMut = useMutation({
    mutationFn: () =>
      destinationsApi.create({
        ...newDest,
        estimated_daily_budget: Number(newDest.estimated_daily_budget),
        latitude: Number(newDest.latitude),
        longitude: Number(newDest.longitude),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-destinations"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      showToast("Destination created.", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  if (overviewQuery.isLoading) return <div className="max-w-7xl mx-auto p-6"><Skeleton className="h-72 w-full" /></div>;
  if (overviewQuery.error || !overviewQuery.data) {
    return <div className="max-w-3xl mx-auto p-6"><ErrorState message={extractApiError(overviewQuery.error)} /></div>;
  }

  const { kpis, popular_destinations, recommendation_analytics, recent_activity } = overviewQuery.data;
  const offline = recommendation_analytics.offline_evaluation;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-tealaccent-600 text-xs font-semibold uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" /> Staff Administration Console
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy-900 dark:text-white mt-1">
            Platform Analytics &amp; Operations
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { key: "overview", label: "Overview & ML Metrics" },
            { key: "destinations", label: "Destinations" },
            { key: "users", label: "Users" },
            { key: "reviews", label: "Review Moderation" },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border ${
                tab === t.key
                  ? "bg-navy-800 text-white border-navy-800"
                  : "border-slate-200 dark:border-navy-700 text-navy-700 dark:text-slate-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Total Users", value: kpis.total_users, sub: `${kpis.active_users} active` },
              { label: "Total Trips", value: kpis.total_trips, sub: `${kpis.total_destinations} destinations` },
              { label: "Ratings & Reviews", value: `${kpis.total_ratings} / ${kpis.total_reviews}`, sub: `Avg ${kpis.platform_average_rating}★` },
              { label: "Recs Logged", value: recommendation_analytics.total_recommendations_logged, sub: `${recommendation_analytics.collaborative_active_share}% CF active` },
            ].map((k) => (
              <div key={k.label} className="card-surface p-5">
                <span className="text-xs text-slate-500">{k.label}</span>
                <p className="text-2xl font-bold text-navy-900 dark:text-white mt-1">{k.value}</p>
                <span className="text-xs text-slate-500">{k.sub}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card-surface p-5">
              <h2 className="font-semibold text-navy-900 dark:text-white mb-4">Destination Popularity &amp; Trip Demand</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={popular_destinations}>
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="popularity_score" fill="#0f766e" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card-surface p-5 space-y-4">
              <h2 className="font-semibold text-navy-900 dark:text-white">Offline Recommendation Evaluation (K={offline.k})</h2>
              <Badge variant={offline.status === "evaluated" ? "teal" : "amber"}>{offline.status}</Badge>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-sand-50 dark:bg-navy-900/60 p-3">
                  <span className="text-xs text-slate-500">Precision@{offline.k}</span>
                  <p className="text-xl font-bold mt-1">{offline.precision_at_k ?? "N/A"}</p>
                </div>
                <div className="rounded-xl bg-sand-50 dark:bg-navy-900/60 p-3">
                  <span className="text-xs text-slate-500">Recall@{offline.k}</span>
                  <p className="text-xl font-bold mt-1">{offline.recall_at_k ?? "N/A"}</p>
                </div>
                <div className="rounded-xl bg-sand-50 dark:bg-navy-900/60 p-3">
                  <span className="text-xs text-slate-500">NDCG@{offline.k}</span>
                  <p className="text-xl font-bold mt-1">{offline.ndcg_at_k ?? "N/A"}</p>
                </div>
              </div>
              <p className="text-xs text-slate-500">{offline.note} (Users evaluated: {offline.evaluated_users})</p>
              <div className="pt-2 border-t border-slate-100 dark:border-navy-700 space-y-2">
                <h3 className="text-xs font-semibold uppercase text-slate-500">Recent Platform Activity</h3>
                {recent_activity.map((a: any) => (
                  <p key={a.id} className="text-xs text-slate-600 dark:text-slate-300">
                    <strong>{a.actor}</strong> — {a.summary}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "users" && (
        <div className="card-surface p-5 overflow-x-auto">
          <h2 className="font-semibold text-navy-900 dark:text-white mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-tealaccent-600" /> User Management
          </h2>
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 border-b border-slate-200 dark:border-navy-700">
              <tr>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Username</th>
                <th className="py-2 pr-4">Trips</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-navy-700">
              {usersQuery.data?.map((u: any) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-4">{u.email}</td>
                  <td className="py-2.5 pr-4">{u.username}</td>
                  <td className="py-2.5 pr-4">{u.trip_count}</td>
                  <td className="py-2.5 pr-4">
                    <Badge variant={u.is_active ? "teal" : "rose"}>{u.is_active ? "Active" : "Suspended"}</Badge>
                    {u.is_staff && <span className="ml-1"><Badge variant="navy">Staff</Badge></span>}
                  </td>
                  <td className="py-2.5 flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => userMut.mutate({ id: u.id, payload: { is_active: !u.is_active } })}
                    >
                      {u.is_active ? "Deactivate" : "Activate"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "reviews" && (
        <div className="card-surface p-5 space-y-3">
          <h2 className="font-semibold text-navy-900 dark:text-white">Review Moderation</h2>
          {reviewsQuery.data?.map((rev: any) => (
            <div key={rev.id} className="rounded-xl border border-slate-100 dark:border-navy-700 p-4 flex flex-wrap justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm">{rev.destination_name} — {rev.title}</span>
                  <Badge variant={rev.is_approved ? "teal" : "amber"}>{rev.is_approved ? "Approved" : "Hidden"}</Badge>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{rev.comment}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => modReviewMut.mutate({ id: rev.id, payload: { is_approved: !rev.is_approved } })}
                >
                  <Check className="w-3.5 h-3.5" /> {rev.is_approved ? "Hide" : "Approve"}
                </Button>
                <Button size="sm" variant="danger" onClick={() => delReviewMut.mutate(rev.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "destinations" && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => { e.preventDefault(); createDestMut.mutate(); }}
            className="card-surface p-5 grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <h3 className="sm:col-span-3 font-semibold text-navy-900 dark:text-white">Add Destination</h3>
            <input required placeholder="Name (e.g. Tokyo)" value={newDest.name} onChange={(e) => setNewDest({ ...newDest, name: e.target.value, slug: e.target.value.toLowerCase().replace(/\s+/g, "-") })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm" />
            <input required placeholder="Slug" value={newDest.slug} onChange={(e) => setNewDest({ ...newDest, slug: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm" />
            <input required placeholder="Country" value={newDest.country} onChange={(e) => setNewDest({ ...newDest, country: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm" />
            <input type="number" required placeholder="Daily budget" value={newDest.estimated_daily_budget} onChange={(e) => setNewDest({ ...newDest, estimated_daily_budget: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm" />
            <input required placeholder="Latitude" value={newDest.latitude} onChange={(e) => setNewDest({ ...newDest, latitude: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm" />
            <input required placeholder="Longitude" value={newDest.longitude} onChange={(e) => setNewDest({ ...newDest, longitude: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm" />
            <input required placeholder="Description" value={newDest.description} onChange={(e) => setNewDest({ ...newDest, description: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm" />
            <Button type="submit" loading={createDestMut.isPending}><Plus className="w-4 h-4" /> Create</Button>
          </form>

          <div className="card-surface p-5 space-y-2">
            {destsQuery.data?.results.map((d) => (
              <div key={d.id} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-navy-700 text-sm">
                <span><strong>{d.name}</strong> ({d.country}) — {d.currency} {d.estimated_daily_budget}/day</span>
                <Badge variant="neutral">{d.data_source}</Badge>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
