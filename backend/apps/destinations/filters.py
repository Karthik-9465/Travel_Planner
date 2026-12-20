import django_filters
from django.db.models import Q
from .models import Attraction, Destination, Hotel, Restaurant


class DestinationFilter(django_filters.FilterSet):
    country = django_filters.CharFilter(field_name="country", lookup_expr="icontains")
    location = django_filters.CharFilter(method="filter_location")
    category = django_filters.CharFilter(field_name="categories__slug", lookup_expr="iexact")
    min_budget = django_filters.NumberFilter(field_name="estimated_daily_budget", lookup_expr="gte")
    max_budget = django_filters.NumberFilter(field_name="estimated_daily_budget", lookup_expr="lte")
    min_popularity = django_filters.NumberFilter(field_name="popularity_score", lookup_expr="gte")
    interest = django_filters.CharFilter(method="filter_interest")
    featured = django_filters.BooleanFilter(field_name="is_featured")

    class Meta:
        model = Destination
        fields = ["country", "category", "min_budget", "max_budget", "min_popularity", "featured"]

    def filter_location(self, queryset, name, value):
        return queryset.filter(
            Q(country__icontains=value) | Q(region__icontains=value) | Q(name__icontains=value)
        )

    def filter_interest(self, queryset, name, value):
        tag = value.strip().lower()
        matching_ids = [
            dest.id
            for dest in queryset.only("id", "interests_tags")
            if any(tag in str(t).lower() for t in (dest.interests_tags or []))
        ]
        return queryset.filter(Q(id__in=matching_ids) | Q(categories__slug__icontains=tag)).distinct()


class HotelFilter(django_filters.FilterSet):
    destination = django_filters.NumberFilter(field_name="destination_id")
    location = django_filters.CharFilter(field_name="destination__name", lookup_expr="icontains")
    category = django_filters.CharFilter(field_name="category", lookup_expr="iexact")
    max_price = django_filters.NumberFilter(field_name="price_per_night", lookup_expr="lte")
    min_rating = django_filters.NumberFilter(field_name="rating", lookup_expr="gte")

    class Meta:
        model = Hotel
        fields = ["destination", "category", "max_price", "min_rating"]


class RestaurantFilter(django_filters.FilterSet):
    destination = django_filters.NumberFilter(field_name="destination_id")
    location = django_filters.CharFilter(field_name="destination__name", lookup_expr="icontains")
    cuisine = django_filters.CharFilter(field_name="cuisine_type", lookup_expr="icontains")
    price_level = django_filters.CharFilter(field_name="price_level", lookup_expr="iexact")
    min_rating = django_filters.NumberFilter(field_name="rating", lookup_expr="gte")

    class Meta:
        model = Restaurant
        fields = ["destination", "cuisine", "price_level", "min_rating"]


class AttractionFilter(django_filters.FilterSet):
    destination = django_filters.NumberFilter(field_name="destination_id")
    location = django_filters.CharFilter(field_name="destination__name", lookup_expr="icontains")
    category = django_filters.CharFilter(field_name="category", lookup_expr="icontains")
    min_rating = django_filters.NumberFilter(field_name="rating", lookup_expr="gte")

    class Meta:
        model = Attraction
        fields = ["destination", "category", "min_rating"]
