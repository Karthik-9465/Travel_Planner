import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Cloud, CloudRain, Droplets, Wind, AlertCircle, Calendar, RefreshCw } from "lucide-react";
import { isValidDestinationSlug, weatherApi } from "../../api/services";
import { Button } from "../common/Button";
import { Skeleton } from "../common/Skeleton";
import { Badge } from "../common/UiAtoms";

export function WeatherPanel({
  destinationSlug,
  startDate,
  endDate,
}: {
  destinationSlug: string;
  startDate?: string;
  endDate?: string;
}) {
  const validSlug = isValidDestinationSlug(destinationSlug) ? destinationSlug.trim() : "";
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["weather", validSlug, startDate, endDate],
    queryFn: () => weatherApi.forDestination(validSlug, startDate, endDate),
    enabled: Boolean(validSlug),
  });

  if (!validSlug) return null;

  if (isLoading) return <Skeleton className="h-44 w-full rounded-2xl" />;
  if (error || !data) {
    return (
      <div className="card-surface p-6 text-sm text-rose-600 flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> Failed to load weather information.
        </span>
        <Button size="sm" variant="outline" onClick={() => refetch()} loading={isFetching}>
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="card-surface p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cloud className="w-5 h-5 text-tealaccent-600" />
          <h3 className="font-semibold text-navy-900 dark:text-white">Weather &amp; Forecast — {data.destination}</h3>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={data.is_live_forecast ? "teal" : "amber"}>
            {data.is_live_forecast ? "Live OpenWeatherMap" : "Live Weather Unavailable"}
          </Badge>
          {!data.available && (
            <Button size="sm" variant="outline" onClick={() => refetch()} loading={isFetching}>
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </Button>
          )}
        </div>
      </div>

      {data.best_time_to_visit_note && (
        <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-tealaccent-600" />
          <span>Seasonal note: {data.best_time_to_visit_note}</span>
        </p>
      )}

      {!data.available ? (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-4 text-sm text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{data.message || "Live weather forecast is currently unavailable."}</span>
        </div>
      ) : (
        <>
          {data.message && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
              {data.message}
            </div>
          )}

          {data.current && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 bg-sand-50 dark:bg-navy-900/60 p-4 rounded-xl">
              <div>
                <span className="text-xs text-slate-500">Temperature</span>
                <p className="text-2xl font-bold text-navy-900 dark:text-white">{Math.round(data.current.temp_c)}°C</p>
                <span className="text-xs text-slate-500 capitalize">{data.current.description}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500">Feels Like</span>
                <p className="text-lg font-semibold text-navy-900 dark:text-white">{Math.round(data.current.feels_like_c)}°C</p>
              </div>
              <div>
                <span className="text-xs text-slate-500 flex items-center gap-1"><Droplets className="w-3.5 h-3.5" /> Humidity</span>
                <p className="text-lg font-semibold text-navy-900 dark:text-white">{data.current.humidity}%</p>
              </div>
              <div>
                <span className="text-xs text-slate-500 flex items-center gap-1"><Wind className="w-3.5 h-3.5" /> Wind</span>
                <p className="text-lg font-semibold text-navy-900 dark:text-white">{data.current.wind_speed_ms} m/s</p>
              </div>
              <div>
                <span className="text-xs text-slate-500 flex items-center gap-1"><CloudRain className="w-3.5 h-3.5" /> Precipitation</span>
                <p className="text-lg font-semibold text-navy-900 dark:text-white">
                  {data.current.rain_1h_mm != null ? `${data.current.rain_1h_mm} mm/h` : "0 mm"}
                </p>
              </div>
            </div>
          )}

          {data.forecast.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {data.forecast.map((f) => (
                <div key={f.date} className="rounded-xl border border-slate-100 dark:border-navy-700 p-3 text-center space-y-1">
                  <p className="text-xs font-medium text-slate-500">{f.date}</p>
                  <p className="text-lg font-bold text-navy-900 dark:text-white">{Math.round(f.temp_c)}°C</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 capitalize">{f.description}</p>
                  <p className="text-[11px] text-slate-500">
                    {f.humidity}% RH{f.precipitation_prob != null ? ` • ${f.precipitation_prob}% precip` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}

          {data.trip_date_coverage_note && (
            <p className="text-xs text-slate-500">{data.trip_date_coverage_note}</p>
          )}
        </>
      )}
    </div>
  );
}
