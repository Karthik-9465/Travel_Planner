# Database Schema — AI-Based Smart Travel Planning System

## Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--|| UserProfile : has
    User ||--|| TravelPreference : configures
    User ||--o{ Trip : plans
    User ||--o{ Expense : records
    User ||--o{ DestinationRating : submits
    User ||--o{ DestinationReview : writes
    User ||--o{ Wishlist : saves
    User ||--o{ SavedTrip : bookmarks
    User ||--o{ ChatConversation : owns
    User ||--o{ RecommendationLog : receives

    DestinationCategory }o--o{ Destination : categorizes
    Destination ||--o{ Attraction : contains
    Destination ||--o{ Hotel : offers
    Destination ||--o{ Restaurant : offers
    Destination ||--o{ Trip : target_of
    Destination ||--o{ DestinationRating : rated_in
    Destination ||--o{ DestinationReview : reviewed_in

    Trip ||--o{ TripTraveler : includes
    Trip ||--|| Itinerary : has
    Trip ||--o{ Expense : tracks
    Trip ||--o{ ChatConversation : contextualizes

    Itinerary ||--o{ ItineraryDay : comprises
    ItineraryDay ||--o{ ItineraryActivity : schedules
    Attraction ||--o{ ItineraryActivity : referenced_by

    ChatConversation ||--o{ ChatMessage : contains
```

## Table Inventory (21 Normalized Models)
1. `accounts_user` (`User`) — email (unique), username, password hash, `is_email_verified`, `email_verification_token`, `is_staff`, `is_active`, timestamps.
2. `profiles_userprofile` (`UserProfile`) — `user_id` (1:1), full_name, phone, country, bio, preferred_currency, avatar_url, onboarding_completed.
3. `profiles_travelpreference` (`TravelPreference`) — `user_id` (1:1), preferred_destinations, interests, adventure/nature/historical/beaches/cultural/food/shopping scores (1-5), budget_min, budget_max, currency, preferred_accommodation, preferred_transport, travel_group_type, trip_pace, preferred_duration_days.
4. `destinations_destinationcategory` (`DestinationCategory`) — name, slug (unique), description, icon_name.
5. `destinations_destination` (`Destination`) — name, slug (unique), country, region, description, image_url, gallery_urls, categories (M2M), best_time_to_visit, is_verified_info, estimated_daily_budget, currency, latitude, longitude, popularity_score, travel_tips, average_rating, rating_count.
6. `destinations_attraction` (`Attraction`) — `destination_id`, name, category, description, latitude, longitude, estimated_cost, currency, suggested_duration_minutes, opening_hours_note, is_verified, rating, image_url.
7. `destinations_hotel` (`Hotel`) — `destination_id`, name, category, description, address, latitude, longitude, price_per_night, currency, rating, amenities, image_url, source.
8. `destinations_restaurant` (`Restaurant`) — `destination_id`, name, cuisine_type, price_level, description, address, latitude, longitude, average_cost, currency, rating, image_url, source.
9. `trips_trip` (`Trip`) — `user_id`, title, starting_location, `destination_id`, departure_date, return_date, travelers_count, travel_type, total_budget, currency, interests, preferred_transport, accommodation_preference, status, share_token (unique), is_shared, notes.
10. `trips_triptraveler` (`TripTraveler`) — `trip_id`, name, age_group, email, notes.
11. `itinerary_itinerary` (`Itinerary`) — `trip_id` (1:1), title, summary, generation_mode.
12. `itinerary_itineraryday` (`ItineraryDay`) — `itinerary_id`, day_number, date, title, notes; unique(`itinerary_id`, `day_number`).
13. `itinerary_itineraryactivity` (`ItineraryActivity`) — `day_id`, time_slot, start_time, end_time, duration_minutes, title, description, category, location_name, latitude, longitude, estimated_cost, currency, travel_considerations, order_index, is_estimate, `attraction_id` (nullable).
14. `budgets_expense` (`Expense`) — `trip_id`, `user_id`, category, title, amount, currency, expense_date, notes, is_estimated.
15. `reviews_destinationrating` (`DestinationRating`) — `user_id`, `destination_id`, score (1-5); unique(`user_id`, `destination_id`).
16. `reviews_destinationreview` (`DestinationReview`) — `user_id`, `destination_id`, `rating_id` (nullable), title, comment, is_approved, is_flagged.
17. `wishlist_wishlist` (`Wishlist`) — `user_id`, item_type, `destination_id`, `attraction_id`, `hotel_id`, notes; unique per user+item.
18. `wishlist_savedtrip` (`SavedTrip`) — `user_id`, `trip_id`, folder_name, notes; unique(`user_id`, `trip_id`).
19. `chatbot_chatconversation` (`ChatConversation`) — `user_id`, `trip_id` (nullable), title.
20. `chatbot_chatmessage` (`ChatMessage`) — `conversation_id`, role, content, metadata_json, status.
21. `recommendations_recommendationlog` (`RecommendationLog`) — `user_id`, `destination_id`, hybrid_score, content_score, collaborative_score, collaborative_active, rank_position, explanation, algorithm_version.
