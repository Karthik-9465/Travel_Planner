import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CalendarDays,
  Compass,
  CreditCard,
  MapPin,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  ChevronDown,
  CheckCircle2,
} from "lucide-react";
import { destinationsApi, recommendationsApi } from "../api/services";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/common/Button";
import { Badge } from "../components/common/UiAtoms";
import { DestinationCard } from "../components/destinations/DestinationCard";
import { CardGridSkeleton } from "../components/common/Skeleton";

const FAQS = [
  {
    q: "How does the hybrid AI recommendation engine work?",
    a: "It blends Content-Based Filtering (TF-IDF destination matching, 7-dimension interest vectors, and budget fit) with Collaborative Filtering across traveler ratings. When peer rating data is sparse, it uses content + popularity cold-start scoring transparently.",
  },
  {
    q: "Are hotel prices, opening hours, and weather live?",
    a: "Weather forecasts come directly from OpenWeatherMap when configured on the backend. Catalog destinations, hotels, and itinerary schedules are clearly marked as curated seed data or estimates unless backed by a configured Ola Maps API key.",
  },
  {
    q: "Can I customize and share my itineraries?",
    a: "Yes. Every generated day-by-day itinerary lets you add, edit, reorder, or delete activities, regenerate individual days, track expenses against your budget, and toggle read-only sharing links.",
  },
  {
    q: "Does VoyageAI process hotel reservations or payments?",
    a: "No. VoyageAI is a smart travel planning, discovery, and budgeting platform. We display hotel and restaurant details for planning without simulating fake bookings or payment checkouts.",
  },
];

