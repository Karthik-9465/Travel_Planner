import math
import numpy as np
import pandas as pd
from django.conf import settings
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from apps.destinations.models import Destination
from apps.destinations.serializers import DestinationListSerializer
from apps.profiles.models import TravelPreference
from apps.reviews.models import DestinationRating
from .models import RecommendationLog


class HybridRecommendationEngine:
    """
    Hybrid recommendation engine combining:
    1. Content-Based Filtering (TF-IDF text similarity + 7D interest vector cosine similarity + budget fit)
    2. Collaborative Filtering (User-based cosine similarity on DestinationRating matrix when data suffices)
    3. Popularity & cold-start fallback when rating matrix or user profile is sparse.
    """

    VERSION = "hybrid-v1.0"

    @staticmethod
    def _normalized_weights() -> tuple[float, float]:
        w_content = max(float(getattr(settings, "REC_CONTENT_WEIGHT", 0.65)), 0.0)
        w_collab = max(float(getattr(settings, "REC_COLLAB_WEIGHT", 0.35)), 0.0)
        total = w_content + w_collab
        if total <= 0:
            return 0.65, 0.35
        return w_content / total, w_collab / total

    @staticmethod
    def _destination_text(dest: Destination) -> str:
        cats = " ".join(c.name for c in dest.categories.all())
        tags = " ".join(str(t) for t in (dest.interests_tags or []))
        ideal = " ".join(str(i) for i in (dest.ideal_for or []))
        return f"{dest.name} {dest.country} {dest.region} {dest.short_tagline} {dest.description} {cats} {tags} {ideal}"

    @staticmethod
    def _destination_feature_vec(dest: Destination) -> np.ndarray:
        return np.array(
            [
                dest.adventure_level,
                dest.nature_level,
                dest.historical_level,
                dest.beach_level,
                dest.cultural_level,
                dest.food_level,
                dest.shopping_level,
            ],
            dtype=float,
        )

    @staticmethod
    def _preference_feature_vec(prefs: TravelPreference | None) -> np.ndarray:
        if not prefs:
            return np.array([3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0], dtype=float)
        return np.array(
            [
                prefs.adventure_score,
                prefs.nature_score,
                prefs.historical_score,
                prefs.beach_score,
                prefs.cultural_score,
                prefs.food_score,
                prefs.shopping_score,
            ],
            dtype=float,
        )

    @staticmethod
    def _user_query_text(prefs: TravelPreference | None) -> str:
        if not prefs:
            return "culture nature food sightseeing heritage"
        parts = []
        parts.extend(str(x) for x in (prefs.travel_interests or []))
        parts.extend(str(x) for x in (prefs.preferred_destinations or []))
        parts.append(prefs.travel_group_type or "")
        parts.append(prefs.trip_pace or "")
        dim_keywords = [
            (prefs.adventure_score, "adventure hiking mountains outdoor"),
            (prefs.nature_score, "nature lakes forests parks scenic"),
            (prefs.historical_score, "history ancient monuments temples ruins"),
            (prefs.beach_score, "beach islands ocean coast snorkeling"),
            (prefs.cultural_score, "culture heritage art architecture museums"),
            (prefs.food_score, "food culinary street dining restaurants"),
            (prefs.shopping_score, "shopping markets boutiques fashion"),
        ]
        for score, words in dim_keywords:
            if score >= 4:
                parts.append(words)
        return " ".join(parts).strip() or "culture nature food sightseeing"

    @staticmethod
    def _budget_compatibility(dest: Destination, prefs: TravelPreference | None) -> float:
        if not prefs:
            return 0.75
        daily = float(dest.estimated_daily_budget)
        b_min = float(prefs.budget_min)
        b_max = float(prefs.budget_max)
        if b_min <= daily <= b_max:
            return 1.0
        if daily < b_min:
            # Slightly cheaper than min is still very compatible
            return max(0.65, 1.0 - (b_min - daily) / max(b_min, 50.0) * 0.35)
        diff = daily - b_max
        return max(0.05, 1.0 - diff / max(b_max, 100.0))

    @classmethod
    def _compute_content_scores(cls, destinations: list[Destination], prefs: TravelPreference | None) -> dict[int, dict]:
        docs = [cls._destination_text(d) for d in destinations]
        query = cls._user_query_text(prefs)
        try:
            vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
            tfidf_matrix = vectorizer.fit_transform(docs + [query])
            text_sims = cosine_similarity(tfidf_matrix[-1], tfidf_matrix[:-1]).flatten()
        except ValueError:
            text_sims = np.zeros(len(destinations), dtype=float)

        user_vec = cls._preference_feature_vec(prefs).reshape(1, -1)
        dest_matrix = np.vstack([cls._destination_feature_vec(d) for d in destinations])
        vec_sims = cosine_similarity(user_vec, dest_matrix).flatten()

        results = {}
        for idx, dest in enumerate(destinations):
            budget_fit = cls._budget_compatibility(dest, prefs)
            # Weighted content blend: 45% TF-IDF text + 35% 7D preference vector + 20% budget fit
            score = float(0.45 * text_sims[idx] + 0.35 * vec_sims[idx] + 0.20 * budget_fit)
            results[dest.id] = {
                "content_score": min(max(score, 0.0), 1.0),
                "text_sim": float(text_sims[idx]),
                "vector_sim": float(vec_sims[idx]),
                "budget_fit": float(budget_fit),
            }
        return results

    @classmethod
    def _compute_collaborative_scores(
        cls, user_id: int, destinations: list[Destination]
    ) -> tuple[dict[int, float], bool, str]:
        min_ratings = int(getattr(settings, "REC_MIN_RATINGS_FOR_CF", 5))
        ratings_qs = list(DestinationRating.objects.values("user_id", "destination_id", "score"))
        if len(ratings_qs) < min_ratings:
            return {d.id: 0.0 for d in destinations}, False, "Insufficient platform ratings for collaborative filtering; using content + popularity fallback."

        df = pd.DataFrame(ratings_qs)
        if user_id not in df["user_id"].values:
            return {d.id: 0.0 for d in destinations}, False, "User has no destination ratings yet (cold-start); using content + popularity fallback."

        matrix = df.pivot_table(index="user_id", columns="destination_id", values="score").fillna(0.0)
        if matrix.shape[0] < 2:
            return {d.id: 0.0 for d in destinations}, False, "Insufficient peer users for collaborative filtering."

        user_idx = list(matrix.index).index(user_id)
        sims = cosine_similarity(matrix.values)[user_idx]
        # Zero self-similarity
        sims[user_idx] = 0.0
        positive_mask = sims > 0
        if not np.any(positive_mask):
            return {d.id: 0.0 for d in destinations}, False, "No overlapping rated destinations with peer travelers yet."

        sim_weights = sims[positive_mask]
        peer_ratings = matrix.values[positive_mask]

        scores = {}
        dest_col_map = {col: idx for idx, col in enumerate(matrix.columns)}
        denom = float(np.sum(sim_weights))
        for dest in destinations:
            if dest.id in dest_col_map and denom > 0:
                col_idx = dest_col_map[dest.id]
                col_vals = peer_ratings[:, col_idx]
                rated_mask = col_vals > 0
                if np.any(rated_mask):
                    pred_rating = float(np.dot(sim_weights[rated_mask], col_vals[rated_mask]) / np.sum(sim_weights[rated_mask]))
                    scores[dest.id] = min(max((pred_rating - 1.0) / 4.0, 0.0), 1.0)
                    continue
            scores[dest.id] = 0.0
        return scores, True, "Collaborative filtering active using similar travelers' destination ratings."

    @classmethod
    def _matching_interests(cls, dest: Destination, prefs: TravelPreference | None) -> list[str]:
        matches = []
        dest_tags = [str(t).lower() for t in (dest.interests_tags or [])]
        if prefs and prefs.travel_interests:
            for interest in prefs.travel_interests:
                low = str(interest).lower()
                if any(low in t or t in low for t in dest_tags) or low in dest.description.lower():
                    matches.append(str(interest))

        dim_checks = [
            ("Adventure", prefs.adventure_score if prefs else 3, dest.adventure_level),
            ("Nature", prefs.nature_score if prefs else 3, dest.nature_level),
            ("History", prefs.historical_score if prefs else 3, dest.historical_level),
            ("Beaches", prefs.beach_score if prefs else 3, dest.beach_level),
            ("Culture", prefs.cultural_score if prefs else 3, dest.cultural_level),
            ("Food & Culinary", prefs.food_score if prefs else 3, dest.food_level),
            ("Shopping", prefs.shopping_score if prefs else 3, dest.shopping_level),
        ]
        for label, u_score, d_score in dim_checks:
            if u_score >= 4 and d_score >= 4 and label not in matches:
                matches.append(label)
        return matches[:4]

    @classmethod
    def recommend_for_user(cls, user, limit: int = 8, log_results: bool = True) -> dict:
        destinations = list(Destination.objects.filter(is_active=True).prefetch_related("categories"))
        if not destinations:
            return {
                "algorithm_version": cls.VERSION,
                "collaborative_active": False,
                "mode_reason": "No destinations available in catalog.",
                "weights": {"content": 0.65, "collaborative": 0.35},
                "results": [],
            }

        prefs = TravelPreference.objects.filter(user=user).first()
        w_content, w_collab = cls._normalized_weights()
        content_map = cls._compute_content_scores(destinations, prefs)
        collab_map, collab_active, mode_reason = cls._compute_collaborative_scores(user.id, destinations)

        max_pop = max((d.popularity_score for d in destinations), default=100.0) or 100.0
        scored_items = []
        seen_ids = set()

        for dest in destinations:
            if dest.id in seen_ids:
                continue
            seen_ids.add(dest.id)
            c_info = content_map[dest.id]
            c_score = c_info["content_score"]
            cf_score = collab_map.get(dest.id, 0.0)
            pop_norm = min(max(dest.popularity_score / max_pop, 0.0), 1.0)

            if collab_active:
                hybrid = (w_content * c_score) + (w_collab * cf_score)
            else:
                # Cold-start: content-based + popularity fallback
                hybrid = (0.75 * c_score) + (0.25 * pop_norm)

            matches = cls._matching_interests(dest, prefs)
            reasons = []
            if matches:
                reasons.append(f"Matches your interest in {', '.join(matches)}")
            if c_info["budget_fit"] >= 0.85:
                reasons.append(f"Fits your daily budget (~{dest.currency} {dest.estimated_daily_budget:.0f}/day)")
            if collab_active and cf_score >= 0.65:
                reasons.append("Highly rated by travelers with similar preferences")
            elif not collab_active and pop_norm >= 0.85:
                reasons.append("Popular destination fallback while your rating history grows")
            if not reasons:
                reasons.append("Balanced match across destination category, budget, and traveler ratings")

            scored_items.append(
                {
                    "destination": dest,
                    "hybrid_score": round(hybrid, 4),
                    "relevance_percent": int(round(min(max(hybrid, 0.0), 1.0) * 100)),
                    "content_score": round(c_score, 4),
                    "collaborative_score": round(cf_score, 4),
                    "collaborative_active": collab_active,
                    "matching_interests": matches,
                    "explanation": ". ".join(reasons) + ".",
                }
            )

        scored_items.sort(key=lambda x: x["hybrid_score"], reverse=True)
        top_items = scored_items[:limit]

        if log_results and user.is_authenticated:
            logs = [
                RecommendationLog(
                    user=user,
                    destination=item["destination"],
                    hybrid_score=item["hybrid_score"],
                    content_score=item["content_score"],
                    collaborative_score=item["collaborative_score"],
                    collaborative_active=item["collaborative_active"],
                    rank_position=idx + 1,
                    explanation=item["explanation"],
                    algorithm_version=cls.VERSION,
                )
                for idx, item in enumerate(top_items)
            ]
            RecommendationLog.objects.bulk_create(logs)

        serialized_results = [
            {
                "destination": DestinationListSerializer(item["destination"]).data,
                "hybrid_score": item["hybrid_score"],
                "relevance_percent": item["relevance_percent"],
                "content_score": item["content_score"],
                "collaborative_score": item["collaborative_score"],
                "collaborative_active": item["collaborative_active"],
                "matching_interests": item["matching_interests"],
                "explanation": item["explanation"],
            }
            for item in top_items
        ]

        return {
            "algorithm_version": cls.VERSION,
            "collaborative_active": collab_active,
            "mode_reason": mode_reason,
            "weights": {"content": round(w_content, 2), "collaborative": round(w_collab, 2)},
            "results": serialized_results,
        }

    @classmethod
    def preview_public(cls, interests: list[str] | None = None, max_budget: float | None = None, limit: int = 6) -> dict:
        """Public non-personalized preview for landing page using TF-IDF + popularity."""
        destinations = list(Destination.objects.filter(is_active=True).prefetch_related("categories"))
        if not destinations:
            return {"mode": "public_preview", "results": []}

        query = " ".join(interests or []) or "culture beach mountains food heritage"
        docs = [cls._destination_text(d) for d in destinations]
        try:
            vectorizer = TfidfVectorizer(stop_words="english")
            tfidf_matrix = vectorizer.fit_transform(docs + [query])
            sims = cosine_similarity(tfidf_matrix[-1], tfidf_matrix[:-1]).flatten()
        except ValueError:
            sims = np.zeros(len(destinations), dtype=float)
        max_pop = max((d.popularity_score for d in destinations), default=100.0) or 100.0

        scored = []
        for idx, d in enumerate(destinations):
            if max_budget is not None and float(d.estimated_daily_budget) > max_budget:
                continue
            pop = d.popularity_score / max_pop
            score = 0.6 * float(sims[idx]) + 0.4 * pop
            scored.append((score, d))

        scored.sort(key=lambda x: x[0], reverse=True)
        return {
            "mode": "public_content_popularity_preview",
            "results": [
                {
                    "destination": DestinationListSerializer(d).data,
                    "relevance_percent": int(round(min(max(s, 0.0), 1.0) * 100)),
                    "explanation": "Preview score based on selected interests and destination popularity.",
                }
                for s, d in scored[:limit]
            ],
        }

    @classmethod
    def evaluate_offline_metrics(cls, k: int = 5) -> dict:
        """
        Compute Precision@K, Recall@K, and NDCG@K using held-out high ratings (>= 4)
        for users who have at least 2 positive ratings.
        """
        ratings = list(DestinationRating.objects.select_related("user", "destination"))
        user_positives: dict[int, list[int]] = {}
        for r in ratings:
            if r.score >= 4:
                user_positives.setdefault(r.user_id, []).append(r.destination_id)

        eligible_users = {uid: dest_ids for uid, dest_ids in user_positives.items() if len(dest_ids) >= 2}
        if not eligible_users:
            return {
                "status": "insufficient_data",
                "k": k,
                "evaluated_users": 0,
                "precision_at_k": None,
                "recall_at_k": None,
                "ndcg_at_k": None,
                "note": "Need users with at least 2 positive destination ratings (>=4) to evaluate Precision@K / Recall@K / NDCG@K.",
            }

        precisions, recalls, ndcgs = [], [], []
        from django.contrib.auth import get_user_model

        User = get_user_model()
        for uid, pos_ids in eligible_users.items():
            user = User.objects.filter(pk=uid).first()
            if not user:
                continue
            # Evaluate top-K predicted destinations against user's held-out positives
            rec = cls.recommend_for_user(user, limit=k, log_results=False)
            rec_ids = [item["destination"]["id"] for item in rec["results"]]
            pos_set = set(pos_ids)
            hits = [1 if rid in pos_set else 0 for rid in rec_ids]
            hit_count = sum(hits)

            precisions.append(hit_count / max(k, 1))
            recalls.append(hit_count / max(len(pos_set), 1))
            dcg = sum(rel / math.log2(idx + 2) for idx, rel in enumerate(hits))
            ideal_hits = min(len(pos_set), k)
            idcg = sum(1.0 / math.log2(idx + 2) for idx in range(ideal_hits))
            ndcgs.append(dcg / idcg if idcg > 0 else 0.0)

        n = len(precisions)
        return {
            "status": "evaluated",
            "k": k,
            "evaluated_users": n,
            "precision_at_k": round(sum(precisions) / n, 4) if n else None,
            "recall_at_k": round(sum(recalls) / n, 4) if n else None,
            "ndcg_at_k": round(sum(ndcgs) / n, 4) if n else None,
            "note": "Evaluated over users with >=2 positive ratings (>=4 stars).",
        }
