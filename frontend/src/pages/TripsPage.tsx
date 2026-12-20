import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Calendar, Copy, MapPin, Plus, Trash2, Users, ArrowRight } from "lucide-react";
import { destinationsApi, tripsApi } from "../api/services";
import { extractApiError } from "../api/client";
import { useToast } from "../context/ToastContext";
import { tripSchema } from "../validations/schemas";
import { Button } from "../components/common/Button";
import { CardGridSkeleton } from "../components/common/Skeleton";
import { EmptyState, ErrorState } from "../components/common/States";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { Badge } from "../components/common/UiAtoms";

export function TripsPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const preselectDest = params.get("destination");

  const [showForm, setShowForm] = useState(Boolean(preselectDest));
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [autoGenerate, setAutoGenerate] = useState(true);

  const { data: tripsData, isLoading, error, refetch } = useQuery({
    queryKey: ["trips"],
    queryFn: () => tripsApi.list({ page_size: 50 }),
  });

  const { data: destData } = useQuery({
    queryKey: ["destinations-all-select"],
    queryFn: () => destinationsApi.list({ page_size: 50 }),
  });

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(tripSchema),
    defaultValues: {
      title: "",
      starting_location: "",
      destination: Number(preselectDest || 0),
      departure_date: "2027-05-10",
      return_date: "2027-05-15",
      travelers_count: 2,
      travel_type: "couple" as const,
      total_budget: 1500,
      currency: "INR",
      preferred_transport: "mixed",
      accommodation_preference: "midrange",
      notes: "",
    },
  });

  useEffect(() => {
    if (preselectDest) {
      setValue("destination", Number(preselectDest));
      setShowForm(true);
    }
  }, [preselectDest, setValue]);

  const createMut = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      tripsApi.create({ ...payload, auto_generate_itinerary: autoGenerate }),
    onSuccess: (trip) => {
      queryClient.invalidateQueries({ queryKey: ["trips"] });
      showToast("Trip created!", "success");
      navigate(`/trips/${trip.id}`);
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const duplicateMut = useMutation({
    mutationFn: (id: number) => tripsApi.duplicate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trips"] });
      showToast("Trip duplicated.", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => tripsApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trips"] });
      setDeleteId(null);
      showToast("Trip deleted.", "info");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-tealaccent-600 dark:text-amberaccent-400">
            Itineraries &amp; Budgets
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-forest-800 dark:text-white mt-1">
            Smart Trip Planner
          </h1>
          <p className="text-sm text-mutedslate dark:text-slate-300 mt-1.5">
            Create, manage, duplicate, and share personalized travel plans.
          </p>
        </div>
        <Button onClick={() => setShowForm((s) => !s)}>
          <Plus className="w-4 h-4" /> {showForm ? "Close Form" : "Plan New Trip"}
        </Button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit((v) => createMut.mutate(v))} className="card-surface p-6 space-y-5">
          <h2 className="text-lg font-semibold text-navy-900 dark:text-white">Create a Trip Plan</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Trip Title</label>
              <input
                {...register("title")}
                placeholder="e.g. Autumn in Kyoto"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              />
              {errors.title && <p className="text-xs text-rose-600 mt-1">{String(errors.title.message)}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Starting Location</label>
              <input
                {...register("starting_location")}
                placeholder="e.g. New York, USA"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              />
              {errors.starting_location && <p className="text-xs text-rose-600 mt-1">{String(errors.starting_location.message)}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Destination</label>
              <select
                {...register("destination")}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              >
                <option value={0}>Select destination...</option>
                {destData?.results.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}, {d.country} (~{d.currency} {Number(d.estimated_daily_budget).toFixed(0)}/day)
                  </option>
                ))}
              </select>
              {errors.destination && <p className="text-xs text-rose-600 mt-1">{String(errors.destination.message)}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Departure Date</label>
              <input
                type="date"
                {...register("departure_date")}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              />
              {errors.departure_date && <p className="text-xs text-rose-600 mt-1">{String(errors.departure_date.message)}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Return Date</label>
              <input
                type="date"
                {...register("return_date")}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              />
              {errors.return_date && <p className="text-xs text-rose-600 mt-1">{String(errors.return_date.message)}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Travelers Count</label>
              <input
                type="number"
                min={1}
                max={50}
                {...register("travelers_count")}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              />
              {errors.travelers_count && <p className="text-xs text-rose-600 mt-1">{String(errors.travelers_count.message)}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Travel Type</label>
              <select
                {...register("travel_type")}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              >
                <option value="solo">Solo</option>
                <option value="couple">Couple</option>
                <option value="family">Family</option>
                <option value="group">Friends / Group</option>
                <option value="business">Business</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Total Budget</label>
              <input
                type="number"
                step="0.01"
                {...register("total_budget")}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              />
              {errors.total_budget && <p className="text-xs text-rose-600 mt-1">{String(errors.total_budget.message)}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Currency</label>
              <select
                {...register("currency")}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              >
                {["USD", "EUR", "GBP", "INR", "JPY", "CAD", "AUD"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Preferred Transport</label>
              <select
                {...register("preferred_transport")}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              >
                <option value="mixed">Mixed</option>
                <option value="flight">Flight</option>
                <option value="train">Train / Rail</option>
                <option value="car">Rental Car</option>
                <option value="public_transit">Public Transit</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Accommodation</label>
              <select
                {...register("accommodation_preference")}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
              >
                <option value="midrange">Mid-range Hotel</option>
                <option value="budget">Budget / Hostel</option>
                <option value="boutique">Boutique Stay</option>
                <option value="luxury">Luxury Resort</option>
                <option value="apartment">Apartment</option>
              </select>
            </div>
            <div className="flex items-center gap-2 pt-5">
              <input
                id="auto-gen-itin"
                type="checkbox"
                checked={autoGenerate}
                onChange={(e) => setAutoGenerate(e.target.checked)}
                className="rounded accent-teal-600"
              />
              <label htmlFor="auto-gen-itin" className="text-xs font-medium">
                Auto-generate day-by-day itinerary
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMut.isPending}>
              Create Trip Plan
            </Button>
          </div>
        </form>
      )}

      {isLoading ? (
        <CardGridSkeleton count={3} />
      ) : error ? (
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      ) : !tripsData?.results.length ? (
        <EmptyState
          title="No trips planned yet"
          description="Create your first trip to unlock AI itinerary generation, budget tracking, weather forecasts, and route maps."
          actionLabel="Plan Your First Trip"
          onAction={() => setShowForm(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tripsData.results.map((trip) => (
            <div key={trip.id} className="card-surface overflow-hidden flex flex-col">
              <div className="h-40 bg-slate-200 relative">
                <img
                  src={trip.destination_detail.image_url}
                  alt={trip.destination_detail.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 flex gap-1.5">
                  <Badge variant="teal">{trip.status}</Badge>
                  <Badge variant="navy">{trip.duration_days} Days</Badge>
                </div>
              </div>
              <div className="p-5 flex-1 flex flex-col space-y-3">
                <div>
                  <h3 className="font-semibold text-lg text-navy-900 dark:text-white">{trip.title}</h3>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-tealaccent-600" />
                    {trip.starting_location} → {trip.destination_detail.name}
                  </p>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <p className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {trip.departure_date} to {trip.return_date}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    {trip.travelers_count} travelers ({trip.travel_type}) • Budget: {trip.currency} {Number(trip.total_budget).toFixed(0)}
                  </p>
                </div>
                <div className="pt-3 mt-auto border-t border-slate-100 dark:border-navy-700 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => duplicateMut.mutate(trip.id)}
                      className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-700"
                      title="Duplicate trip"
                      aria-label="Duplicate trip"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(trip.id)}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20"
                      title="Delete trip"
                      aria-label="Delete trip"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <Link
                    to={`/trips/${trip.id}`}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-tealaccent-600 hover:text-tealaccent-700"
                  >
                    Open Workspace <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deleteId !== null}
        title="Delete Trip?"
        description="This permanently removes the trip, its itinerary days, and associated expense records."
        confirmLabel="Delete Trip"
        loading={deleteMut.isPending}
        onConfirm={() => deleteId && deleteMut.mutate(deleteId)}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
