import React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Heart, Info, Plane, Sparkles, Sliders } from "lucide-react";
import { recommendationsApi, wishlistApi } from "../api/services";
import { extractApiError } from "../api/client";
import { useToast } from "../context/ToastContext";
import { Button } from "../components/common/Button";
import { CardGridSkeleton } from "../components/common/Skeleton";
import { EmptyState, ErrorState } from "../components/common/States";
import { Badge } from "../components/common/UiAtoms";
import { formatCurrency } from "../utils/currency";

export function RecommendationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["personalized-recommendations"],
    queryFn: () => recommendationsApi.personalized(9),
  });

  const saveMut = useMutation({
    mutationFn: (destId: number) => wishlistApi.add({ item_type: "destination", destination: destId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      showToast("Saved to your wishlist!", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-tealaccent-600 dark:text-amberaccent-400 text-xs uppercase tracking-widest font-semibold">
            <Sparkles className="w-4 h-4" /> Hybrid AI Recommendation Engine
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-forest-800 dark:text-white mt-1">
            Destinations Tailored for You
          </h1>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate("/onboarding")}>
          <Sliders className="w-4 h-4" /> Tune Travel Preferences
        </Button>
      </div>

      {data && (
        <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-navy-800 dark:text-slate-200">
            <Info className="w-4 h-4 text-tealaccent-600 shrink-0" />
            <span>{data.mode_reason}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant={data.collaborative_active ? "teal" : "amber"}>
              {data.collaborative_active
                ? `Hybrid Active (${Math.round(data.weights.content * 100)}% Content / ${Math.round(data.weights.collaborative * 100)}% Collab)`
                : "Cold-Start Mode (Content + Popularity Fallback)"}
            </Badge>
            <Badge variant="neutral">{data.algorithm_version}</Badge>
          </div>
        </div>
      )}

      {isLoading ? (
        <CardGridSkeleton count={6} />
      ) : error ? (
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      ) : !data?.results.length ? (
        <EmptyState
          title="No recommendations available yet"
          description="Complete your travel preferences to receive tailored destination suggestions."
          actionLabel="Set Preferences"
          onAction={() => navigate("/onboarding")}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data.results.map((item, idx) => (
            <div key={item.destination.id} className="card-interactive overflow-hidden flex flex-col group">
              <div className="relative h-48 bg-sand-100 overflow-hidden">
                <img
                  src={item.destination.image_url}
                  alt={item.destination.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-forest-950/60 via-transparent to-transparent" />
                <div className="absolute top-3 left-3 flex gap-1.5">
                  <Badge variant="amber">#{idx + 1} • {item.relevance_percent}% Match</Badge>
                </div>
              </div>
              <div className="p-5 flex-1 flex flex-col space-y-3">
                <div>
                  <h3 className="text-lg font-semibold text-navy-900 dark:text-white">{item.destination.name}</h3>
                  <p className="text-xs text-slate-500">
                    {item.destination.country} • Est.{" "}
                    {formatCurrency(item.destination.estimated_daily_budget, item.destination.currency)}/day
                  </p>
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-300 flex-1">{item.explanation}</p>

                {item.matching_interests.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {item.matching_interests.map((tag) => (
                      <Badge key={tag} variant="navy">{tag}</Badge>
                    ))}
                  </div>
                )}

                <div className="text-[11px] text-slate-500 flex items-center justify-between pt-2 border-t border-slate-100 dark:border-navy-700">
                  <span>Content: {Math.round(item.content_score * 100)}%</span>
                  <span>
                    Collab: {item.collaborative_active ? `${Math.round(item.collaborative_score * 100)}%` : "N/A (Cold Start)"}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    to={`/destinations/${item.destination.slug}`}
                    className="flex-1 text-center px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-navy-700"
                  >
                    View Details
                  </Link>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => saveMut.mutate(item.destination.id)}
                    aria-label="Add to wishlist"
                  >
                    <Heart className="w-3.5 h-3.5" />
                  </Button>
                  <Button size="sm" onClick={() => navigate(`/trips?destination=${item.destination.id}`)}>
                    <Plane className="w-3.5 h-3.5" /> Plan Trip
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
