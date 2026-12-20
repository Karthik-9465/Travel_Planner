import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Clock, MapPin, Plus, RefreshCw, Sparkles, Trash2, Edit3, Check, X } from "lucide-react";
import { itineraryApi } from "../../api/services";
import { extractApiError } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import type { Itinerary, ItineraryActivity } from "../../types";
import { Button } from "../common/Button";
import { EmptyState, ErrorState } from "../common/States";
import { Skeleton } from "../common/Skeleton";
import { Badge } from "../common/UiAtoms";

export function ItineraryManager({ tripId, currency }: { tripId: number; currency: string }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [addingDayId, setAddingDayId] = useState<number | null>(null);
  const [editingActivity, setEditingActivity] = useState<ItineraryActivity | null>(null);
  const [newAct, setNewAct] = useState({
    time_slot: "afternoon",
    start_time: "14:00",
    end_time: "16:00",
    title: "",
    description: "",
    location_name: "",
    category: "Sightseeing",
    estimated_cost: "0",
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["itinerary", tripId],
    queryFn: () => itineraryApi.getForTrip(tripId),
  });

  const itinerary = data && "days" in data ? (data as Itinerary) : null;

  const generateMut = useMutation({
    mutationFn: () => itineraryApi.generateForTrip(tripId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["itinerary", tripId] });
      queryClient.invalidateQueries({ queryKey: ["budget-summary", tripId] });
      showToast("Day-by-day itinerary generated.", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const regenDayMut = useMutation({
    mutationFn: (dayNumber: number) => itineraryApi.regenerateDay(tripId, dayNumber),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["itinerary", tripId] });
      queryClient.invalidateQueries({ queryKey: ["budget-summary", tripId] });
      showToast("Day regenerated.", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const addActMut = useMutation({
    mutationFn: (payload: Record<string, unknown>) => itineraryApi.addActivity(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["itinerary", tripId] });
      queryClient.invalidateQueries({ queryKey: ["budget-summary", tripId] });
      setAddingDayId(null);
      setNewAct({
        time_slot: "afternoon",
        start_time: "14:00",
        end_time: "16:00",
        title: "",
        description: "",
        location_name: "",
        category: "Sightseeing",
        estimated_cost: "0",
      });
      showToast("Activity added to itinerary.", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const updateActMut = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Record<string, unknown> }) =>
      itineraryApi.updateActivity(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["itinerary", tripId] });
      setEditingActivity(null);
      showToast("Activity updated.", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const deleteActMut = useMutation({
    mutationFn: (id: number) => itineraryApi.deleteActivity(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["itinerary", tripId] });
      queryClient.invalidateQueries({ queryKey: ["budget-summary", tripId] });
      showToast("Activity removed.", "info");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const reorderMut = useMutation({
    mutationFn: ({ dayId, ids }: { dayId: number; ids: number[] }) => itineraryApi.reorderDay(dayId, ids),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["itinerary", tripId] }),
  });

  const moveActivity = (dayId: number, activities: ItineraryActivity[], index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= activities.length) return;
    const copy = [...activities];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    reorderMut.mutate({ dayId, ids: copy.map((a) => a.id) });
  };

  if (isLoading) return <Skeleton className="h-64 w-full rounded-2xl" />;
  if (error) return <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />;

  if (!itinerary) {
    return (
      <EmptyState
        icon={<Sparkles className="w-6 h-6" />}
        title="No itinerary generated yet"
        description="Generate a personalized day-by-day Morning, Afternoon, and Evening schedule tailored to your trip duration, interests, and budget."
        actionLabel={generateMut.isPending ? "Generating..." : "Generate AI Itinerary"}
        onAction={() => generateMut.mutate()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="card-surface p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-navy-900 dark:text-white">{itinerary.title}</h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{itinerary.summary}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => generateMut.mutate()} loading={generateMut.isPending}>
          <RefreshCw className="w-4 h-4" /> Regenerate Full Itinerary
        </Button>
      </div>

      {itinerary.days.map((day) => (
        <div key={day.id} className="card-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-navy-700 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <Badge variant="teal">Day {day.day_number}</Badge>
                <span className="text-xs text-slate-500">{day.date}</span>
              </div>
              <h4 className="font-semibold text-navy-900 dark:text-white mt-1">{day.title}</h4>
              {day.notes && <p className="text-xs text-slate-500 mt-0.5">{day.notes}</p>}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setAddingDayId(addingDayId === day.id ? null : day.id)}>
                <Plus className="w-4 h-4" /> Add Activity
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => regenDayMut.mutate(day.day_number)}
                loading={regenDayMut.isPending}
              >
                <RefreshCw className="w-3.5 h-3.5" /> Regenerate Day
              </Button>
            </div>
          </div>

          {addingDayId === day.id && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addActMut.mutate({
                  ...newAct,
                  day: day.id,
                  order_index: day.activities.length,
                  duration_minutes: 90,
                  estimated_cost: Number(newAct.estimated_cost || 0),
                });
              }}
              className="rounded-xl bg-sand-50 dark:bg-navy-900/60 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 border border-slate-200 dark:border-navy-700"
            >
              <input
                required
                placeholder="Activity title"
                value={newAct.title}
                onChange={(e) => setNewAct({ ...newAct, title: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-800 text-sm"
              />
              <input
                required
                placeholder="Location name"
                value={newAct.location_name}
                onChange={(e) => setNewAct({ ...newAct, location_name: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-800 text-sm"
              />
              <select
                value={newAct.time_slot}
                onChange={(e) => setNewAct({ ...newAct, time_slot: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-800 text-sm"
              >
                <option value="morning">Morning</option>
                <option value="afternoon">Afternoon</option>
                <option value="evening">Evening</option>
              </select>
              <input
                value={newAct.start_time}
                onChange={(e) => setNewAct({ ...newAct, start_time: e.target.value })}
                placeholder="Start (e.g. 14:00)"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-800 text-sm"
              />
              <input
                value={newAct.end_time}
                onChange={(e) => setNewAct({ ...newAct, end_time: e.target.value })}
                placeholder="End (e.g. 16:00)"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-800 text-sm"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                value={newAct.estimated_cost}
                onChange={(e) => setNewAct({ ...newAct, estimated_cost: e.target.value })}
                placeholder={`Est. cost (${currency})`}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-800 text-sm"
              />
              <input
                required
                placeholder="Brief description"
                value={newAct.description}
                onChange={(e) => setNewAct({ ...newAct, description: e.target.value })}
                className="sm:col-span-2 lg:col-span-3 px-3 py-2 rounded-lg border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-800 text-sm"
              />
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setAddingDayId(null)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" loading={addActMut.isPending}>
                  Save Activity
                </Button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {day.activities.map((act, idx) => (
              <div
                key={act.id}
                className="rounded-xl border border-slate-100 dark:border-navy-700 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 bg-white dark:bg-navy-800/60"
              >
                {editingActivity?.id === act.id ? (
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      value={editingActivity.title}
                      onChange={(e) => setEditingActivity({ ...editingActivity, title: e.target.value })}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-navy-600 text-sm bg-white dark:bg-navy-900"
                    />
                    <div className="flex gap-2">
                      <input
                        value={editingActivity.start_time}
                        onChange={(e) => setEditingActivity({ ...editingActivity, start_time: e.target.value })}
                        className="w-24 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-navy-600 text-sm bg-white dark:bg-navy-900"
                      />
                      <input
                        value={editingActivity.end_time}
                        onChange={(e) => setEditingActivity({ ...editingActivity, end_time: e.target.value })}
                        className="w-24 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-navy-600 text-sm bg-white dark:bg-navy-900"
                      />
                    </div>
                    <input
                      value={editingActivity.description}
                      onChange={(e) => setEditingActivity({ ...editingActivity, description: e.target.value })}
                      className="sm:col-span-2 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-navy-600 text-sm bg-white dark:bg-navy-900"
                    />
                    <div className="sm:col-span-2 flex gap-2">
                      <Button
                        size="sm"
                        onClick={() =>
                          updateActMut.mutate({
                            id: act.id,
                            payload: {
                              title: editingActivity.title,
                              start_time: editingActivity.start_time,
                              end_time: editingActivity.end_time,
                              description: editingActivity.description,
                            },
                          })
                        }
                      >
                        <Check className="w-3.5 h-3.5" /> Save
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingActivity(null)}>
                        <X className="w-3.5 h-3.5" /> Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="navy">{act.time_slot}</Badge>
                        <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> {act.start_time} – {act.end_time}
                        </span>
                        <span className="text-xs font-medium text-tealaccent-700 dark:text-tealaccent-100">
                          Est. {act.currency} {Number(act.estimated_cost).toFixed(2)}
                        </span>
                        {act.is_estimate && <Badge variant="amber">Estimate</Badge>}
                      </div>
                      <h5 className="font-semibold text-navy-900 dark:text-white">{act.title}</h5>
                      <p className="text-sm text-slate-600 dark:text-slate-300">{act.description}</p>
                      <p className="text-xs text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-tealaccent-600" /> {act.location_name}
                      </p>
                      <p className="text-[11px] text-slate-400">{act.travel_considerations}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveActivity(day.id, day.activities, idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-700 disabled:opacity-30"
                        aria-label="Move activity up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveActivity(day.id, day.activities, idx, 1)}
                        disabled={idx === day.activities.length - 1}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-700 disabled:opacity-30"
                        aria-label="Move activity down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingActivity(act)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-700"
                        aria-label="Edit activity"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteActMut.mutate(act.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20"
                        aria-label="Delete activity"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
