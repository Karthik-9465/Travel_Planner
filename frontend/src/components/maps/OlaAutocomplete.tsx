import React, { useEffect, useRef, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { mapsApi } from "../../api/services";
import type { GeocodeSearchResult, PlaceAutocompleteItem } from "../../types";
import { Button } from "../common/Button";
import type { MapMarkerPoint } from "./mapTypes";

export function OlaAutocomplete({
  center,
  placesConfigured,
  reverseMode,
  reverseLoading,
  reverseAddress,
  onToggleReverseMode,
  onSelectPrediction,
  onPickSearchMarker,
}: {
  center: { name: string; latitude: number; longitude: number };
  placesConfigured: boolean;
  reverseMode: boolean;
  reverseLoading: boolean;
  reverseAddress: string | null;
  onToggleReverseMode: () => void;
  onSelectPrediction: (item: PlaceAutocompleteItem) => Promise<void>;
  onPickSearchMarker: (pt: MapMarkerPoint) => void;
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [autocompleteResults, setAutocompleteResults] = useState<PlaceAutocompleteItem[]>([]);
  const [autocompleteLoading, setAutocompleteLoading] = useState(false);
  const [searchingGeo, setSearchingGeo] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<GeocodeSearchResult[]>([]);
  const geocodeAbortRef = useRef<AbortController | null>(null);

  // Debounced Ola Maps Autocomplete with AbortController cancellation
  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (trimmed.length < 2 || !placesConfigured) {
      setAutocompleteResults([]);
      setAutocompleteLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setAutocompleteLoading(true);
      try {
        const res = await mapsApi.autocomplete(
          trimmed,
          { lat: center.latitude, lon: center.longitude, radius: 50000 },
          controller.signal
        );
        if (!controller.signal.aborted) {
          setAutocompleteResults(res.available ? res.results : []);
        }
      } catch {
        if (!controller.signal.aborted) {
          setAutocompleteResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setAutocompleteLoading(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm, center.latitude, center.longitude, placesConfigured]);

  const handleGeocodeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setAutocompleteResults([]);
    if (searchTerm.trim().length < 2) {
      setGeoError("Enter at least 2 characters to search.");
      return;
    }
    geocodeAbortRef.current?.abort();
    const controller = new AbortController();
    geocodeAbortRef.current = controller;

    setSearchingGeo(true);
    setGeoError(null);
    try {
      const res = await mapsApi.geocodeSearch(searchTerm.trim(), 5, controller.signal);
      if (!res.available) {
        setGeoError(res.message || "Ola Maps Geocoding search is unavailable.");
        setSearchResults([]);
      } else {
        setSearchResults(res.results);
        if (res.results.length > 0) {
          const first = res.results[0];
          onPickSearchMarker({
            id: `search-${first.place_id}`,
            place_id: first.place_id,
            type: "search",
            name: first.name,
            category: first.type || "Search Result",
            address: first.display_name,
            latitude: first.latitude,
            longitude: first.longitude,
            source: "ola_geocoding",
            data_origin: "external_live",
          });
        }
      }
    } catch (err: any) {
      if (err?.name !== "CanceledError" && err?.name !== "AbortError") {
        setGeoError("Unable to reach Ola Maps Geocoding service.");
      }
    } finally {
      setSearchingGeo(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="relative">
        <form onSubmit={handleGeocodeSearch} className="flex gap-2">
          <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-navy-600 bg-white dark:bg-navy-900">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search places or address (Ola Maps)..."
              aria-label="Search places or address"
              className="w-full bg-transparent text-xs focus:outline-none"
            />
            {autocompleteLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-tealaccent-600 shrink-0" />}
          </div>
          <Button type="submit" size="sm" variant="outline" loading={searchingGeo}>
            Find
          </Button>
          <Button
            type="button"
            size="sm"
            variant={reverseMode ? "primary" : "outline"}
            onClick={onToggleReverseMode}
            title="Toggle click-on-map reverse geocoding"
          >
            {reverseMode ? "Click Map: ON" : "Inspect Pin"}
          </Button>
        </form>

        {autocompleteResults.length > 0 && (
          <div
            role="listbox"
            aria-label="Ola Maps autocomplete suggestions"
            className="absolute left-0 right-0 mt-1 z-20 rounded-xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800 shadow-lg max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-navy-700"
          >
            {autocompleteResults.map((item) => (
              <button
                key={item.place_id}
                type="button"
                onClick={() => {
                  setSearchTerm(item.description);
                  setAutocompleteResults([]);
                  onSelectPrediction(item);
                }}
                className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-navy-700/60 flex flex-col"
              >
                <span className="font-semibold text-navy-900 dark:text-white">{item.main_text}</span>
                {item.secondary_text && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">{item.secondary_text}</span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {geoError && <p className="text-xs text-rose-600">{geoError}</p>}

      {searchResults.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {searchResults.map((res) => (
            <button
              key={res.place_id}
              type="button"
              onClick={() =>
                onPickSearchMarker({
                  id: `search-${res.place_id}`,
                  place_id: res.place_id,
                  type: "search",
                  name: res.name,
                  category: res.type || "Search Result",
                  address: res.display_name,
                  latitude: res.latitude,
                  longitude: res.longitude,
                  source: "ola_geocoding",
                  data_origin: "external_live",
                })
              }
              className="text-[11px] px-2.5 py-1 rounded-full border border-violet-200 bg-violet-50 text-violet-900 hover:bg-violet-100 truncate max-w-xs"
            >
              {res.display_name}
            </button>
          ))}
        </div>
      )}

      {reverseMode && (
        <div className="rounded-xl bg-slate-50 dark:bg-navy-900/60 border border-slate-200 dark:border-navy-700 px-3 py-2 text-xs flex items-center gap-2">
          {reverseLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-tealaccent-600" />}
          <span>
            {reverseAddress
              ? `Inspected location: ${reverseAddress}`
              : "Click anywhere on the Ola Map to look up its address via Ola Reverse Geocoding."}
          </span>
        </div>
      )}
    </div>
  );
}
