
from datetime import timedelta
from decimal import Decimal

from django.db import transaction

from apps.destinations.models import Attraction
from apps.trips.models import Trip

from .models import Itinerary, ItineraryActivity, ItineraryDay


class ItineraryGeneratorService:
    """
    Generates structured itineraries using destination catalog data.
    """

    @staticmethod
    def _get_interests(trip: Trip) -> list[str]:
        raw_interests = trip.interests or []

        if isinstance(raw_interests, str):
            return [
                item.strip().lower()
                for item in raw_interests.split(",")
                if item.strip()
            ]

        return [
            str(item).strip().lower()
            for item in raw_interests
            if str(item).strip()
        ]

    @staticmethod
    def _interest_score(
        attraction: Attraction,
        interests: list[str]
    ) -> int:

        if not interests:
            return 0

        text = (
            f"{attraction.name} "
            f"{attraction.category} "
            f"{attraction.description}"
        ).lower()

        return sum(
            1 for item in interests
            if item in text
        )

    @classmethod
    @transaction.atomic
    def generate_for_trip(
        cls,
        trip: Trip,
        regenerate_existing: bool = True
    ) -> Itinerary:

        if hasattr(trip, "itinerary"):
            itinerary = trip.itinerary

            if regenerate_existing:
                itinerary.days.all().delete()

        else:
            itinerary = Itinerary.objects.create(
                trip=trip,
                title=(
                    f"{trip.duration_days}-Day "
                    f"{trip.destination.name} Itinerary"
                ),
                summary=(
                    f"Personalized {trip.travel_type} itinerary from "
                    f"{trip.starting_location} to "
                    f"{trip.destination.name}, "
                    f"{trip.destination.country}. "
                    "Timings, fees and dining suggestions are estimates "
                    "until confirmed locally."
                ),
                generation_mode="ai_structured_planner",
            )

        for day_number in range(1, trip.duration_days + 1):
            cls._build_day(
                itinerary=itinerary,
                trip=trip,
                day_number=day_number,
            )

        return itinerary

    @classmethod
    @transaction.atomic
    def regenerate_day(
        cls,
        itinerary: Itinerary,
        day_number: int
    ) -> ItineraryDay:

        trip = itinerary.trip

        day = ItineraryDay.objects.filter(
            itinerary=itinerary,
            day_number=day_number,
        ).first()

        if day:
            # Preserve the day record and delete only its activities.
            day.activities.all().delete()

        return cls._build_day(
            itinerary=itinerary,
            trip=trip,
            day_number=day_number,
            existing_day=day,
        )

    @classmethod
    def _build_day(
        cls,
        itinerary: Itinerary,
        trip: Trip,
        day_number: int,
        existing_day: ItineraryDay = None,
    ) -> ItineraryDay:

        dest = trip.destination

        day_date = (
            trip.departure_date
            + timedelta(days=day_number - 1)
        )

        interests = cls._get_interests(trip)

        daily_budget = (
            Decimal(str(trip.total_budget))
            / max(trip.duration_days, 1)
        )

        attractions = list(dest.attractions.all())

        attractions.sort(
            key=lambda attraction: (
                cls._interest_score(attraction, interests),
                attraction.rating or 0,
            ),
            reverse=True,
        )

        restaurants = list(
            dest.restaurants.order_by("-rating")
        )

        hotels = list(
            dest.hotels.order_by("-rating")
        )

        preferred_hotel = next(
            (
                hotel for hotel in hotels
                if hotel.category == trip.accommodation_preference
            ),
            hotels[0] if hotels else None,
        )

        if day_number == 1:
            day_title = f"Arrival & Orientation in {dest.name}"

        elif day_number == trip.duration_days and trip.duration_days > 1:
            day_title = "Final Highlights & Departure Prep"

        else:
            day_title = f"Exploring {dest.name} — Curated Highlights"

        day_notes = (
            f"Estimated daily target: {trip.currency} "
            f"{daily_budget:.2f} "
            "(activities, dining and local transit)."
        )

        if existing_day is None:
            day = ItineraryDay.objects.create(
                itinerary=itinerary,
                day_number=day_number,
                date=day_date,
                title=day_title,
                notes=day_notes,
            )
        else:
            day = existing_day
            day.date = day_date
            day.title = day_title
            day.notes = day_notes
            day.save(
                update_fields=[
                    "date",
                    "title",
                    "notes",
                    "updated_at",
                ]
            )

        def pick_attraction(offset: int):
            if not attractions:
                return None

            index = (
                day_number - 1 + offset
            ) % len(attractions)

            return attractions[index]

        def pick_restaurant(offset: int):
            if not restaurants:
                return None

            index = (
                day_number - 1 + offset
            ) % len(restaurants)

            return restaurants[index]

        activities_spec = []

        # Morning activity
        if day_number == 1:

            checkin_loc = (
                preferred_hotel.name
                if preferred_hotel
                else f"Central {dest.name} Accommodation"
            )

            checkin_lat = (
                preferred_hotel.latitude
                if preferred_hotel
                else dest.latitude
            )

            checkin_lon = (
                preferred_hotel.longitude
                if preferred_hotel
                else dest.longitude
            )

            activities_spec.append({
                "time_slot": "morning",
                "start_time": "10:00",
                "end_time": "12:00",
                "duration_minutes": 120,
                "title": (
                    f"Arrival from {trip.starting_location} "
                    "& Hotel Check-In"
                ),
                "description": (
                    f"Arrive in {dest.name}, settle into "
                    f"{checkin_loc}, and organize local transport."
                ),
                "category": "Arrival & Logistics",
                "location_name": checkin_loc,
                "latitude": checkin_lat,
                "longitude": checkin_lon,
                "estimated_cost": Decimal("0.00"),
                "attraction": None,
                "travel_considerations": (
                    "Confirm hotel check-in and transfer details."
                ),
            })

        else:

            attr_am = pick_attraction(0)

            activities_spec.append(
                cls._activity_from_attraction(
                    attr_am,
                    dest,
                    "morning",
                    "09:00",
                    "11:30",
                    f"Morning Walk in {dest.name}",
                )
            )

        # Afternoon activity
        attr_pm = pick_attraction(
            1 if day_number > 1 else 0
        )

        activities_spec.append(
            cls._activity_from_attraction(
                attr_pm,
                dest,
                "afternoon",
                "13:30",
                "16:30",
                f"Afternoon Discovery in {dest.name}",
            )
        )

        # Evening activity
        restaurant = pick_restaurant(day_number)

        if restaurant:

            activities_spec.append({
                "time_slot": "evening",
                "start_time": "19:00",
                "end_time": "21:00",
                "duration_minutes": 120,
                "title": f"Dinner at {restaurant.name}",
                "description": (
                    f"{restaurant.cuisine_type} dining. "
                    f"{restaurant.description}"
                ),
                "category": "Food & Dining",
                "location_name": restaurant.address,
                "latitude": restaurant.latitude,
                "longitude": restaurant.longitude,
                "estimated_cost": (
                    restaurant.average_cost * trip.travelers_count
                ),
                "attraction": None,
                "travel_considerations": (
                    "Verify current menu prices and availability."
                ),
            })

        else:

            activities_spec.append({
                "time_slot": "evening",
                "start_time": "19:00",
                "end_time": "21:00",
                "duration_minutes": 120,
                "title": f"Local Dining in {dest.name}",
                "description": (
                    f"Explore local eateries and regional "
                    f"specialties in {dest.name}."
                ),
                "category": "Food & Dining",
                "location_name": dest.name,
                "latitude": dest.latitude,
                "longitude": dest.longitude,
                "estimated_cost": (
                    Decimal("35.00") * trip.travelers_count
                ),
                "attraction": None,
                "travel_considerations": (
                    "Suggested dining cost estimate."
                ),
            })

        # Save activities
        for index, spec in enumerate(activities_spec):

            ItineraryActivity.objects.create(
                day=day,
                order_index=index,
                currency=trip.currency,
                is_estimate=True,
                **spec,
            )

        return day

    @staticmethod
    def _activity_from_attraction(
        attraction,
        dest,
        slot: str,
        start: str,
        end: str,
        fallback_title: str,
    ) -> dict:

        if attraction:

            return {
                "time_slot": slot,
                "start_time": start,
                "end_time": end,
                "duration_minutes": (
                    attraction.suggested_duration_minutes
                ),
                "title": attraction.name,
                "description": attraction.description,
                "category": attraction.category,
                "location_name": (
                    f"{attraction.name}, {dest.name}"
                ),
                "latitude": attraction.latitude,
                "longitude": attraction.longitude,
                "estimated_cost": attraction.estimated_cost,
                "attraction": attraction,
                "travel_considerations": (
                    attraction.opening_hours_note
                ),
            }

        return {
            "time_slot": slot,
            "start_time": start,
            "end_time": end,
            "duration_minutes": 150,
            "title": fallback_title,
            "description": (
                f"Self-guided exploration of popular areas "
                f"and viewpoints in {dest.name}."
            ),
            "category": "Sightseeing",
            "location_name": dest.name,
            "latitude": dest.latitude,
            "longitude": dest.longitude,
            "estimated_cost": Decimal("20.00"),
            "attraction": None,
            "travel_considerations": (
                "Suggested local exploration. "
                "Verify local conditions before visiting."
            ),
        }
