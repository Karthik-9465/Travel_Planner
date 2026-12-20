import React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Bookmark, Heart, Trash2, ArrowRight } from "lucide-react";
import { wishlistApi } from "../api/services";
import { extractApiError } from "../api/client";
import { useToast } from "../context/ToastContext";
import { Skeleton } from "../components/common/Skeleton";
import { EmptyState, ErrorState } from "../components/common/States";
import { Badge } from "../components/common/UiAtoms";

export function WishlistPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: itemsData, isLoading, error, refetch } = useQuery({
    queryKey: ["wishlist"],
    queryFn: () => wishlistApi.list(),
  });

  const { data: savedTripsData } = useQuery({
    queryKey: ["saved-trips"],
    queryFn: wishlistApi.savedTrips,
  });

  const removeItemMut = useMutation({
    mutationFn: (id: number) => wishlistApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      showToast("Removed from wishlist.", "info");
    },
  });

  const removeSavedTripMut = useMutation({
    mutationFn: (id: number) => wishlistApi.removeSavedTrip(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saved-trips"] });
      showToast("Removed from saved trips.", "info");
    },
  });

  if (isLoading) return <div className="max-w-7xl mx-auto p-6"><Skeleton className="h-64 w-full rounded-2xl" /></div>;
  if (error) return <div className="max-w-3xl mx-auto p-6"><ErrorState message={extractApiError(error)} onRetry={() => refetch()} /></div>;

  const items = itemsData?.results || [];
  const savedTrips = savedTripsData?.results || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div>
        <span className="text-xs font-semibold uppercase tracking-widest text-tealaccent-600 dark:text-amberaccent-400">
          Saved Collection
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-forest-800 dark:text-white mt-1">
          Wishlist &amp; Saved Trips
        </h1>
        <p className="text-sm text-mutedslate dark:text-slate-300 mt-1.5">
          Your bookmarked destinations, hotels, attractions, and organized itineraries.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-navy-900 dark:text-white flex items-center gap-2">
          <Heart className="w-5 h-5 text-rose-500" /> Saved Places ({items.length})
        </h2>
        {items.length === 0 ? (
          <EmptyState
            title="Your wishlist is empty"
            description="Save destinations, hotels, or attractions while exploring to revisit them here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((w: any) => {
              const title =
                w.destination_detail?.name || w.hotel_detail?.name || w.attraction_detail?.name || "Saved Item";
              const subtitle =
                w.destination_detail?.country ||
                w.hotel_detail?.destination_name ||
                w.attraction_detail?.destination_name ||
                "";
              return (
                <div key={w.id} className="card-surface p-5 flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <Badge variant="teal">{w.item_type}</Badge>
                    <h3 className="font-semibold text-navy-900 dark:text-white">{title}</h3>
                    <p className="text-xs text-slate-500">{subtitle}</p>
                    {w.destination_detail && (
                      <Link
                        to={`/destinations/${w.destination_detail.slug}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-tealaccent-600 pt-1"
                      >
                        View destination <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItemMut.mutate(w.id)}
                    className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg"
                    aria-label="Remove wishlist item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-navy-900 dark:text-white flex items-center gap-2">
          <Bookmark className="w-5 h-5 text-tealaccent-600" /> Saved Trip Folders ({savedTrips.length})
        </h2>
        {savedTrips.length === 0 ? (
          <p className="text-sm text-slate-500">Bookmark any trip from its detail workspace to organize it here.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {savedTrips.map((st: any) => (
              <div key={st.id} className="card-surface p-5 flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <Badge variant="navy">{st.folder_name}</Badge>
                  <h3 className="font-semibold text-navy-900 dark:text-white">{st.trip_detail?.title}</h3>
                  <p className="text-xs text-slate-500">
                    {st.trip_detail?.destination_detail?.name} • {st.trip_detail?.departure_date}
                  </p>
                  <Link
                    to={`/trips/${st.trip}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-tealaccent-600 pt-1"
                  >
                    Open trip <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={() => removeSavedTripMut.mutate(st.id)}
                  className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg"
                  aria-label="Remove saved trip"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
