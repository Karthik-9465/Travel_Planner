import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Calendar, Compass, Heart, MessageSquare, Plane, Sparkles, Wallet } from "lucide-react";
import { analyticsApi } from "../api/services";
import { extractApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { formatCurrency } from "../utils/currency";
import { Button } from "../components/common/Button";
import { Skeleton } from "../components/common/Skeleton";
import { ErrorState } from "../components/common/States";
import { Badge } from "../components/common/UiAtoms";

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["user-dashboard"],
    queryFn: analyticsApi.userDashboard,
  });

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto p-8">
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      </div>
    );
  }

  const { stats, upcoming_trips, recent_trips, saved_destinations, recommended, recent_activities } = data;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Welcome & Quick Actions */}
      <div className="relative overflow-hidden rounded-3xl bg-forest-800 text-white p-7 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-elevated">
        <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-amberaccent-500/15 blur-2xl pointer-events-none" />
        <div className="relative space-y-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-amberaccent-400">
            Personal Travel Workspace
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome back, {user?.full_name || user?.username}
          </h1>
          <p className="text-sm text-sand-100/80 max-w-xl">
            Manage upcoming itineraries, explore personalized matches, and track every trip budget in INR.
          </p>
          {!stats.onboarding_completed && (
            <Link to="/onboarding" className="inline-block text-xs font-semibold text-amberaccent-400 hover:underline pt-1">
              Complete your travel preference onboarding for sharper AI recommendations →
            </Link>
          )}
        </div>
        <div className="relative flex flex-wrap gap-2.5 shrink-0">
          <Button size="sm" variant="amber" className="rounded-full" onClick={() => navigate("/trips")}>
            <Plane className="w-4 h-4" /> Plan a Trip
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="rounded-full bg-white/10 border-white/25 text-white hover:bg-white/20 hover:border-white/50"
            onClick={() => navigate("/recommendations")}
          >
            <Sparkles className="w-4 h-4" /> AI Matches
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="rounded-full bg-white/10 border-white/25 text-white hover:bg-white/20 hover:border-white/50"
            onClick={() => navigate("/assistant")}
          >
            <MessageSquare className="w-4 h-4" /> AI Assistant
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Trips", value: stats.total_trips, sub: `${stats.upcoming_trips_count} upcoming`, icon: Plane },
          {
            label: "Planned Budgets",
            value: formatCurrency(
              stats.total_planned_budget,
              stats.total_planned_budget === 0 ? "INR" : stats.preferred_currency || "INR"
            ),
            sub: "Across trips",
            icon: Wallet,
          },
          {
            label: "Actual Logged Spend",
            value: formatCurrency(
              stats.total_actual_spent,
              stats.total_actual_spent === 0 ? "INR" : stats.preferred_currency || "INR"
            ),
            sub: "Tracked expenses",
            icon: Calendar,
          },
          { label: "Saved Wishlist", value: stats.wishlist_count, sub: `${stats.reviews_count} reviews written`, icon: Heart },
        ].map((kpi) => (
          <div key={kpi.label} className="card-surface p-5 flex items-start justify-between">
            <div>
              <span className="text-xs text-slate-500">{kpi.label}</span>
              <p className="text-2xl font-bold text-navy-900 dark:text-white mt-1">{kpi.value}</p>
              <span className="text-xs text-slate-500">{kpi.sub}</span>
            </div>
            <span className="w-9 h-9 rounded-xl bg-tealaccent-50 dark:bg-tealaccent-700/20 text-tealaccent-600 flex items-center justify-center">
              <kpi.icon className="w-4 h-4" />
            </span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upcoming & Recent Trips */}
        <div className="lg:col-span-2 card-surface p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-lg text-navy-900 dark:text-white">
              {upcoming_trips.length ? "Upcoming Trips" : "Recent Trips"}
            </h2>
            <Link to="/trips" className="text-xs font-semibold text-tealaccent-600 hover:underline">
              View all trips
            </Link>
          </div>
          {(upcoming_trips.length ? upcoming_trips : recent_trips).length === 0 ? (
            <p className="text-sm text-slate-500 py-6">No trips created yet. Start planning your next journey!</p>
          ) : (
            <div className="space-y-3">
              {(upcoming_trips.length ? upcoming_trips : recent_trips).map((t: any) => (
                <Link
                  key={t.id}
                  to={`/trips/${t.id}`}
                  className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-slate-100 dark:border-navy-700 hover:bg-slate-50 dark:hover:bg-navy-700/40"
                >
                  <div>
                    <h3 className="font-semibold text-sm text-navy-900 dark:text-white">{t.title}</h3>
                    <p className="text-xs text-slate-500">
                      {t.destination_detail.name}, {t.destination_detail.country} • {t.departure_date} to {t.return_date}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="teal">{t.currency} {Number(t.total_budget).toFixed(0)}</Badge>
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="card-surface p-6 space-y-4">
          <h2 className="font-semibold text-lg text-navy-900 dark:text-white">Recent Activity</h2>
          {recent_activities.length === 0 ? (
            <p className="text-sm text-slate-500">Activities will appear as you plan trips and log expenses.</p>
          ) : (
            <div className="space-y-3">
              {recent_activities.map((a: any, i: number) => (
                <div key={i} className="border-l-2 border-tealaccent-500 pl-3 py-0.5">
                  <p className="text-sm font-medium text-navy-900 dark:text-white">{a.title}</p>
                  <p className="text-xs text-slate-500">{a.subtitle}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recommended & Saved */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-surface p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-lg text-navy-900 dark:text-white">Recommended For You</h2>
            <Link to="/recommendations" className="text-xs font-semibold text-tealaccent-600 hover:underline">
              Explore all matches
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {recommended?.results?.map((item: any) => (
              <Link
                key={item.destination.id}
                to={`/destinations/${item.destination.slug}`}
                className="rounded-xl border border-slate-100 dark:border-navy-700 p-4 hover:border-tealaccent-500 transition-colors space-y-1.5"
              >
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-sm text-navy-900 dark:text-white">{item.destination.name}</span>
                  <Badge variant="teal">{item.relevance_percent}% Match</Badge>
                </div>
                <p className="text-xs text-slate-500 line-clamp-2">{item.explanation}</p>
              </Link>
            ))}
          </div>
        </div>

        <div className="card-surface p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-lg text-navy-900 dark:text-white">Saved Destinations</h2>
            <Link to="/wishlist" className="text-xs font-semibold text-tealaccent-600 hover:underline">
              Wishlist
            </Link>
          </div>
          {saved_destinations.length === 0 ? (
            <p className="text-sm text-slate-500">Save destinations while browsing to pin them here.</p>
          ) : (
            <div className="space-y-2.5">
              {saved_destinations.map((d: any) => (
                <Link
                  key={d.id}
                  to={`/destinations/${d.slug}`}
                  className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 dark:border-navy-700 hover:bg-slate-50 dark:hover:bg-navy-700/40"
                >
                  <span className="text-sm font-medium flex items-center gap-2">
                    <Compass className="w-4 h-4 text-tealaccent-600" /> {d.name}
                  </span>
                  <span className="text-xs text-slate-500">{d.country}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
