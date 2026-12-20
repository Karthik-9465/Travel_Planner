import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { Bookmark, Calendar, Copy, MapPin, Plus, Share2, Trash2, Users } from "lucide-react";
import { mapsApi, tripsApi, wishlistApi } from "../api/services";
import { extractApiError } from "../api/client";
import { useToast } from "../context/ToastContext";
import type { RouteTravelMode, TripTraveler } from "../types";
import { Button } from "../components/common/Button";
import { Skeleton } from "../components/common/Skeleton";
import { ErrorState } from "../components/common/States";
import { Badge } from "../components/common/UiAtoms";
import { ItineraryManager } from "../components/itinerary/ItineraryManager";
import { BudgetManager } from "../components/budget/BudgetManager";
import { WeatherPanel } from "../components/weather/WeatherPanel";
import { InteractiveMapView, type MapMarkerPoint } from "../components/maps/InteractiveMapView";

export function TripDetailPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [tab, setTab] = useState<"itinerary" | "budget" | "weather" | "map" | "settings">("itinerary");
  const [routeProfile, setRouteProfile] = useState<RouteTravelMode>("driving");
  const [tripForm, setTripForm] = useState({
    title: "",
    starting_location: "",
    departure_date: "",
    return_date: "",
    travelers_count: 1,
    travel_type: "couple",
    total_budget: "0",
    currency: "INR",
    status: "planning",
    notes: "",
  });
  const [travelers, setTravelers] = useState<TripTraveler[]>([]);

  const { data: trip, isLoading, error, refetch } = useQuery({
    queryKey: ["trip", id],
    queryFn: () => tripsApi.detail(id),
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (trip) {
      setTripForm({
        title: trip.title,
        starting_location: trip.starting_location,
        departure_date: trip.departure_date,
        return_date: trip.return_date,
        travelers_count: trip.travelers_count,
        travel_type: trip.travel_type,
        total_budget: trip.total_budget,
        currency: trip.currency,
        status: trip.status,
        notes: trip.notes || "",
      });
      setTravelers(trip.travelers || []);
    }
  }, [trip]);

  const updateTripMut = useMutation({
    mutationFn: (payload: Record<string, unknown>) => tripsApi.update(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip", id] });
      queryClient.invalidateQueries({ queryKey: ["trips"] });
      queryClient.invalidateQueries({ queryKey: ["budget-summary", Number(id)] });
      showToast("Trip details and travelers updated.", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const { data: routeData, isFetching: routeFetching } = useQuery({
    queryKey: ["trip-route", id, routeProfile],
    queryFn: () => mapsApi.tripRoute(id, true, routeProfile),
    enabled: Boolean(id) && tab === "map",
  });

  const shareMut = useMutation({
    mutationFn: (enable: boolean) => tripsApi.toggleShare(id, enable),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["trip", id] });
      showToast(res.is_shared ? "Controlled share link enabled." : "Share link disabled.", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const saveTripMut = useMutation({
    mutationFn: () => wishlistApi.saveTrip({ trip: trip!.id, folder_name: "Planned Trips" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saved-trips"] });
      showToast("Trip bookmarked to Saved Trips.", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  if (isLoading) return <div className="max-w-7xl mx-auto p-6"><Skeleton className="h-80 w-full rounded-2xl" /></div>;
  if (error || !trip) return <div className="max-w-3xl mx-auto p-6"><ErrorState message={extractApiError(error)} onRetry={() => refetch()} /></div>;

  const shareUrl = `${window.location.origin}/trips/shared/${trip.share_token}`;

  const mapMarkers: MapMarkerPoint[] = routeData
    ? [
        ...routeData.waypoints.map((w: any) => ({
          id: `wp-${w.activity_id}`,
          type: "waypoint" as const,
          name: `Day ${w.day_number}: ${w.title}`,
          category: `${w.time_slot} • ${w.start_time}`,
          latitude: w.latitude,
          longitude: w.longitude,
        })),
        ...routeData.catalog_markers.map((m: any) => ({
          id: m.id,
          type: m.type,
          name: m.name,
          category: m.category,
          latitude: m.latitude,
          longitude: m.longitude,
        })),
      ]
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="card-surface p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="teal">{trip.status}</Badge>
            <Badge variant="navy">{trip.duration_days} Days</Badge>
            <Badge variant="neutral">{trip.travel_type}</Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy-900 dark:text-white">{trip.title}</h1>
          <div className="flex flex-wrap gap-4 text-sm text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-tealaccent-600" />
              {trip.starting_location} →{" "}
              <Link to={`/destinations/${trip.destination_detail.slug}`} className="text-tealaccent-600 hover:underline font-medium">
                {trip.destination_detail.name}, {trip.destination_detail.country}
              </Link>
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-slate-400" />
              {trip.departure_date} – {trip.return_date}
            </span>
            <span className="flex items-center gap-1.5">
              <Users className="w-4 h-4 text-slate-400" />
              {trip.travelers_count} travelers
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => saveTripMut.mutate()}>
            <Bookmark className="w-4 h-4" /> Bookmark
          </Button>
          <Button variant="outline" size="sm" onClick={() => shareMut.mutate(!trip.is_shared)}>
            <Share2 className="w-4 h-4" /> {trip.is_shared ? "Disable Share" : "Share Link"}
          </Button>
          {trip.is_shared && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                navigator.clipboard.writeText(shareUrl);
                showToast("Share link copied to clipboard!", "success");
              }}
            >
              <Copy className="w-4 h-4" /> Copy Link
            </Button>
          )}
        </div>
      </div>

      {trip.is_shared && (
        <div className="rounded-xl bg-tealaccent-50 dark:bg-tealaccent-700/20 border border-tealaccent-200 dark:border-tealaccent-700 px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>Public read-only link active: <code className="font-mono">{shareUrl}</code></span>
          <Link to={`/trips/shared/${trip.share_token}`} className="font-semibold text-tealaccent-700 dark:text-tealaccent-100 underline">
            Preview Shared View
          </Link>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-navy-700 pb-3">
        {[
          { key: "itinerary", label: "Day-by-Day Itinerary" },
          { key: "budget", label: "Budget & Expenses" },
          { key: "weather", label: "Weather Forecast" },
          { key: "map", label: "Interactive Map & Route" },
          { key: "settings", label: "Edit Trip & Travelers" },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as any)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
              tab === item.key
                ? "bg-tealaccent-600 text-white"
                : "text-navy-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-navy-800"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "itinerary" && <ItineraryManager tripId={trip.id} currency={trip.currency} />}
      {tab === "budget" && <BudgetManager tripId={trip.id} currency={trip.currency} />}
      {tab === "weather" && (
        <WeatherPanel
          destinationSlug={trip.destination_detail.slug}
          startDate={trip.departure_date}
          endDate={trip.return_date}
        />
      )}
      {tab === "map" && (
        <div className="card-surface p-6">
          <InteractiveMapView
            center={{
              name: trip.destination_detail.name,
              latitude: Number(trip.destination_detail.latitude),
              longitude: Number(trip.destination_detail.longitude),
            }}
            destinationSlug={trip.destination_detail.slug}
            markers={mapMarkers}
            showRoute
            roadRoute={routeData?.road_route || null}
            routeProfile={routeProfile}
            onRouteProfileChange={setRouteProfile}
            routeLoading={routeFetching}
          />
        </div>
      )}
      {tab === "settings" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateTripMut.mutate({
              ...tripForm,
              travelers_count: Number(tripForm.travelers_count),
              total_budget: Number(tripForm.total_budget),
              travelers: travelers.filter((t) => t.name.trim().length > 0),
            });
          }}
          className="card-surface p-6 space-y-6"
        >
          <h2 className="text-lg font-semibold text-navy-900 dark:text-white">Update Trip Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Title</label>
              <input
                required
                value={tripForm.title}
                onChange={(e) => setTripForm({ ...tripForm, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Starting Location</label>
              <input
                required
                value={tripForm.starting_location}
                onChange={(e) => setTripForm({ ...tripForm, starting_location: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select
                value={tripForm.status}
                onChange={(e) => setTripForm({ ...tripForm, status: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              >
                <option value="planning">Planning</option>
                <option value="confirmed">Ready / Confirmed</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Departure Date</label>
              <input
                type="date"
                required
                value={tripForm.departure_date}
                onChange={(e) => setTripForm({ ...tripForm, departure_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Return Date</label>
              <input
                type="date"
                required
                value={tripForm.return_date}
                onChange={(e) => setTripForm({ ...tripForm, return_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Total Budget ({tripForm.currency})</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={tripForm.total_budget}
                onChange={(e) => setTripForm({ ...tripForm, total_budget: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Travelers Count</label>
              <input
                type="number"
                min="1"
                max="50"
                value={tripForm.travelers_count}
                onChange={(e) => setTripForm({ ...tripForm, travelers_count: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Notes</label>
              <input
                value={tripForm.notes}
                onChange={(e) => setTripForm({ ...tripForm, notes: e.target.value })}
                placeholder="Flight notes, accessibility, packing reminders..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-navy-700">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-navy-900 dark:text-white">
                Travelers Roster ({travelers.length})
              </h3>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setTravelers([...travelers, { name: "", age_group: "adult", email: "", notes: "" }])
                }
              >
                <Plus className="w-3.5 h-3.5" /> Add Traveler
              </Button>
            </div>
            {travelers.length === 0 ? (
              <p className="text-xs text-slate-500">No individual traveler records added yet.</p>
            ) : (
              <div className="space-y-2">
                {travelers.map((t, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center">
                    <input
                      placeholder="Full name"
                      value={t.name}
                      onChange={(e) => {
                        const copy = [...travelers];
                        copy[idx] = { ...t, name: e.target.value };
                        setTravelers(copy);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs"
                    />
                    <select
                      value={t.age_group}
                      onChange={(e) => {
                        const copy = [...travelers];
                        copy[idx] = { ...t, age_group: e.target.value as TripTraveler["age_group"] };
                        setTravelers(copy);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs"
                    >
                      <option value="adult">Adult</option>
                      <option value="child">Child</option>
                      <option value="senior">Senior</option>
                    </select>
                    <input
                      type="email"
                      placeholder="Email (optional)"
                      value={t.email || ""}
                      onChange={(e) => {
                        const copy = [...travelers];
                        copy[idx] = { ...t, email: e.target.value };
                        setTravelers(copy);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs"
                    />
                    <input
                      placeholder="Notes (dietary, seat...)"
                      value={t.notes || ""}
                      onChange={(e) => {
                        const copy = [...travelers];
                        copy[idx] = { ...t, notes: e.target.value };
                        setTravelers(copy);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setTravelers(travelers.filter((_, i) => i !== idx))}
                      className="justify-self-start p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg"
                      aria-label="Remove traveler"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={updateTripMut.isPending}>
              Save Trip Changes
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function SharedTripPage() {
  const { token = "" } = useParams();
  const { data, isLoading, error } = useQuery({
    queryKey: ["shared-trip", token],
    queryFn: () => tripsApi.sharedDetail(token),
    enabled: Boolean(token),
  });

  if (isLoading) return <div className="max-w-5xl mx-auto p-6"><Skeleton className="h-72 w-full rounded-2xl" /></div>;
  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <ErrorState title="Shared Trip Unavailable" message={extractApiError(error, "This share link is invalid or sharing has been turned off.")} />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="card-surface p-6 space-y-2">
        <Badge variant="teal">Read-Only Shared Trip</Badge>
        <h1 className="text-2xl sm:text-3xl font-bold text-navy-900 dark:text-white">{data.title}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {data.starting_location} → {data.destination_detail.name}, {data.destination_detail.country} ({data.departure_date} to {data.return_date} • {data.duration_days} days)
        </p>
      </div>

      {data.itinerary?.days?.map((day: any) => (
        <div key={day.id} className="card-surface p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Badge variant="navy">Day {day.day_number}</Badge>
            <h2 className="font-semibold text-navy-900 dark:text-white">{day.title}</h2>
          </div>
          <div className="space-y-2">
            {day.activities.map((act: any) => (
              <div key={act.id} className="rounded-xl border border-slate-100 dark:border-navy-700 p-3">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="uppercase font-semibold">{act.time_slot}</span>
                  <span>{act.start_time} – {act.end_time}</span>
                </div>
                <p className="font-medium text-sm text-navy-900 dark:text-white mt-0.5">{act.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{act.description}</p>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
