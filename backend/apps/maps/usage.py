import json
import threading
from datetime import datetime, timezone
from pathlib import Path

from django.conf import settings
from django.core.cache import cache

USAGE_BUCKETS = (
    "dynamic_map_loads",
    "nearby_search",
    "autocomplete",
    "place_details",
    "geocoding",
    "directions",
    "place_photo",
)


class OlaMapsUsageTracker:
    """Monthly per-API counter and configurable safety threshold guard for Ola Maps usage."""

    _lock = threading.Lock()

    @classmethod
    def current_month_key(cls) -> str:
        return datetime.now(timezone.utc).strftime("%Y-%m")

    @classmethod
    def _counter_file_path(cls) -> Path | None:
        if hasattr(settings, "OLA_USAGE_COUNTER_FILE"):
            raw = getattr(settings, "OLA_USAGE_COUNTER_FILE")
            return Path(raw) if raw else None
        base_dir = getattr(settings, "BASE_DIR", None)
        if base_dir is None:
            return None
        return Path(base_dir) / ".ola_usage_counters.json"

    @classmethod
    def _load_month_counts(cls, month: str) -> dict[str, int]:
        cache_key = f"ola:usage:{month}"
        cached = cache.get(cache_key)
        file_path = cls._counter_file_path()
        data = {}

        if file_path is not None and file_path.exists():
            try:
                loaded = json.loads(file_path.read_text(encoding="utf-8"))
                if isinstance(loaded, dict) and isinstance(loaded.get(month), dict):
                    data = loaded[month]
            except (OSError, json.JSONDecodeError):
                data = {}
        elif isinstance(cached, dict):
            data = cached

        counts = {bucket: int(data.get(bucket, 0) or 0) for bucket in USAGE_BUCKETS}
        if isinstance(cached, dict):
            for bucket in USAGE_BUCKETS:
                counts[bucket] = max(counts[bucket], int(cached.get(bucket, 0) or 0))
        return counts

    @classmethod
    def _save_month_counts(cls, month: str, counts: dict[str, int]) -> None:
        cache.set(f"ola:usage:{month}", counts, 35 * 86400)
        file_path = cls._counter_file_path()
        if file_path is None:
            return
        try:
            existing: dict = {}
            if file_path.exists():
                try:
                    raw = json.loads(file_path.read_text(encoding="utf-8"))
                    if isinstance(raw, dict):
                        existing = raw
                except (OSError, json.JSONDecodeError):
                    existing = {}
            existing[month] = counts
            tmp_path = file_path.with_suffix(".json.tmp")
            tmp_path.write_text(json.dumps(existing, indent=2), encoding="utf-8")
            tmp_path.replace(file_path)
        except OSError:
            pass

    @classmethod
    def is_api_enabled(cls) -> bool:
        return bool(getattr(settings, "OLA_MAPS_ENABLE_API", True))

    @classmethod
    def soft_limit(cls) -> int:
        return max(1, int(getattr(settings, "OLA_MAPS_MONTHLY_SOFT_LIMIT", 50000)))

    @classmethod
    def enforce_limit(cls) -> bool:
        return bool(getattr(settings, "OLA_MAPS_ENFORCE_LIMIT", True))

    @classmethod
    def check_allowed(cls, bucket: str) -> tuple[bool, str | None, str | None]:
        """Return (allowed, error_source, error_message) before dispatching an upstream call."""
        if not cls.is_api_enabled():
            return (
                False,
                "api_disabled",
                "External Ola Maps API requests are disabled (OLA_MAPS_ENABLE_API=False).",
            )
        if bucket not in USAGE_BUCKETS:
            return True, None, None
        limit = cls.soft_limit()
        if cls.enforce_limit():
            month = cls.current_month_key()
            with cls._lock:
                counts = cls._load_month_counts(month)
                current = counts.get(bucket, 0)
            if current >= limit:
                return (
                    False,
                    "usage_limit_reached",
                    f"Configured monthly soft limit ({limit} calls) reached for Ola Maps '{bucket}'. "
                    "Increase OLA_MAPS_MONTHLY_SOFT_LIMIT or clear cache carefully before resuming.",
                )
        return True, None, None

    @classmethod
    def increment(cls, bucket: str, amount: int = 1) -> dict:
        if bucket not in USAGE_BUCKETS:
            return cls.get_summary()
        month = cls.current_month_key()
        with cls._lock:
            counts = cls._load_month_counts(month)
            counts[bucket] = max(0, counts.get(bucket, 0) + max(0, int(amount)))
            cls._save_month_counts(month, counts)
        return cls.get_summary()

    @classmethod
    def reset_for_tests(cls) -> None:
        month = cls.current_month_key()
        cache.delete(f"ola:usage:{month}")

    @classmethod
    def get_summary(cls) -> dict:
        month = cls.current_month_key()
        with cls._lock:
            counts = cls._load_month_counts(month)
        limit = cls.soft_limit()
        warn_threshold = max(1, int(limit * 0.8))
        remaining = {k: max(0, limit - v) for k, v in counts.items()}
        warning_buckets = [k for k, v in counts.items() if v >= warn_threshold]
        return {
            "month": month,
            "api_enabled": cls.is_api_enabled(),
            "enforce_limit": cls.enforce_limit(),
            "monthly_soft_limit": limit,
            "published_free_allowance_note": (
                "Published Ola Maps pricing lists 100,000 monthly free calls per API under prepaid/billing account terms; "
                "this tracker enforces your configured OLA_MAPS_MONTHLY_SOFT_LIMIT locally and does not replace Krutrim Cloud billing controls."
            ),
            "counters": counts,
            "remaining": remaining,
            "warning_buckets": warning_buckets,
        }
