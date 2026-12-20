import React, { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Calendar, Heart, Info, Loader2, MapPin, Plane, RefreshCw, Trash2, Edit3 } from "lucide-react";
import { destinationsApi, formatDisplayAddress, isValidDestinationSlug, mapsApi, reviewsApi, wishlistApi } from "../api/services";
import { extractApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { reviewSchema } from "../validations/schemas";
import { Button } from "../components/common/Button";
import { Skeleton } from "../components/common/Skeleton";
import { ErrorState } from "../components/common/States";
import { Badge, StarRating } from "../components/common/UiAtoms";
import { WeatherPanel } from "../components/weather/WeatherPanel";
import { DESTINATION_FALLBACK_IMAGE } from "../components/destinations/DestinationCard";
import { InteractiveMapView, type MapMarkerPoint } from "../components/maps/InteractiveMapView";

export function DestinationDetailPage() {
  const { slug = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const validSlug = isValidDestinationSlug(slug) ? slug.trim() : "";
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const mapSectionRef = useRef<HTMLDivElement | null>(null);
  const urlTab = searchParams.get("tab");
  const requestedPlaceId = searchParams.get("place") || undefined;
  const requestedCategory = searchParams.get("category") || undefined;
  const [activeTab, setActiveTab] = useState<"attractions" | "hotels" | "restaurants" | "map">(
    urlTab === "map" || urlTab === "hotels" || urlTab === "restaurants" || urlTab === "attractions"
      ? urlTab
      : "attractions"
  );
  const [editingReviewId, setEditingReviewId] = useState<number | null>(null);

  useEffect(() => {
    if (urlTab === "map" || urlTab === "hotels" || urlTab === "restaurants" || urlTab === "attractions") {
      setActiveTab(urlTab);
    }
  }, [urlTab]);

  useEffect(() => {
    if (activeTab === "map" && (urlTab === "map" || requestedPlaceId)) {
      const timer = setTimeout(() => {
        mapSectionRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [activeTab, urlTab, requestedPlaceId]);

  const { data: dest, isLoading, error, refetch } = useQuery({
    queryKey: ["destination-detail", validSlug],
    queryFn: () => destinationsApi.detail(validSlug),
    enabled: Boolean(validSlug),
  });

  const { data: reviewsData } = useQuery({
    queryKey: ["destination-reviews", dest?.id],
    queryFn: () => reviewsApi.list(dest!.id),
    enabled: Boolean(dest?.id),
  });

  const {
    data: placesData,
    isFetching: placesLoading,
    isError: placesQueryError,
    refetch: refetchPlaces,
  } = useQuery({
    queryKey: ["ola-nearby", validSlug, "all", 5000],
    queryFn: ({ signal }) => mapsApi.nearbyPlaces(validSlug, "all", 5000, signal),
    enabled: Boolean(validSlug),
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 300_000,
  });

  const [retainedPlaces, setRetainedPlaces] = useState<typeof placesData>(undefined);

  useEffect(() => {
    setRetainedPlaces(undefined);
  }, [validSlug]);

  useEffect(() => {
    if (placesData?.available) {
      setRetainedPlaces(placesData);
    }
  }, [placesData]);

  const effectivePlaces = placesData?.available ? placesData : retainedPlaces;
  const placesRetainedFallback = Boolean(!placesData?.available && retainedPlaces?.available && (placesQueryError || placesData));
  const placesIsCached = Boolean(effectivePlaces?.cached || placesRetainedFallback);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(reviewSchema),
    defaultValues: { title: "", comment: "", score: 5 },
  });

  const wishlistMut = useMutation({
    mutationFn: () => wishlistApi.add({ item_type: "destination", destination: dest!.id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      showToast("Added to your wishlist!", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const reviewMut = useMutation({
    mutationFn: (vals: { title: string; comment: string; score: number }) =>
      editingReviewId
        ? reviewsApi.update(editingReviewId, vals)
        : reviewsApi.create({ ...vals, destination: dest!.id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["destination-reviews", dest?.id] });
      queryClient.invalidateQueries({ queryKey: ["destination-detail", validSlug] });
      setEditingReviewId(null);
      reset({ title: "", comment: "", score: 5 });
      showToast("Review saved.", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const deleteReviewMut = useMutation({
    mutationFn: (id: number) => reviewsApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["destination-reviews", dest?.id] });
      queryClient.invalidateQueries({ queryKey: ["destination-detail", validSlug] });
      showToast("Review deleted.", "info");
    },
  });

  if (!validSlug) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <ErrorState
          message="Invalid destination slug. Please select a valid destination from the catalog."
          onRetry={() => navigate("/destinations")}
        />
      </div>
    );
  }
  if (isLoading) return <div className="max-w-7xl mx-auto p-6"><Skeleton className="h-96 w-full rounded-2xl" /></div>;
  if (error || !dest) return <div className="max-w-3xl mx-auto p-6"><ErrorState message={extractApiError(error)} onRetry={() => refetch()} /></div>;

  const markers: MapMarkerPoint[] = [
    ...(dest.attractions || []).map((a) => ({
      id: `attr-${a.id}`,
      type: "attraction" as const,
      name: a.name,
      category: a.category,
      latitude: Number(a.latitude),
      longitude: Number(a.longitude),
    })),
    ...(dest.hotels || []).map((h) => ({
      id: `hotel-${h.id}`,
      type: "hotel" as const,
      name: h.name,
      category: h.category,
      latitude: Number(h.latitude),
      longitude: Number(h.longitude),
    })),
    ...(dest.restaurants || []).map((r) => ({
      id: `rest-${r.id}`,
      type: "restaurant" as const,
      name: r.name,
      category: r.cuisine_type,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
    })),
  ];

  const myReview = reviewsData?.results.find((r) => r.is_owner);

  const namedOlaPlaces = (effectivePlaces?.available ? effectivePlaces.results : []).filter(
    (p) => Boolean(p.name?.trim())
  );
  const olaAttractions = namedOlaPlaces.filter((p) => p.type === "attraction");
  const olaHotels = namedOlaPlaces.filter((p) => p.type === "hotel");
  const olaRestaurants = namedOlaPlaces.filter((p) => p.type === "restaurant");
  const olaCafes = namedOlaPlaces.filter((p) => p.type === "cafe");

  const dbAttractionsCount = dest.attractions?.length || 0;
  const dbHotelsCount = dest.hotels?.length || 0;
  const dbRestaurantsCount = dest.restaurants?.length || 0;

  const renderOlaPlacesSection = (label: string, items: typeof namedOlaPlaces) => (
    <div className="pt-4 border-t border-slate-100 dark:border-navy-700 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-tealaccent-600">
            {placesIsCached ? `Cached Ola ${label}` : `Live Ola ${label}`} ({effectivePlaces?.available ? items.length : 0})
          </h4>
          {effectivePlaces?.available && (
            <Badge variant={placesIsCached ? "navy" : "teal"}>
              {placesIsCached ? `Cached Ola Places (${items.length})` : `Ola Places (${items.length})`}
            </Badge>
          )}
          {(placesQueryError || (placesData && !placesData.available)) && <Badge variant="amber">Unavailable</Badge>}
        </div>
        <Button size="sm" variant="outline" onClick={() => refetchPlaces()} loading={placesLoading}>
          <RefreshCw className="w-3.5 h-3.5" /> {placesData && !placesData.available ? "Retry" : "Refresh"}
        </Button>
      </div>
      <p className="text-[11px] text-slate-500">
        Nearby results from Ola Maps Places API within 5 km — displayed separately from curated database catalog records.
      </p>

      {placesLoading && !effectivePlaces ? (
        <div className="flex items-center gap-2 text-xs text-slate-500 py-3">
          <Loader2 className="w-4 h-4 animate-spin text-tealaccent-600" />
          <span>Fetching nearby {label.toLowerCase()} from Ola Maps Places API...</span>
        </div>
      ) : (
        <>
          {placesQueryError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-900/20 border border-rose-200 p-3.5 text-xs text-rose-800 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" /> Could not reach the Ola Places nearby endpoint.
                {placesRetainedFallback ? ` Showing ${items.length} previously cached places.` : ""}
              </span>
              <Button size="sm" variant="outline" onClick={() => refetchPlaces()} loading={placesLoading}>
                Retry
              </Button>
            </div>
          )}
          {placesData && !placesData.available && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {placesData.message || `Live ${label.toLowerCase()} from Ola Places are temporarily unavailable.`}
                {placesRetainedFallback ? ` Showing ${items.length} previously cached places.` : ""}
              </span>
              <Button size="sm" variant="outline" onClick={() => refetchPlaces()} loading={placesLoading}>
                Retry
              </Button>
            </div>
          )}
          {effectivePlaces?.available && items.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              No nearby Ola Places {label.toLowerCase()} were found within 5 km of {dest.name}.
            </p>
          ) : effectivePlaces?.available ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
              {items.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-100 dark:border-navy-700 p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-navy-900 dark:text-white">{p.name}</span>
                    <Badge variant={placesIsCached ? "navy" : "teal"}>
                      {placesIsCached ? "Cached Ola" : "Ola Places"}
                    </Badge>
                  </div>
                  <p className="text-slate-500">
                    {p.category}
                    {p.rating != null ? ` • ★ ${p.rating.toFixed(1)}` : ""}
                    {p.user_rating_count ? ` (${p.user_rating_count})` : ""}
                  </p>
                  <p className="text-slate-500">{formatDisplayAddress(p.address)}</p>
                  {p.metadata?.opening_hours && <p className="text-slate-400">Hours: {p.metadata.opening_hours}</p>}
                  <button
                    type="button"
                    onClick={() => {
                      const next = new URLSearchParams(searchParams);
                      next.set("tab", "map");
                      next.set("place", p.place_id || p.id);
                      next.set("category", p.type === "hotel" || p.type === "restaurant" || p.type === "cafe" ? p.type : "attraction");
                      setSearchParams(next, { replace: true });
                      setActiveTab("map");
                    }}
                    className="pt-1 text-[11px] font-semibold text-tealaccent-600 hover:underline inline-flex items-center gap-1"
                  >
                    <MapPin className="w-3 h-3" /> View on Interactive Map
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Hero Banner */}
      <div className="card-surface overflow-hidden">
        <div className="relative h-72 sm:h-96 bg-slate-200">
          <img
            src={dest.image_url || DESTINATION_FALLBACK_IMAGE}
            alt={dest.name}
            onError={(e) => {
              if (e.currentTarget.src !== DESTINATION_FALLBACK_IMAGE) {
                e.currentTarget.src = DESTINATION_FALLBACK_IMAGE;
              }
            }}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-navy-900/80 via-navy-900/20 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 text-white flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <Badge variant="teal">{dest.data_source === "curated_seed" ? "Curated Seed Catalog" : "Verified Data"}</Badge>
                {dest.categories.map((c) => (
                  <Badge key={c.id} variant="navy">{c.name}</Badge>
                ))}
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold">{dest.name}</h1>
              <p className="text-sm text-slate-200 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-tealaccent-100" /> {dest.country} {dest.region ? `• ${dest.region}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {user && (
                <Button variant="outline" className="bg-white/95 text-navy-900 border-white" onClick={() => wishlistMut.mutate()}>
                  <Heart className="w-4 h-4" /> Save
                </Button>
              )}
              <Button onClick={() => navigate(user ? `/trips?destination=${dest.id}` : "/login")}>
                <Plane className="w-4 h-4" /> Plan a Trip
              </Button>
            </div>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{dest.description}</p>
            {dest.travel_tips && (
              <div className="rounded-xl bg-sand-50 dark:bg-navy-900/50 p-4 space-y-2">
                <h3 className="text-sm font-semibold text-navy-900 dark:text-white">
                  Travel Tips
                </h3>

                <ul className="list-disc pl-5 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                  {(Array.isArray(dest.travel_tips)
                    ? dest.travel_tips
                    : [dest.travel_tips]
                  ).map((tip, index) => (
                    <li key={index}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="space-y-3 bg-sand-50 dark:bg-navy-900/50 rounded-xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">Community Rating</span>
              <StarRating value={dest.average_rating} count={dest.rating_count} />
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Estimated Daily Budget</span>
              <span className="text-xl font-bold text-navy-900 dark:text-white">
                {dest.currency} {Number(dest.estimated_daily_budget).toFixed(0)} / day
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Best Time to Visit</span>
              <span className="text-sm font-medium text-navy-800 dark:text-slate-200">{dest.best_time_to_visit || "Seasonal estimate"}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Weather */}
      <WeatherPanel destinationSlug={dest.slug} />

      {/* Attractions, Hotels, Restaurants, Interactive Map */}
      <div className="card-surface p-6 space-y-6">
        <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-navy-700 pb-3">
          {[
            {
              key: "attractions",
              label: `Attractions (${dbAttractionsCount}${effectivePlaces?.available ? ` DB • ${olaAttractions.length} Ola` : ""})`,
            },
            {
              key: "hotels",
              label: `Hotels (${dbHotelsCount}${effectivePlaces?.available ? ` DB • ${olaHotels.length} Ola` : ""})`,
            },
            {
              key: "restaurants",
              label: `Restaurants (${dbRestaurantsCount}${effectivePlaces?.available ? ` DB • ${olaRestaurants.length} Ola` : ""})`,
            },
            {
              key: "map",
              label: `Interactive Map (${markers.length + (effectivePlaces?.available ? effectivePlaces.results.length : 0)})`,
            },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key as any)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${activeTab === t.key
                ? "bg-tealaccent-600 text-white"
                : "text-navy-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-navy-800"
                }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === "attractions" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold uppercase tracking-wider text-slate-500">
                  Database Attractions ({dbAttractionsCount})
                </span>
                {effectivePlaces?.available && (
                  <span className="font-semibold uppercase tracking-wider text-tealaccent-600">
                    • {placesIsCached ? "Cached Ola Attractions" : "Live Ola Attractions"} ({olaAttractions.length})
                  </span>
                )}
              </div>
              <Badge variant="neutral">Database Catalog</Badge>
            </div>
            {dest.attractions && dest.attractions.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dest.attractions.map((a) => (
                  <div key={a.id} className="rounded-xl border border-slate-200 dark:border-navy-700 p-4 space-y-2">
                    <div className="flex justify-between gap-2">
                      <h4 className="font-semibold text-navy-900 dark:text-white">{a.name}</h4>
                      <StarRating value={a.rating} />
                    </div>
                    <Badge variant="navy">{a.category}</Badge>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{a.description}</p>
                    <p className="text-xs text-slate-500">
                      Est. cost: {a.currency} {Number(a.estimated_cost).toFixed(0)} • ~{a.suggested_duration_minutes} mins • {a.opening_hours_note}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No catalog attractions recorded for {dest.name} yet.</p>
            )}
            {renderOlaPlacesSection("Attractions", olaAttractions)}
          </div>
        )}

        {activeTab === "hotels" && (
          <div className="space-y-5">
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Info className="w-4 h-4 text-tealaccent-600" />
              Informational hotel planning estimates only — VoyageAI does not process hotel reservations or payments.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold uppercase tracking-wider text-slate-500">
                  Database Hotels ({dbHotelsCount})
                </span>
                {effectivePlaces?.available && (
                  <span className="font-semibold uppercase tracking-wider text-tealaccent-600">
                    • {placesIsCached ? "Cached Ola Hotels" : "Live Ola Hotels"} ({olaHotels.length})
                  </span>
                )}
              </div>
              <Badge variant="neutral">Database Catalog</Badge>
            </div>
            {dest.hotels && dest.hotels.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dest.hotels.map((h) => (
                  <div key={h.id} className="rounded-xl border border-slate-200 dark:border-navy-700 p-4 space-y-2">
                    <div className="flex justify-between gap-2">
                      <h4 className="font-semibold text-navy-900 dark:text-white">{h.name}</h4>
                      <StarRating value={h.rating} />
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="teal">{h.category}</Badge>
                      <span className="text-xs font-semibold">{h.currency} {Number(h.price_per_night).toFixed(0)}/night (est.)</span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{h.description}</p>
                    <p className="text-xs text-slate-500">{h.address}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No catalog hotels recorded for {dest.name} yet.</p>
            )}
            {renderOlaPlacesSection("Hotels", olaHotels)}
          </div>
        )}

        {activeTab === "restaurants" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold uppercase tracking-wider text-slate-500">
                  Database Restaurants ({dbRestaurantsCount})
                </span>
                {effectivePlaces?.available && (
                  <span className="font-semibold uppercase tracking-wider text-tealaccent-600">
                    • {placesIsCached ? "Cached Ola Restaurants" : "Live Ola Restaurants"} ({olaRestaurants.length})
                    {olaCafes.length > 0 ? ` • Cafes (${olaCafes.length})` : ""}
                  </span>
                )}
              </div>
              <Badge variant="neutral">Database Catalog</Badge>
            </div>
            {dest.restaurants && dest.restaurants.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dest.restaurants.map((r) => (
                  <div key={r.id} className="rounded-xl border border-slate-200 dark:border-navy-700 p-4 space-y-2">
                    <div className="flex justify-between gap-2">
                      <h4 className="font-semibold text-navy-900 dark:text-white">{r.name}</h4>
                      <StarRating value={r.rating} />
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="amber">{r.cuisine_type}</Badge>
                      <span className="text-xs text-slate-500">Avg. {r.currency} {Number(r.average_cost).toFixed(0)}/person</span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{r.description}</p>
                    <p className="text-xs text-slate-500">{r.address}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No catalog restaurants recorded for {dest.name} yet.</p>
            )}
            {renderOlaPlacesSection("Restaurants", olaRestaurants)}
          </div>
        )}

        {activeTab === "map" && (
          <div id="interactive-map" ref={mapSectionRef} className="scroll-mt-24">
            <InteractiveMapView
              center={{
                name: dest.name,
                latitude: Number(dest.latitude),
                longitude: Number(dest.longitude),
              }}
              destinationSlug={dest.slug}
              markers={markers}
              autoLoadLive
              initialSelectedPlaceId={requestedPlaceId}
              initialNearbyCategory={requestedCategory}
            />
          </div>
        )}
      </div>

      {/* Ratings & Reviews */}
      <div className="card-surface p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-navy-900 dark:text-white">Traveler Ratings &amp; Reviews</h2>
            <p className="text-xs text-slate-500">Your ratings power our collaborative filtering recommendations.</p>
          </div>
          <StarRating value={dest.average_rating} count={dest.rating_count} />
        </div>

        {user && (!myReview || editingReviewId) && (
          <form
            onSubmit={handleSubmit((v) => reviewMut.mutate(v))}
            className="rounded-xl bg-sand-50 dark:bg-navy-900/50 p-4 space-y-3 border border-slate-200 dark:border-navy-700"
          >
            <h3 className="text-sm font-semibold">{editingReviewId ? "Edit Your Review" : "Write a Review"}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                {...register("title")}
                placeholder="Review headline"
                className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-800 text-sm"
              />
              <select
                {...register("score")}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-800 text-sm"
              >
                {[5, 4, 3, 2, 1].map((s) => (
                  <option key={s} value={s}>{s} Stars</option>
                ))}
              </select>
            </div>
            {errors.title && <p className="text-xs text-rose-600">{String(errors.title.message)}</p>}
            <textarea
              rows={3}
              {...register("comment")}
              placeholder="Share what stood out about this destination..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-800 text-sm"
            />
            {errors.comment && <p className="text-xs text-rose-600">{String(errors.comment.message)}</p>}
            <div className="flex gap-2">
              <Button type="submit" size="sm" loading={reviewMut.isPending}>
                {editingReviewId ? "Update Review" : "Submit Review"}
              </Button>
              {editingReviewId && (
                <Button type="button" size="sm" variant="ghost" onClick={() => setEditingReviewId(null)}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        )}

        <div className="space-y-3">
          {reviewsData?.results.length ? (
            reviewsData.results.map((rev) => (
              <div key={rev.id} className="rounded-xl border border-slate-100 dark:border-navy-700 p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="font-semibold text-sm text-navy-900 dark:text-white">{rev.title}</h4>
                    <p className="text-xs text-slate-500">By {rev.author_name}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {rev.rating_score && <StarRating value={rev.rating_score} />}
                    {rev.is_owner && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingReviewId(rev.id);
                            setValue("title", rev.title);
                            setValue("comment", rev.comment);
                            setValue("score", rev.rating_score || 5);
                          }}
                          className="p-1 text-slate-500 hover:text-navy-900"
                          aria-label="Edit review"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteReviewMut.mutate(rev.id)}
                          className="p-1 text-rose-600"
                          aria-label="Delete review"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">{rev.comment}</p>
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-500">No reviews yet. Be the first to rate this destination.</p>
          )}
        </div>
      </div>
    </div>
  );
}
