import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { profileApi } from "../api/services";
import { extractApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Button } from "../components/common/Button";

const INTEREST_OPTIONS = [
  "Culture",
  "Food",
  "History",
  "Beaches",
  "Mountains",
  "Nature",
  "Adventure",
  "Shopping",
  "Photography",
  "Wellness",
  "Art",
  "Nightlife",
];

const DEST_OPTIONS = ["Kyoto", "Bali", "Rome", "Interlaken", "Santorini", "Bangkok", "Paris", "Banff", "Jaipur", "Maldives", "Barcelona", "Queenstown"];

export function OnboardingPage() {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    preferred_destinations: [] as string[],
    travel_interests: ["Culture", "Food"],
    adventure_score: 3,
    nature_score: 4,
    historical_score: 4,
    beach_score: 3,
    cultural_score: 4,
    food_score: 4,
    shopping_score: 3,
    budget_min: 80,
    budget_max: 250,
    currency: "INR",
    preferred_accommodation: "midrange",
    preferred_transport: "mixed",
    travel_group_type: "couple",
    trip_pace: "balanced",
    preferred_duration_days: 6,
  });

  useEffect(() => {
    profileApi
      .getPreferences()
      .then((prefs) => {
        setForm({
          preferred_destinations: prefs.preferred_destinations || [],
          travel_interests: prefs.travel_interests?.length ? prefs.travel_interests : ["Culture", "Food"],
          adventure_score: prefs.adventure_score,
          nature_score: prefs.nature_score,
          historical_score: prefs.historical_score,
          beach_score: prefs.beach_score,
          cultural_score: prefs.cultural_score,
          food_score: prefs.food_score,
          shopping_score: prefs.shopping_score,
          budget_min: Number(prefs.budget_min),
          budget_max: Number(prefs.budget_max),
          currency: prefs.currency || "INR",
          preferred_accommodation: prefs.preferred_accommodation,
          preferred_transport: prefs.preferred_transport,
          travel_group_type: prefs.travel_group_type,
          trip_pace: prefs.trip_pace,
          preferred_duration_days: prefs.preferred_duration_days,
        });
      })
      .catch(() => {});
  }, []);

  const toggleItem = (field: "travel_interests" | "preferred_destinations", value: string) => {
    setForm((prev) => {
      const exists = prev[field].includes(value);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((v) => v !== value) : [...prev[field], value],
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.budget_min > form.budget_max) {
      showToast("Maximum daily budget must be at least the minimum budget.", "error");
      return;
    }
    setSaving(true);
    try {
      await profileApi.completeOnboarding({ ...form, preferred_currency: form.currency });
      await refreshUser();
      showToast("Travel profile saved! Generating personalized matches.", "success");
      navigate("/recommendations");
    } catch (err) {
      showToast(extractApiError(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const sliders: Array<{ key: keyof typeof form; label: string }> = [
    { key: "adventure_score", label: "Adventure & Outdoor Sports" },
    { key: "nature_score", label: "Nature & Scenic Landscapes" },
    { key: "historical_score", label: "Historical Sites & Monuments" },
    { key: "beach_score", label: "Beaches & Islands" },
    { key: "cultural_score", label: "Cultural Tourism & Heritage" },
    { key: "food_score", label: "Food & Culinary Tourism" },
    { key: "shopping_score", label: "Shopping & Local Markets" },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-tealaccent-600 font-semibold text-sm">
          <Sparkles className="w-4 h-4" /> Personalize Your Travel Profile
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-navy-900 dark:text-white">
          Tell Us How You Love to Travel
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Your preferences directly drive our hybrid AI destination recommendations and itinerary generator. You can update these anytime.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="card-surface p-6 space-y-4">
          <h2 className="font-semibold text-navy-900 dark:text-white">1. Travel Interests</h2>
          <div className="flex flex-wrap gap-2">
            {INTEREST_OPTIONS.map((tag) => {
              const active = form.travel_interests.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleItem("travel_interests", tag)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    active
                      ? "bg-tealaccent-600 text-white border-tealaccent-600"
                      : "border-slate-200 dark:border-navy-600 text-navy-700 dark:text-slate-200"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          <h2 className="font-semibold text-navy-900 dark:text-white pt-4">2. Destinations on Your Radar</h2>
          <div className="flex flex-wrap gap-2">
            {DEST_OPTIONS.map((d) => {
              const active = form.preferred_destinations.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleItem("preferred_destinations", d)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    active
                      ? "bg-navy-800 text-white border-navy-800"
                      : "border-slate-200 dark:border-navy-600 text-navy-700 dark:text-slate-200"
                  }`}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </div>

        <div className="card-surface p-6 space-y-4">
          <h2 className="font-semibold text-navy-900 dark:text-white">3. Preference Intensity (1 = Low, 5 = High)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {sliders.map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex justify-between text-xs font-medium">
                  <span>{s.label}</span>
                  <span className="text-tealaccent-600 font-semibold">{form[s.key]} / 5</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={Number(form[s.key])}
                  onChange={(e) => setForm({ ...form, [s.key]: Number(e.target.value) })}
                  className="w-full accent-teal-600"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="card-surface p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Daily Budget Min</label>
            <input
              type="number"
              min={0}
              value={form.budget_min}
              onChange={(e) => setForm({ ...form, budget_min: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Daily Budget Max</label>
            <input
              type="number"
              min={10}
              value={form.budget_max}
              onChange={(e) => setForm({ ...form, budget_max: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Preferred Currency</label>
            <select
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            >
              {["USD", "EUR", "GBP", "INR", "JPY", "CAD", "AUD"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Travel Style</label>
            <select
              value={form.travel_group_type}
              onChange={(e) => setForm({ ...form, travel_group_type: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            >
              <option value="solo">Solo</option>
              <option value="couple">Couple</option>
              <option value="family">Family</option>
              <option value="group">Friends / Group</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Accommodation</label>
            <select
              value={form.preferred_accommodation}
              onChange={(e) => setForm({ ...form, preferred_accommodation: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            >
              <option value="budget">Budget / Hostel</option>
              <option value="midrange">Mid-range Hotel</option>
              <option value="boutique">Boutique Stay</option>
              <option value="luxury">Luxury Resort</option>
              <option value="apartment">Vacation Rental</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Preferred Transport</label>
            <select
              value={form.preferred_transport}
              onChange={(e) => setForm({ ...form, preferred_transport: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            >
              <option value="mixed">Mixed Transport</option>
              <option value="flight">Flight</option>
              <option value="train">Train / Rail</option>
              <option value="car">Rental Car</option>
              <option value="public_transit">Public Transit</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Trip Pace</label>
            <select
              value={form.trip_pace}
              onChange={(e) => setForm({ ...form, trip_pace: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            >
              <option value="relaxed">Relaxed</option>
              <option value="balanced">Balanced</option>
              <option value="packed">Fast-Paced</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Preferred Duration (Days)</label>
            <input
              type="number"
              min={1}
              max={60}
              value={form.preferred_duration_days}
              onChange={(e) => setForm({ ...form, preferred_duration_days: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <Button type="submit" size="lg" loading={saving}>
            Save Profile &amp; View Recommendations
          </Button>
        </div>
      </form>
    </div>
  );
}