const DEMO_TESTIMONIALS = [
  {
    name: "Elena R.",
    role: "Demonstration Persona • Solo Cultural Traveler",
    quote: "Having interest-matched destinations explain why they fit my daily budget saved hours of tab-switching before Kyoto.",
  },
  {
    name: "Marcus & Priya T.",
    role: "Demonstration Persona • Family Trip Planners",
    quote: "Regenerating individual itinerary days and tracking per-person expenses in one workspace kept our 5-day Swiss trip stress-free.",
  },
  {
    name: "Daniel K.",
    role: "Demonstration Persona • Adventure Backpacker",
    quote: "Cold-start recommendations immediately surfaced Banff and Queenstown based on my mountain and hiking sliders.",
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [interestInput, setInterestInput] = useState("culture, food");
  const [maxBudgetInput, setMaxBudgetInput] = useState("220");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const { data: featuredData, isLoading: featLoading } = useQuery({
    queryKey: ["featured-destinations"],
    queryFn: () => destinationsApi.list({ featured: true, page_size: 6 }),
  });

  const { data: previewData, isLoading: prevLoading } = useQuery({
    queryKey: ["public-rec-preview", interestInput, maxBudgetInput],
    queryFn: () => recommendationsApi.publicPreview(interestInput, Number(maxBudgetInput) || undefined),
  });

  const handleSmartSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("search", searchQuery.trim());
    if (maxBudgetInput) params.set("max_budget", maxBudgetInput);
    navigate(`/destinations?${params.toString()}`);
  };

  return (
    <div className="space-y-20 pb-12">
      {/* 1 & 2. Hero Section */}
      <section className="relative overflow-hidden bg-forest-900 text-white">
        <img
          src="https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1800&q=80"
          alt="Scenic mountain highway travel view"
          className="absolute inset-0 w-full h-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-forest-950/90 via-forest-900/75 to-forest-900/40" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="max-w-3xl space-y-6"
          >
            <Badge variant="amber">AI-Powered Travel Intelligence Platform</Badge>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
              Plan Smarter Journeys with Explainable AI
            </h1>
            <p className="text-base sm:text-lg text-sand-100/90 max-w-2xl leading-relaxed">
              Discover curated Indian destinations tailored to your travel DNA, explore live Ola Maps places and road routes, track trip budgets in INR, and chat with your AI travel assistant.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button size="lg" variant="amber" className="rounded-full" onClick={() => navigate(user ? "/trips" : "/register")}>
                Start Planning <ArrowRight className="w-4 h-4" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="rounded-full bg-white/10 border-white/35 text-white hover:bg-white/20 hover:border-white/60 backdrop-blur-sm"
                onClick={() => navigate("/destinations")}
              >
                Explore Destinations
              </Button>
              {!user && (
                <>
                  <Button
                    size="lg"
                    variant="ghost"
                    className="text-white hover:bg-white/10"
                    onClick={() => navigate("/login")}
                  >
                    Sign In
                  </Button>
                  <Button
                    size="lg"
                    variant="secondary"
                    onClick={() => navigate("/register")}
                  >
                    Create Account
                  </Button>
                </>
              )}
            </div>
          </motion.div>

          {/* 3. Smart Travel Search Interface */}
          <form
            onSubmit={handleSmartSearch}
            className="mt-10 bg-white dark:bg-navy-800 text-navy-900 dark:text-white rounded-2xl p-4 shadow-xl grid grid-cols-1 md:grid-cols-4 gap-3 items-center max-w-4xl"
          >
            <div className="md:col-span-2 flex items-center gap-2.5 px-3 py-2 rounded-xl bg-sand-50 dark:bg-navy-900 border border-slate-200 dark:border-navy-700">
              <Search className="w-4 h-4 text-tealaccent-600 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search city, country, or experience (e.g. Kyoto, alpine)"
                className="w-full bg-transparent text-sm focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-sand-50 dark:bg-navy-900 border border-slate-200 dark:border-navy-700">
              <CreditCard className="w-4 h-4 text-tealaccent-600 shrink-0" />
              <input
                type="number"
                min="20"
                value={maxBudgetInput}
                onChange={(e) => setMaxBudgetInput(e.target.value)}
                placeholder="Max ₹/day"
                className="w-full bg-transparent text-sm focus:outline-none"
              />
            </div>
            <Button type="submit" className="w-full h-11">
              Search Trips
            </Button>
          </form>
        </div>
      </section>

      {/* 4. How It Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 dark:text-white">How VoyageAI Works</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
            From preference onboarding to verified expense tracking in four clear steps.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { icon: Compass, title: "1. Set Travel DNA", desc: "Capture interests, pace, companion style, and daily budget range during onboarding." },
            { icon: Sparkles, title: "2. Hybrid Matching", desc: "Content-based TF-IDF + collaborative filtering score destinations with transparent reasons." },
            { icon: CalendarDays, title: "3. Generate Itinerary", desc: "Build Morning, Afternoon, and Evening plans you can reorder, edit, or regenerate by day." },
            { icon: CreditCard, title: "4. Track & Explore", desc: "Manage category budgets, check weather forecasts, view mapped stops, and ask the AI assistant." },
          ].map((step) => (
            <div key={step.title} className="card-surface p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-tealaccent-50 dark:bg-tealaccent-700/30 text-tealaccent-600 flex items-center justify-center">
                <step.icon className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-navy-900 dark:text-white">{step.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Featured Destinations */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 dark:text-white">Featured Destinations</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Curated seed catalog with attractions, hotels, dining, and budget baselines.
            </p>
          </div>
          <Link to="/destinations" className="text-sm font-semibold text-tealaccent-600 hover:text-tealaccent-700 inline-flex items-center gap-1">
            Browse all destinations <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        {featLoading ? (
          <CardGridSkeleton count={3} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredData?.results.slice(0, 6).map((dest) => (
              <DestinationCard key={dest.id} destination={dest} />
            ))}
          </div>
        )}
      </section>

      {/* 6. Personalized Recommendations Preview */}
      <section className="bg-white dark:bg-navy-800/40 border-y border-slate-200/80 dark:border-navy-700 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Badge variant="teal">Live Engine Preview</Badge>
              <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 dark:text-white mt-2">
                Test Our Interest-Based Matching
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                Try sample interests below, or sign in for full hybrid content + collaborative recommendations.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {["culture, food", "mountains, hiking", "beaches, islands", "history, shopping"].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setInterestInput(preset)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    interestInput === preset
                      ? "bg-tealaccent-600 text-white border-tealaccent-600"
                      : "border-slate-200 dark:border-navy-700 text-navy-700 dark:text-slate-200"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {prevLoading ? (
            <CardGridSkeleton count={3} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {previewData?.results?.slice(0, 3).map((item: any) => (
                <div key={item.destination.id} className="card-surface p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-navy-900 dark:text-white">{item.destination.name}</span>
                    <Badge variant="teal">{item.relevance_percent}% Match</Badge>
                  </div>
                  <p className="text-xs text-slate-500">{item.destination.country} • {item.destination.currency} {Number(item.destination.estimated_daily_budget).toFixed(0)}/day</p>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{item.explanation}</p>
                  <Link to={`/destinations/${item.destination.slug}`} className="text-xs font-semibold text-tealaccent-600 inline-flex items-center gap-1">
                    View details <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 7 & 8. Platform Features & Why Choose */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
        <div className="space-y-4">
          <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 dark:text-white">
            Built for Real-World Trip Planning
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Every workflow connects directly to persisted relational records, transparent scoring, and strict ownership controls.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {[
              { icon: Sparkles, title: "Hybrid ML Scoring", text: "Configurable 65/35 content & collaborative weighting with cold-start fallback." },
              { icon: Sun, title: "Weather Intelligence", text: "OpenWeatherMap current + 5-day forecast with honest unavailable handling." },
              { icon: MapPin, title: "Spatial Map & Routes", text: "Interactive attraction, hotel, restaurant, and day-route visualization." },
              { icon: MessageSquare, title: "Grounded AI Assistant", text: "Trip-aware conversational planning with persistent history and retry." },
            ].map((f) => (
              <div key={f.title} className="card-surface p-4 space-y-1.5">
                <f.icon className="w-5 h-5 text-tealaccent-600" />
                <h3 className="font-semibold text-sm text-navy-900 dark:text-white">{f.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">{f.text}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="card-surface p-7 space-y-4">
          <div className="flex items-center gap-2 text-tealaccent-600 font-semibold text-sm">
            <ShieldCheck className="w-5 h-5" /> Why Travelers &amp; Teams Choose VoyageAI
          </div>
          <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-200">
            {[
              "No fabricated live reservations, fake availability, or invented opening hours.",
              "Currency-explicit expense tracking with per-person calculations and over-budget alerts.",
              "JWT rotation + blacklisting, rate-limited endpoints, and private trip ownership isolation.",
              "Controlled read-only sharing tokens so you can share itineraries safely without exposing account info.",
            ].map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-tealaccent-600 shrink-0 mt-0.5" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
          <div className="pt-2">
            <Button onClick={() => navigate(user ? "/dashboard" : "/register")}>
              {user ? "Open My Dashboard" : "Create Free Account"}
            </Button>
          </div>
        </div>
      </section>

      {/* 9. Customer Testimonials (Clearly Labeled Demonstration Content) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold text-navy-900 dark:text-white">Traveler Perspectives</h2>
            <p className="text-xs text-slate-500 mt-1">
              Note: Sample demonstration stories shown until verified production customer testimonials are published.
            </p>
          </div>
          <Badge variant="amber">Demonstration Content</Badge>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {DEMO_TESTIMONIALS.map((t) => (
            <div key={t.name} className="card-surface p-6 space-y-3">
              <p className="text-sm text-slate-700 dark:text-slate-200 italic">&ldquo;{t.quote}&rdquo;</p>
              <div>
                <p className="text-sm font-semibold text-navy-900 dark:text-white">{t.name}</p>
                <p className="text-xs text-slate-500">{t.role}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 10. FAQ Section */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <h2 className="text-2xl font-bold text-navy-900 dark:text-white text-center mb-6">
          Frequently Asked Questions
        </h2>
        {FAQS.map((faq, idx) => (
          <div key={faq.q} className="card-surface overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
              className="w-full px-5 py-4 flex items-center justify-between text-left font-medium text-sm text-navy-900 dark:text-white"
            >
              <span>{faq.q}</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${openFaq === idx ? "rotate-180" : ""}`} />
            </button>
            {openFaq === idx && (
              <div className="px-5 pb-4 text-sm text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-navy-700 pt-3">
                {faq.a}
              </div>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
