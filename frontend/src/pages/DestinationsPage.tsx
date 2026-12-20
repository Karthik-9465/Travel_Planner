import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal } from "lucide-react";
import { destinationsApi, wishlistApi } from "../api/services";
import { extractApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { DestinationCard } from "../components/destinations/DestinationCard";
import { CardGridSkeleton } from "../components/common/Skeleton";
import { EmptyState, ErrorState } from "../components/common/States";
import { Pagination } from "../components/common/UiAtoms";
import { Button } from "../components/common/Button";

export function DestinationsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get("search") || "");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState("");
  const [maxBudget, setMaxBudget] = useState(searchParams.get("max_budget") || "");
  const [interest, setInterest] = useState("");
  const [minPopularity, setMinPopularity] = useState("");
  const [ordering, setOrdering] = useState("-popularity_score");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const { data: categories } = useQuery({
    queryKey: ["destination-categories"],
    queryFn: destinationsApi.categories,
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["destinations", debouncedSearch, location, category, maxBudget, interest, minPopularity, ordering, page],
    queryFn: () =>
      destinationsApi.list({
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(location ? { location } : {}),
        ...(category ? { category } : {}),
        ...(maxBudget ? { max_budget: maxBudget } : {}),
        ...(interest ? { interest } : {}),
        ...(minPopularity ? { min_popularity: minPopularity } : {}),
        ordering,
        page,
      }),
  });

  const { data: wishlistData } = useQuery({
    queryKey: ["wishlist", "destination"],
    queryFn: () => wishlistApi.list("destination"),
    enabled: Boolean(user),
  });

  const savedIds = new Set<number>(
    (wishlistData?.results || []).map((w: any) => w.destination).filter(Boolean)
  );

  const saveWishlistMut = useMutation({
    mutationFn: (destId: number) => wishlistApi.add({ item_type: "destination", destination: destId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      showToast("Saved to your wishlist!", "success");
    },
    onError: (err) => showToast(extractApiError(err), "error"),
  });

  const clearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setLocation("");
    setCategory("");
    setMaxBudget("");
    setInterest("");
    setMinPopularity("");
    setOrdering("-popularity_score");
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-tealaccent-600 dark:text-amberaccent-400">
            Curated Catalogue
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-forest-800 dark:text-white mt-1">
            Explore Destinations
          </h1>
          <p className="text-sm text-mutedslate dark:text-slate-300 mt-1.5 max-w-2xl">
            Filter curated Indian destinations by state, travel category, interest, popularity, or estimated daily budget.
          </p>
        </div>
        {data && (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-navy-800 border border-sand-200 dark:border-navy-700 text-xs font-semibold text-forest-800 dark:text-slate-100 shadow-soft">
            {data.count} destinations available
          </span>
        )}
      </div>

      <div className="card-surface p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search destinations..."
              className="w-full bg-transparent text-sm focus:outline-none"
            />
          </div>
          <input
            value={location}
            onChange={(e) => { setLocation(e.target.value); setPage(1); }}
            placeholder="State, region, or country..."
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
          />
          <select
            value={category}
            onChange={(e) => { setCategory(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
          >
            <option value="">All Categories</option>
            {categories?.map((cat) => (
              <option key={cat.id} value={cat.slug}>{cat.name}</option>
            ))}
          </select>
          <select
            value={ordering}
            onChange={(e) => setOrdering(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
          >
            <option value="-popularity_score">Sort: Most Popular</option>
            <option value="estimated_daily_budget">Sort: Budget (Low to High)</option>
            <option value="-estimated_daily_budget">Sort: Budget (High to Low)</option>
            <option value="-average_rating">Sort: Highest Rated</option>
            <option value="name">Sort: Name (A-Z)</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3 items-center">
          <input
            type="number"
            min="0"
            value={maxBudget}
            onChange={(e) => { setMaxBudget(e.target.value); setPage(1); }}
            placeholder="Max daily budget"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
          />
          <input
            value={interest}
            onChange={(e) => { setInterest(e.target.value); setPage(1); }}
            placeholder="Interest tag (e.g. hiking, food)"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
          />
          <input
            type="number"
            min="0"
            max="100"
            value={minPopularity}
            onChange={(e) => { setMinPopularity(e.target.value); setPage(1); }}
            placeholder="Min popularity (0-100)"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900 text-sm"
          />
          <Button variant="outline" size="sm" onClick={clearFilters}>
            <SlidersHorizontal className="w-4 h-4" /> Reset Filters
          </Button>
        </div>
      </div>

      {isLoading ? (
        <CardGridSkeleton count={6} />
      ) : error ? (
        <ErrorState message={extractApiError(error)} onRetry={() => refetch()} />
      ) : !data?.results.length ? (
        <EmptyState
          title="No destinations match your filters"
          description="Try broadening your budget limit or clearing a filter."
          actionLabel="Reset Filters"
          onAction={clearFilters}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {data.results.map((dest) => (
              <DestinationCard
                key={dest.id}
                destination={dest}
                isSaved={savedIds.has(dest.id)}
                onSaveWishlist={
                  user
                    ? (d) => saveWishlistMut.mutate(d.id)
                    : undefined
                }
              />
            ))}
          </div>
          <Pagination page={page} totalCount={data.count} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
