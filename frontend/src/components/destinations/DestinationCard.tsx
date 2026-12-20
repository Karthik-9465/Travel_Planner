import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, MapPin, ArrowRight } from "lucide-react";
import type { Destination } from "../../types";
import { Badge, StarRating } from "../common/UiAtoms";
import { formatCurrency } from "../../utils/currency";

export const DESTINATION_FALLBACK_IMAGE =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
      <rect width="800" height="500" fill="#EFECE3"/>
      <path d="M0 370 L180 210 L340 330 L510 170 L800 370 L800 500 L0 500 Z" fill="#D5CEC0"/>
      <circle cx="630" cy="120" r="46" fill="#F7F5EF"/>
      <text x="400" y="455" font-family="system-ui,sans-serif" font-size="22" fill="#0C3B35" text-anchor="middle">VoyageAI Destination</text>
    </svg>`
  );

export function DestinationCard({
  destination,
  onSaveWishlist,
  isSaved,
}: {
  destination: Destination;
  onSaveWishlist?: (dest: Destination) => void;
  isSaved?: boolean;
}) {
  const [imgSrc, setImgSrc] = useState(destination.image_url || DESTINATION_FALLBACK_IMAGE);

  return (
    <div className="card-interactive overflow-hidden flex flex-col group">
      <div className="relative h-52 overflow-hidden bg-sand-100 dark:bg-navy-900">
        <img
          src={imgSrc}
          alt={`${destination.name}, ${destination.country}`}
          loading="lazy"
          onError={() => {
            if (imgSrc !== DESTINATION_FALLBACK_IMAGE) {
              setImgSrc(DESTINATION_FALLBACK_IMAGE);
            }
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-950/65 via-forest-950/10 to-transparent pointer-events-none" />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {destination.is_featured && <Badge variant="amber">Featured</Badge>}
          {!destination.is_verified_info && <Badge variant="neutral">Curated Seed</Badge>}
        </div>
        {onSaveWishlist && (
          <button
            type="button"
            onClick={() => onSaveWishlist(destination)}
            aria-label={isSaved ? "Saved in wishlist" : "Save to wishlist"}
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-forest-800 flex items-center justify-center shadow-soft backdrop-blur-sm transition-transform hover:scale-105"
          >
            <Heart className={`w-4 h-4 ${isSaved ? "fill-rose-500 text-rose-500" : ""}`} />
          </button>
        )}
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-white">
          <div className="min-w-0">
            <h3 className="font-display font-bold text-lg leading-snug truncate drop-shadow-sm">
              {destination.name}
            </h3>
            <p className="text-xs text-sand-100/90 flex items-center gap-1 mt-0.5 truncate">
              <MapPin className="w-3.5 h-3.5 text-amberaccent-400 shrink-0" />
              {destination.country}
              {destination.region ? ` • ${destination.region}` : ""}
            </p>
          </div>
          {destination.average_rating > 0 && (
            <StarRating value={destination.average_rating} count={destination.rating_count} />
          )}
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <p className="text-sm text-mutedslate dark:text-slate-300 line-clamp-2 leading-relaxed flex-1">
          {destination.short_tagline || destination.description}
        </p>

        {destination.categories && destination.categories.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3.5">
            {destination.categories.slice(0, 2).map((cat) => (
              <Badge key={cat.id} variant="navy">
                {cat.name}
              </Badge>
            ))}
          </div>
        )}

        <div className="mt-4 pt-4 border-t border-sand-200/80 dark:border-navy-700 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] uppercase tracking-wider font-medium text-mutedslate block">
              Est. daily budget
            </span>
            <span className="font-display text-base font-bold text-forest-800 dark:text-white">
              {formatCurrency(destination.estimated_daily_budget, destination.currency)} / day
            </span>
          </div>
          <Link
            to={`/destinations/${destination.slug}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-forest-50 dark:bg-forest-900/60 text-xs font-semibold text-forest-800 dark:text-amberaccent-400 hover:bg-forest-800 hover:text-white dark:hover:bg-tealaccent-600 dark:hover:text-white transition-colors"
          >
            Explore <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
