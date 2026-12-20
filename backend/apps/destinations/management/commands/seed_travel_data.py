from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.destinations.models import Attraction, Destination, DestinationCategory, Hotel, Restaurant
from apps.profiles.models import TravelPreference, UserProfile
from apps.reviews.models import DestinationRating, DestinationReview

User = get_user_model()


CATEGORIES = [
    ("Beaches & Islands", "beaches-islands", "Sun-drenched coastlines, coral lagoons, and island retreats.", "umbrella"),
    ("Cultural & Heritage", "cultural-heritage", "Living traditions, temples, festivals, and historic quarters.", "landmark"),
    ("Mountains & Adventure", "mountains-adventure", "Alpine trails, scenic passes, trekking, and outdoor sports.", "mountain"),
    ("Food & Culinary", "food-culinary", "Street markets, regional kitchens, and gastronomic capitals.", "utensils"),
    ("Nature & Wildlife", "nature-wildlife", "National parks, fjords, rainforests, and dramatic landscapes.", "trees"),
    ("City & Shopping", "city-shopping", "Cosmopolitan skylines, design districts, and vibrant markets.", "shopping-bag"),
]

DESTINATIONS = [
    {
        "name": "Kyoto",
        "slug": "kyoto",
        "country": "Japan",
        "region": "Kansai",
        "short_tagline": "Ancient shrines, bamboo groves, and refined kaiseki dining",
        "description": "Kyoto blends centuries-old wooden temples, moss gardens, and preserved geisha districts with calm riverside walks and seasonal cuisine.",
        "image_url": "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80",
        "gallery_urls": [
            "https://images.unsplash.com/photo-1545569341-9eb8b30979d9?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=1000&q=80",
        ],
        "categories": ["cultural-heritage", "food-culinary", "nature-wildlife"],
        "interests_tags": ["culture", "history", "food", "temples", "gardens", "photography"],
        "best_time_to_visit": "March–May & October–November (seasonal estimate)",
        "estimated_daily_budget": 165.00,
        "currency": "USD",
        "latitude": 35.0116,
        "longitude": 135.7681,
        "popularity_score": 96.0,
        "travel_tips": [
            "Visit Fushimi Inari early morning before 8:00 AM to avoid crowds.",
            "Load an ICOCA transit card for buses and subways.",
            "Book popular kaiseki counters ahead of peak autumn foliage.",
        ],
        "ideal_for": ["couple", "solo", "family"],
        "scores": (2, 4, 5, 1, 5, 5, 4),
        "is_featured": True,
        "attractions": [
            ("Fushimi Inari Taisha", "Cultural & Shrine", "Iconic mountainside Shinto shrine famed for thousands of vermilion torii gates.", 34.9671, 135.7727, 0.0, 120, 4.9),
            ("Arashiyama Bamboo Grove", "Nature & Scenic", "Towering bamboo forest path beside Tenryu-ji Temple and Katsura River.", 35.0168, 135.6713, 5.0, 90, 4.7),
            ("Kiyomizu-dera Temple", "Historical Landmark", "Hilltop wooden temple terrace overlooking Kyoto's eastern hills.", 34.9949, 135.7850, 4.0, 105, 4.8),
            ("Nishiki Market", "Food & Market", "Five-block covered culinary arcade with Kyoto pickles, matcha sweets, and seafood.", 35.0050, 135.7649, 25.0, 90, 4.6),
        ],
        "hotels": [
            ("Granvia Kyoto Central", "midrange", "Connected directly to Kyoto Station with spacious rooms and easy rail links.", "Shimogyo Ward, Kyoto", 34.9858, 135.7588, 175.0, 4.5, ["Wi-Fi", "Breakfast", "Rail Access"]),
            ("Higashiyama Ryokan Retreat", "boutique", "Traditional tatami rooms, cedar soaking tubs, and courtyard garden views.", "Higashiyama Ward, Kyoto", 35.0037, 135.7785, 240.0, 4.8, ["Onsen Bath", "Garden", "Tea Service"]),
            ("Piece Hostel Sanjo", "budget", "Clean design-forward capsules and private rooms near downtown Kyoto.", "Nakagyo Ward, Kyoto", 35.0085, 135.7655, 58.0, 4.6, ["Wi-Fi", "Shared Kitchen", "Lounge"]),
        ],
        "restaurants": [
            ("Gion Karyo", "Japanese Kaiseki", "upscale", "Seasonal multi-course Kyoto cuisine served near Hanamikoji Street.", "Gion, Higashiyama Ward", 35.0030, 135.7751, 85.0, 4.7),
            ("Menbaka Fire Ramen", "Ramen & Casual", "budget", "Lively local noodle shop famed for scallion-infused ramen bowls.", "Kamigyo Ward, Kyoto", 35.0176, 135.7478, 18.0, 4.4),
            ("Kikunoi Roan", "Modern Washoku", "moderate", "Refined lunchtime bento and seasonal dashi dishes in central Kyoto.", "Shimogyo Ward, Kyoto", 35.0011, 135.7712, 42.0, 4.6),
        ],
    },
    {
        "name": "Bali (Ubud & Uluwatu)",
        "slug": "bali",
        "country": "Indonesia",
        "region": "Lesser Sunda Islands",
        "short_tagline": "Emerald rice terraces, cliffside surf beaches, and wellness sanctuaries",
        "description": "Bali pairs lush volcanic highlands and spiritual temples around Ubud with dramatic limestone sea cliffs and vibrant beach cafés in the south.",
        "image_url": "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=80",
        "gallery_urls": [
            "https://images.unsplash.com/photo-1555400038-63f5ba517a47?auto=format&fit=crop&w=1000&q=80",
        ],
        "categories": ["beaches-islands", "nature-wildlife", "cultural-heritage"],
        "interests_tags": ["beaches", "nature", "wellness", "surfing", "culture", "budget-friendly"],
        "best_time_to_visit": "April–October dry season (seasonal estimate)",
        "estimated_daily_budget": 95.00,
        "currency": "USD",
        "latitude": -8.5069,
        "longitude": 115.2625,
        "popularity_score": 94.0,
        "travel_tips": [
            "Split your stay between inland Ubud and southern coastal cliffs to cut transit time.",
            "Carry small Indonesian Rupiah cash for temple entry and local warungs.",
        ],
        "ideal_for": ["couple", "solo", "group"],
        "scores": (4, 5, 3, 5, 4, 4, 3),
        "is_featured": True,
        "attractions": [
            ("Tegallalang Rice Terraces", "Nature & Scenic", "Stepped emerald paddies with hillside swings and irrigation subak trails.", -8.4312, 115.2793, 8.0, 120, 4.6),
            ("Uluwatu Cliff Temple", "Cultural & Coastal", "Sea-cliff temple overlooking Indian Ocean swells with sunset Kecak performances.", -8.8291, 115.0849, 12.0, 120, 4.8),
            ("Sacred Monkey Forest Sanctuary", "Nature & Heritage", "Mossy banyan forest paths and ancient temple courtyards in Ubud.", -8.5194, 115.2606, 7.0, 90, 4.5),
        ],
        "hotels": [
            ("Alila Ubud Hills", "luxury", "Infinity pool suspended above the Ayung River valley rainforest.", "Payangan, Ubud", -8.4581, 115.2435, 260.0, 4.8, ["Infinity Pool", "Spa", "Shuttle"]),
            ("Ubud Village Terrace", "midrange", "Walkable boutique courtyard hotel surrounded by cafes and galleries.", "Central Ubud", -8.5082, 115.2633, 95.0, 4.5, ["Pool", "Breakfast", "Wi-Fi"]),
            ("Karsa Bamboo Eco Stay", "budget", "Quiet countryside bungalows along the Campuhan Ridge trail.", "Campuhan, Ubud", -8.4974, 115.2528, 45.0, 4.6, ["Garden", "Breakfast", "Wi-Fi"]),
        ],
        "restaurants": [
            ("Locavore NXT", "Contemporary Indonesian", "fine_dining", "Ingredient-driven tasting menu spotlighting regional Indonesian produce.", "Ubud, Gianyar", -8.5091, 115.2651, 75.0, 4.8),
            ("Warung Biah Biah", "Traditional Balinese", "budget", "Casual open-air eatery serving nasi campur, satay, and fresh juices.", "Jalan Goutama, Ubud", -8.5085, 115.2640, 10.0, 4.6),
            ("Single Fin Cliffside", "Coastal Grill", "moderate", "Oceanfront terrace overlooking Uluwatu surf breaks at sunset.", "Pecatu, Uluwatu", -8.8147, 115.0884, 28.0, 4.5),
        ],
    },
    {
        "name": "Rome",
        "slug": "rome",
        "country": "Italy",
        "region": "Lazio",
        "short_tagline": "Monumental classical ruins, Renaissance art, and trattoria evenings",
        "description": "Rome is an open-air museum of imperial forums, baroque piazzas, world-class art collections, and neighborhood pasta kitchens.",
        "image_url": "https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1200&q=80",
        "gallery_urls": [
            "https://images.unsplash.com/photo-1529260830199-42c24126f198?auto=format&fit=crop&w=1000&q=80",
        ],
        "categories": ["cultural-heritage", "food-culinary", "city-shopping"],
        "interests_tags": ["history", "architecture", "art", "food", "culture", "walking"],
        "best_time_to_visit": "April–June & September–October (seasonal estimate)",
        "estimated_daily_budget": 190.00,
        "currency": "USD",
        "latitude": 41.9028,
        "longitude": 12.4964,
        "popularity_score": 95.0,
        "travel_tips": [
            "Reserve timed-entry slots for the Colosseum and Vatican Museums weeks in advance.",
            "Explore Trastevere on foot after dusk for authentic Roman trattorias.",
        ],
        "ideal_for": ["couple", "family", "solo"],
        "scores": (2, 2, 5, 1, 5, 5, 4),
        "is_featured": True,
        "attractions": [
            ("Colosseum & Roman Forum", "Historical Monument", "Iconic Flavian amphitheatre and archaeological heart of ancient Rome.", 41.8902, 12.4922, 22.0, 180, 4.9),
            ("Vatican Museums & Sistine Chapel", "Art & Heritage", "Vast papal galleries culminating in Michelangelo's ceiling frescoes.", 41.9065, 12.4536, 25.0, 210, 4.8),
            ("Pantheon & Piazza Navona", "Architecture", "Best-preserved Roman dome and lively baroque fountain square.", 41.8986, 12.4769, 6.0, 90, 4.8),
        ],
        "hotels": [
            ("Hotel Artemide", "midrange", "Elegant historic-center stay along Via Nazionale with rooftop terrace.", "Via Nazionale, Rome", 41.9012, 12.4917, 210.0, 4.7, ["Breakfast", "Rooftop", "Spa"]),
            ("Chapter Roma", "boutique", "Contemporary design hotel tucked between Campo de' Fiori and Jewish Ghetto.", "Regola, Rome", 41.8936, 12.4754, 245.0, 4.6, ["Bar", "Wi-Fi", "Concierge"]),
            ("The RomeHello", "budget", "Modern social hostel and private rooms near Termini Station.", "Via Torino, Rome", 41.9025, 12.4958, 72.0, 4.5, ["Wi-Fi", "Cafe", "Courtyard"]),
        ],
        "restaurants": [
            ("Da Enzo al 29", "Roman Trattoria", "moderate", "Classic cacio e pepe, carbonara, and fried artichokes in Trastevere.", "Trastevere, Rome", 41.8881, 12.4777, 32.0, 4.8),
            ("Roscioli Salumeria", "Deli & Wine Bar", "upscale", "Artisanal cheeses, cured meats, and classic Roman pasta plates.", "Via dei Giubbonari, Rome", 41.8944, 12.4743, 55.0, 4.7),
            ("Supplizio", "Street Food", "budget", "Crisp handmade suppli rice balls and Roman quick bites.", "Via dei Banchi Vecchi, Rome", 41.8982, 12.4675, 14.0, 4.6),
        ],
    },
    {
        "name": "Interlaken & Jungfrau",
        "slug": "interlaken-jungfrau",
        "country": "Switzerland",
        "region": "Bernese Oberland",
        "short_tagline": "Glacier-fed lakes, alpine cogwheel trains, and high-altitude trails",
        "description": "Framed between Lake Thun and Lake Brienz beneath snow-capped peaks, Interlaken is Switzerland's gateway to scenic rail and alpine adventure.",
        "image_url": "https://images.unsplash.com/photo-1527668752968-14dc70a27c95?auto=format&fit=crop&w=1200&q=80",
        "gallery_urls": [
            "https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=1000&q=80",
        ],
        "categories": ["mountains-adventure", "nature-wildlife"],
        "interests_tags": ["mountains", "adventure", "hiking", "scenic trains", "lakes", "nature"],
        "best_time_to_visit": "June–September (hiking) & December–March (snow sports) (estimate)",
        "estimated_daily_budget": 270.00,
        "currency": "USD",
        "latitude": 46.6863,
        "longitude": 7.8632,
        "popularity_score": 91.0,
        "travel_tips": [
            "Check mountain webcams before purchasing Jungfraujoch rail tickets.",
            "A Swiss Half Fare Card often pays off within two alpine excursions.",
        ],
        "ideal_for": ["couple", "adventure", "family"],
        "scores": (5, 5, 2, 1, 2, 3, 2),
        "is_featured": True,
        "attractions": [
            ("Lauterbrunnen Valley", "Nature & Waterfalls", "Glacial U-shaped valley famed for 72 cascading cliffside waterfalls.", 46.5935, 7.9091, 0.0, 180, 4.9),
            ("Harder Kulm Viewpoint", "Alpine Panorama", "Funicular summit overlooking Interlaken and the Eiger-Monch-Jungfrau trio.", 46.6976, 7.8520, 42.0, 120, 4.7),
            ("Grindelwald First Cliff Walk", "Adventure & Hiking", "High-alpine suspension walkway and trail to Bachalpsee Lake.", 46.6606, 8.0539, 75.0, 210, 4.8),
        ],
        "hotels": [
            ("Victoria-Jungfrau Grand Hotel", "luxury", "Belle Epoque alpine resort with spa and direct mountain views.", "Hoheweg, Interlaken", 46.6873, 7.8576, 480.0, 4.9, ["Spa", "Pool", "Mountain View"]),
            ("Hotel Krebs Interlaken", "midrange", "Classic Swiss hospitality steps from Interlaken West station.", "Bahnhofstrasse, Interlaken", 46.6857, 7.8518, 225.0, 4.5, ["Breakfast", "Wi-Fi", "Terrace"]),
            ("Balmers Hostel", "budget", "Historic Swiss chalet-style hostel favored by hikers and paragliders.", "Matten bei Interlaken", 46.6788, 7.8617, 68.0, 4.4, ["Kitchen", "Lockers", "Garden"]),
        ],
        "restaurants": [
            ("Husi Bierhaus", "Swiss & Alpine", "moderate", "Hearty rosti, fondue, and craft brews in a warm wood dining room.", "Central Interlaken", 46.6865, 7.8555, 38.0, 4.5),
            ("Airtime Cafe", "Bakery & Cafe", "budget", "Fresh pastries, sandwiches, and mountain picnic lunches.", "Lauterbrunnen", 46.5948, 7.9078, 18.0, 4.6),
        ],
    },
    {
        "name": "Santorini",
        "slug": "santorini",
        "country": "Greece",
        "region": "Cyclades",
        "short_tagline": "Caldera cliffside villages, volcanic beaches, and Aegean sunsets",
        "description": "Santorini captivates visitors with whitewashed Cycladic architecture perched above a flooded volcanic caldera and coastal vineyards.",
        "image_url": "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1200&q=80",
        "gallery_urls": [],
        "categories": ["beaches-islands", "cultural-heritage", "food-culinary"],
        "interests_tags": ["beaches", "islands", "romance", "sunsets", "wine", "photography"],
        "best_time_to_visit": "May–June & September–October (seasonal estimate)",
        "estimated_daily_budget": 230.00,
        "currency": "USD",
        "latitude": 36.3932,
        "longitude": 25.4615,
        "popularity_score": 92.0,
        "travel_tips": [
            "Walk the scenic Fira-to-Oia caldera ridge trail in the morning.",
            "Stay in Imerovigli for caldera views with quieter evenings than Oia.",
        ],
        "ideal_for": ["couple", "solo"],
        "scores": (2, 4, 4, 5, 4, 4, 3),
        "is_featured": True,
        "attractions": [
            ("Fira to Oia Caldera Trail", "Scenic Walk", "Spectacular 10km cliffside footpath linking whitewashed villages.", 36.4326, 25.4242, 0.0, 180, 4.9),
            ("Akrotiri Archaeological Site", "Historical Site", "Preserved Bronze Age Minoan settlement beneath volcanic ash.", 36.3516, 25.4034, 14.0, 90, 4.7),
            ("Red Beach & Perissa Coast", "Beach", "Distinctive volcanic cliffs and black-sand Aegean swimming coves.", 36.3484, 25.3948, 0.0, 150, 4.5),
        ],
        "hotels": [
            ("Andronis Luxury Suites", "luxury", "Carved cliffside suites with private plunge pools in Oia.", "Oia, Santorini", 36.4618, 25.3753, 520.0, 4.9, ["Plunge Pool", "Caldera View", "Breakfast"]),
            ("Astro Palace Suites", "midrange", "Cycladic rooms with pool just outside Fira center.", "Fira, Santorini", 36.4167, 25.4369, 195.0, 4.6, ["Pool", "Spa", "Wi-Fi"]),
        ],
        "restaurants": [
            ("Ammoudi Fish Tavern", "Greek Seafood", "upscale", "Waterfront grilled catch below the cliffs of Oia.", "Ammoudi Bay, Oia", 36.4601, 25.3702, 52.0, 4.7),
            ("Lucky's Souvlaki", "Greek Casual", "budget", "Quick, beloved gyros and grilled skewers in Fira.", "Fira Square, Santorini", 36.4189, 25.4317, 12.0, 4.7),
        ],
    },
    {
        "name": "Bangkok",
        "slug": "bangkok",
        "country": "Thailand",
        "region": "Central Thailand",
        "short_tagline": "Gilded river temples, night street-food markets, and rooftop energy",
        "description": "Bangkok is Southeast Asia's dynamic crossroads of ornate riverside shrines, floating markets, Michelin-recognized street stalls, and mega-malls.",
        "image_url": "https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=1200&q=80",
        "gallery_urls": [],
        "categories": ["food-culinary", "city-shopping", "cultural-heritage"],
        "interests_tags": ["food", "shopping", "culture", "nightlife", "temples", "budget-friendly"],
        "best_time_to_visit": "November–February cooler dry season (seasonal estimate)",
        "estimated_daily_budget": 80.00,
        "currency": "USD",
        "latitude": 13.7563,
        "longitude": 100.5018,
        "popularity_score": 90.0,
        "travel_tips": [
            "Use Chao Phraya express boats and BTS Skytrain to bypass traffic.",
            "Dress modestly with covered shoulders and knees for Grand Palace entry.",
        ],
        "ideal_for": ["solo", "group", "couple"],
        "scores": (3, 2, 4, 1, 5, 5, 5),
        "is_featured": True,
        "attractions": [
            ("Grand Palace & Wat Phra Kaew", "Historical Complex", "Dazzling royal ceremonial complex housing the Emerald Buddha.", 13.7500, 100.4913, 15.0, 150, 4.8),
            ("Wat Arun (Temple of Dawn)", "Cultural Landmark", "Porcelain-inlaid riverside spire glowing at golden hour.", 13.7437, 100.4889, 6.0, 90, 4.8),
            ("Chatuchak Weekend Market", "Shopping & Food", "Expansive open-air market for crafts, vintage fashion, and snacks.", 13.7999, 100.5508, 0.0, 180, 4.6),
        ],
        "hotels": [
            ("Sala Rattanakosin", "boutique", "Intimate riverfront rooms directly facing illuminated Wat Arun.", "Phra Nakhon, Bangkok", 13.7445, 100.4912, 165.0, 4.7, ["River View", "Rooftop Bar", "Wi-Fi"]),
            ("ibis Styles Silom", "midrange", "Smart modern rooms close to BTS Chong Nonsi and street food.", "Silom, Bangkok", 13.7263, 100.5284, 72.0, 4.4, ["Pool", "Gym", "Wi-Fi"]),
        ],
        "restaurants": [
            ("Thipsamai Pad Thai", "Thai Classic", "budget", "Famous wok-fired pad thai wrapped in thin egg crepe.", "Maha Chai Rd, Bangkok", 13.7528, 100.5048, 11.0, 4.6),
            ("Err Urban Rustic Thai", "Regional Thai", "moderate", "Craft charcoal-grilled dishes and regional curries near the river.", "Tha Tien, Bangkok", 13.7441, 100.4918, 28.0, 4.7),
        ],
    },
    {
        "name": "Paris",
        "slug": "paris",
        "country": "France",
        "region": "Ile-de-France",
        "short_tagline": "Boulevard cafes, world museums, and Seine riverfront architecture",
        "description": "Paris blends iconic monuments, neighborhood bakeries, haute couture boutiques, and rich museum collections in walkable arrondissements.",
        "image_url": "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=80",
        "gallery_urls": [],
        "categories": ["cultural-heritage", "food-culinary", "city-shopping"],
        "interests_tags": ["art", "culture", "food", "shopping", "history", "romance"],
        "best_time_to_visit": "April–June & September–October (seasonal estimate)",
        "estimated_daily_budget": 220.00,
        "currency": "USD",
        "latitude": 48.8566,
        "longitude": 2.3522,
        "popularity_score": 95.0,
        "travel_tips": [
            "Book Louvre and Eiffel Tower summit tickets online early.",
            "Stroll Le Marais and Canal Saint-Martin for independent shops and cafes.",
        ],
        "ideal_for": ["couple", "solo", "family"],
        "scores": (1, 2, 5, 1, 5, 5, 5),
        "is_featured": False,
        "attractions": [
            ("Louvre Museum", "Art Museum", "World's largest art museum spanning antiquities to Renaissance masterpieces.", 48.8606, 2.3376, 24.0, 210, 4.9),
            ("Eiffel Tower & Champ de Mars", "Iconic Landmark", "Wrought-iron Paris icon offering sweeping Seine panoramas.", 48.8584, 2.2945, 32.0, 120, 4.8),
            ("Musee d'Orsay", "Art Museum", "Beaux-Arts railway station showcasing Monet, Van Gogh, and Degas.", 48.8600, 2.3266, 18.0, 150, 4.9),
        ],
        "hotels": [
            ("Hotel Le Six", "boutique", "Charming Left Bank boutique hotel near Luxembourg Gardens.", "6th Arr., Paris", 48.8447, 2.3282, 260.0, 4.7, ["Spa", "Breakfast", "Wi-Fi"]),
            ("Generator Paris", "budget", "Stylish rooms and rooftop terrace near Canal Saint-Martin.", "10th Arr., Paris", 48.8772, 2.3693, 78.0, 4.3, ["Rooftop", "Cafe", "Wi-Fi"]),
        ],
        "restaurants": [
            ("L'As du Fallafel", "Middle Eastern Casual", "budget", "Cult Marais street favorite for crisp falafel pita sandwiches.", "Le Marais, Paris", 48.8574, 2.3591, 14.0, 4.6),
            ("Bistro Paul Bert", "French Bistro", "upscale", "Classic steak frites and traditional bistro fare in the 11th.", "11th Arr., Paris", 48.8520, 2.3849, 55.0, 4.7),
        ],
    },
    {
        "name": "Banff National Park",
        "slug": "banff",
        "country": "Canada",
        "region": "Alberta Rockies",
        "short_tagline": "Turquoise glacial lakes, pine-clad peaks, and wildlife drives",
        "description": "Banff showcases dramatic Canadian Rockies scenery with mirror-like lakes, Icefields Parkway viewpoints, and well-marked alpine trails.",
        "image_url": "https://images.unsplash.com/photo-1503614472-8c93d56e92ce?auto=format&fit=crop&w=1200&q=80",
        "gallery_urls": [],
        "categories": ["mountains-adventure", "nature-wildlife"],
        "interests_tags": ["nature", "mountains", "hiking", "lakes", "wildlife", "photography"],
        "best_time_to_visit": "June–September (lakes thawed) & Dec–Mar (skiing) (estimate)",
        "estimated_daily_budget": 210.00,
        "currency": "USD",
        "latitude": 51.1784,
        "longitude": -115.5708,
        "popularity_score": 89.0,
        "travel_tips": [
            "Reserve Parks Canada shuttle passes in advance for Moraine Lake access.",
            "Pack layered windproof clothing even during summer afternoons.",
        ],
        "ideal_for": ["family", "couple", "group"],
        "scores": (5, 5, 1, 1, 2, 3, 2),
        "is_featured": False,
        "attractions": [
            ("Lake Louise & Plain of Six Glaciers", "Glacial Lake & Hike", "Turquoise alpine lake framed by Victoria Glacier.", 51.4167, -116.2167, 10.0, 180, 4.9),
            ("Moraine Lake Rockpile", "Scenic Viewpoint", "Postcard viewpoint of Ten Peaks above vivid blue water.", 51.3217, -116.1860, 10.0, 120, 4.9),
            ("Banff Gondola (Sulphur Mountain)", "Mountain Summit", "Boardwalk ridge overlooking Bow Valley and six mountain ranges.", 51.1486, -115.5567, 52.0, 120, 4.7),
        ],
        "hotels": [
            ("Moose Hotel & Suites", "midrange", "Timber-stone mountain lodge steps from downtown Banff.", "Banff Ave, Banff", 51.1815, -115.5681, 235.0, 4.7, ["Rooftop Hot Pools", "Spa", "Wi-Fi"]),
            ("HI Banff Alpine Centre", "budget", "Forest-set hostel cabins and dorms with mountain kitchen access.", "Tunnel Mountain Rd, Banff", 51.1835, -115.5553, 62.0, 4.5, ["Kitchen", "Cafe", "Transit Pass"]),
        ],
        "restaurants": [
            ("Park Distillery", "Canadian Grill", "moderate", "Campfire-inspired plates and house spirits in Banff town.", "Banff Avenue", 51.1764, -115.5705, 34.0, 4.6),
            ("Wild Flour Bakery", "Bakery & Cafe", "budget", "Artisanal sourdough, breakfast wraps, and espresso before hikes.", "Bear Street, Banff", 51.1772, -115.5720, 15.0, 4.7),
        ],
    },
    {
        "name": "Jaipur",
        "slug": "jaipur",
        "country": "India",
        "region": "Rajasthan",
        "short_tagline": "Sandstone hill forts, ornate palaces, and vibrant artisan bazaars",
        "description": "India's Pink City celebrates Rajput architecture, astronomical heritage, Rajasthani thalis, and colorful textile and gemstone markets.",
        "image_url": "https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1200&q=80",
        "gallery_urls": [],
        "categories": ["cultural-heritage", "city-shopping", "food-culinary"],
        "interests_tags": ["history", "palaces", "shopping", "culture", "food", "budget-friendly"],
        "best_time_to_visit": "October–March pleasant winter weather (seasonal estimate)",
        "estimated_daily_budget": 65.00,
        "currency": "USD",
        "latitude": 26.9124,
        "longitude": 75.7873,
        "popularity_score": 88.0,
        "travel_tips": [
            "Hire a certified local guide at Amer Fort for historical context.",
            "Explore Johari and Bapu Bazaars in late afternoon for block-printed textiles.",
        ],
        "ideal_for": ["couple", "family", "solo", "group"],
        "scores": (2, 2, 5, 1, 5, 5, 5),
        "is_featured": False,
        "attractions": [
            ("Amer Fort", "Hilltop Fortress", "Sprawling sandstone and marble citadel with mirror-inlaid Sheesh Mahal.", 26.9855, 75.8513, 8.0, 150, 4.8),
            ("Hawa Mahal (Palace of Winds)", "Architectural Landmark", "Honeycomb 953-window facade designed to channel cool breezes.", 26.9239, 75.8267, 4.0, 60, 4.7),
            ("City Palace & Jantar Mantar", "Royal Heritage", "Courtyard museums beside the 18th-century astronomical observatory.", 26.9258, 75.8237, 10.0, 150, 4.7),
        ],
        "hotels": [
            ("Rambagh Heritage Haveli", "luxury", "Mughal-garden luxury property with ornate Rajasthani hospitality.", "Bhawani Singh Rd, Jaipur", 26.8982, 75.8081, 290.0, 4.9, ["Pool", "Garden", "Spa"]),
            ("Pearl Palace Heritage", "boutique", "Artfully decorated heritage rooms in a quiet residential neighborhood.", "Hathroi Fort, Jaipur", 26.9163, 75.7966, 68.0, 4.7, ["Rooftop Dining", "Wi-Fi", "Heritage Decor"]),
        ],
        "restaurants": [
            ("Suvarna Mahal", "Royal Rajasthani", "upscale", "Regal dining hall serving traditional regional curries and thalis.", "Rambagh, Jaipur", 26.8985, 75.8082, 48.0, 4.8),
            ("Lassiwala & Rawat Mishtan", "Rajasthani Street Food", "budget", "Classic kachori pastries and earthen-cup lassi stops.", "MI Road & Sindhi Camp", 26.9175, 75.8012, 7.0, 4.6),
        ],
    },
    {
        "name": "Maldives (South Male Atoll)",
        "slug": "maldives",
        "country": "Maldives",
        "region": "Indian Ocean",
        "short_tagline": "Crystal coral lagoons, overwater villas, and reef snorkeling",
        "description": "Scattered turquoise atolls offer serene white-sand islets, thriving house reefs, and unhurried oceanfront relaxation.",
        "image_url": "https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=1200&q=80",
        "gallery_urls": [],
        "categories": ["beaches-islands", "nature-wildlife"],
        "interests_tags": ["beaches", "snorkeling", "diving", "luxury", "relaxation", "islands"],
        "best_time_to_visit": "November–April dry northeast monsoon (seasonal estimate)",
        "estimated_daily_budget": 320.00,
        "currency": "USD",
        "latitude": 3.9436,
        "longitude": 73.4931,
        "popularity_score": 91.0,
        "travel_tips": [
            "Consider local guesthouse islands like Maafushi for budget-conscious reef stays.",
            "Confirm speedboat or seaplane transfer schedules before booking flights.",
        ],
        "ideal_for": ["couple", "family"],
        "scores": (3, 4, 1, 5, 2, 3, 1),
        "is_featured": False,
        "attractions": [
            ("Bioluminescent Lagoon & House Reef", "Marine Snorkeling", "Shallow coral gardens teeming with parrotfish and sea turtles.", 3.9410, 73.4950, 35.0, 120, 4.9),
            ("Sandbank Excursion", "Island Hopping", "Pristine tidal sandbar surrounded by waist-deep turquoise water.", 3.9550, 73.5100, 55.0, 180, 4.8),
        ],
        "hotels": [
            ("Velassaru Lagoon Resort", "luxury", "Overwater and beachfront villas a quick speedboat ride from Male.", "South Male Atoll", 4.1220, 73.4370, 460.0, 4.8, ["Private Beach", "Dive Center", "Spa"]),
            ("Arena Beach Maafushi", "midrange", "Accessible local-island beachfront rooms with excursion desk.", "Maafushi Island", 3.9430, 73.4910, 115.0, 4.4, ["Beachfront", "Breakfast", "Snorkel Tours"]),
        ],
        "restaurants": [
            ("Sand Grill Oceanfront", "Seafood & Maldivian", "upscale", "Fresh reef fish grilled beside the shoreline.", "South Male Atoll", 4.1225, 73.4372, 65.0, 4.7),
            ("Hot Bite Maafushi", "Maldivian Casual", "budget", "Local curries, mas huni breakfast, and grilled tuna wraps.", "Maafushi", 3.9434, 73.4905, 14.0, 4.5),
        ],
    },
    {
        "name": "Barcelona",
        "slug": "barcelona",
        "country": "Spain",
        "region": "Catalonia",
        "short_tagline": "Gaudi modernism, Mediterranean beaches, and lively tapas bars",
        "description": "Barcelona pairs whimsical modernist architecture and Gothic alleys with city beaches, football culture, and late-evening Catalan tapas.",
        "image_url": "https://images.unsplash.com/photo-1583422409516-2895a77efded?auto=format&fit=crop&w=1200&q=80",
        "gallery_urls": [],
        "categories": ["cultural-heritage", "beaches-islands", "food-culinary", "city-shopping"],
        "interests_tags": ["architecture", "beaches", "food", "art", "nightlife", "shopping"],
        "best_time_to_visit": "May–June & September–October (seasonal estimate)",
        "estimated_daily_budget": 175.00,
        "currency": "USD",
        "latitude": 41.3874,
        "longitude": 2.1686,
        "popularity_score": 93.0,
        "travel_tips": [
            "Reserve Sagrada Familia and Park Guell timed tickets days ahead.",
            "Explore El Born and Gracia neighborhoods for local vermouth bars.",
        ],
        "ideal_for": ["couple", "group", "solo", "family"],
        "scores": (2, 3, 4, 4, 5, 5, 4),
        "is_featured": False,
        "attractions": [
            ("Basilica de la Sagrada Familia", "Architecture", "Gaudi's soaring unfinished masterpiece flooded with stained-glass light.", 41.4036, 2.1744, 28.0, 120, 4.9),
            ("Park Guell", "Park & Architecture", "Mosaic terraces and gardens overlooking Barcelona's skyline and sea.", 41.4145, 2.1527, 12.0, 105, 4.7),
            ("Gothic Quarter & La Boqueria", "Historic District", "Medieval stone lanes and vibrant covered food market.", 41.3818, 2.1719, 15.0, 120, 4.7),
        ],
        "hotels": [
            ("Hotel Pulitzer Barcelona", "boutique", "Vibrant design hotel with leafy rooftop terrace near Plaza Catalunya.", "Eixample, Barcelona", 41.3863, 2.1679, 205.0, 4.6, ["Rooftop", "Breakfast", "Wi-Fi"]),
            ("Casa Gracia", "budget", "Stylish private rooms and social spaces along Passeig de Gracia.", "Gracia, Barcelona", 41.3976, 2.1587, 82.0, 4.5, ["Terrace", "Cafe", "Wi-Fi"]),
        ],
        "restaurants": [
            ("El Xampanyet", "Catalan Tapas", "moderate", "Historic tiled tapas bar serving anchovies, cava, and jamon.", "El Born, Barcelona", 41.3845, 2.1816, 28.0, 4.7),
            ("La Cova Fumada", "Seafood Tapas", "budget", "Barceloneta classic famous for spicy bomba potato croquettes.", "Barceloneta, Barcelona", 41.3792, 2.1892, 20.0, 4.7),
        ],
    },
    {
        "name": "Queenstown",
        "slug": "queenstown",
        "country": "New Zealand",
        "region": "Otago",
        "short_tagline": "Southern Alps fjords, Lake Wakatipu, and adventure sports capital",
        "description": "Set along shimmering Lake Wakatipu beneath the Remarkables range, Queenstown combines dramatic South Island scenery with adrenaline and wine.",
        "image_url": "https://images.unsplash.com/photo-1507699622108-4be3abd695ad?auto=format&fit=crop&w=1200&q=80",
        "gallery_urls": [],
        "categories": ["mountains-adventure", "nature-wildlife"],
        "interests_tags": ["adventure", "mountains", "nature", "hiking", "lakes", "road-trip"],
        "best_time_to_visit": "December–March (summer) & June–August (ski) (estimate)",
        "estimated_daily_budget": 195.00,
        "currency": "USD",
        "latitude": -45.0312,
        "longitude": 168.6626,
        "popularity_score": 87.0,
        "travel_tips": [
            "Allow a full day for the scenic drive or coach tour to Milford Sound.",
            "Pre-book adventure slots like jet boating or Skyline luge in peak summer.",
        ],
        "ideal_for": ["solo", "group", "couple"],
        "scores": (5, 5, 1, 2, 2, 4, 2),
        "is_featured": False,
        "attractions": [
            ("Skyline Gondola & Bob's Peak", "Panorama & Adventure", "Steep gondola ascent with luge tracks above Lake Wakatipu.", -45.0268, 168.6531, 45.0, 120, 4.8),
            ("Milford Sound Day Excursion", "Fjord & Wildlife", "Towering waterfall-draped cliffs and fjord cruises in Fiordland.", -44.6716, 167.9256, 110.0, 360, 4.9),
            ("Queenstown Gardens Trail", "Lakefront Walk", "Botanical peninsula path with Remarkables mountain views.", -45.0355, 168.6601, 0.0, 75, 4.7),
        ],
        "hotels": [
            ("Eichardt's Private Hotel", "luxury", "Historic lakeside suites right on Queenstown's waterfront promenade.", "Marine Parade, Queenstown", -45.0326, 168.6606, 420.0, 4.9, ["Lake View", "Bar", "Concierge"]),
            ("Nomads Queenstown", "budget", "Central alpine lodge with sauna and mountain-view lounge.", "Church St, Queenstown", -45.0319, 168.6615, 65.0, 4.4, ["Kitchen", "Sauna", "Wi-Fi"]),
        ],
        "restaurants": [
            ("Fergburger", "Gourmet Burgers", "budget", "Iconic Queenstown burger bakery open late for hikers.", "Shotover St, Queenstown", -45.0316, 168.6596, 16.0, 4.7),
            ("Rata Dining", "New Zealand Contemporary", "upscale", "Southern produce, lamb, and Central Otago wines in a courtyard.", "Ballarat St, Queenstown", -45.0311, 168.6623, 62.0, 4.8),
        ],
    },
]


class Command(BaseCommand):
    help = "Seeds curated destinations, attractions, hotels, restaurants, and demo rating data."

    @transaction.atomic
    def handle(self, *args, **options):
        cat_map = {}
        for name, slug, desc, icon in CATEGORIES:
            cat, _ = DestinationCategory.objects.update_or_create(
                slug=slug,
                defaults={"name": name, "description": desc, "icon_name": icon},
            )
            cat_map[slug] = cat

        dest_map = {}
        for item in DESTINATIONS:
            adv, nat, hist, beach, cult, food, shop = item["scores"]
            dest, _ = Destination.objects.update_or_create(
                slug=item["slug"],
                defaults={
                    "name": item["name"],
                    "country": item["country"],
                    "region": item["region"],
                    "short_tagline": item["short_tagline"],
                    "description": item["description"],
                    "image_url": item["image_url"],
                    "gallery_urls": item["gallery_urls"],
                    "interests_tags": item["interests_tags"],
                    "best_time_to_visit": item["best_time_to_visit"],
                    "is_verified_info": False,
                    "data_source": "curated_seed",
                    "estimated_daily_budget": item["estimated_daily_budget"],
                    "currency": item["currency"],
                    "latitude": item["latitude"],
                    "longitude": item["longitude"],
                    "popularity_score": item["popularity_score"],
                    "travel_tips": item["travel_tips"],
                    "ideal_for": item["ideal_for"],
                    "adventure_level": adv,
                    "nature_level": nat,
                    "historical_level": hist,
                    "beach_level": beach,
                    "cultural_level": cult,
                    "food_level": food,
                    "shopping_level": shop,
                    "is_featured": item["is_featured"],
                    "is_active": True,
                },
            )
            dest.categories.set([cat_map[c] for c in item["categories"]])
            dest_map[item["slug"]] = dest

            for name, cat_name, desc, lat, lon, cost, dur, rating in item["attractions"]:
                Attraction.objects.update_or_create(
                    destination=dest,
                    name=name,
                    defaults={
                        "category": cat_name,
                        "description": desc,
                        "latitude": lat,
                        "longitude": lon,
                        "estimated_cost": cost,
                        "currency": item["currency"],
                        "suggested_duration_minutes": dur,
                        "rating": rating,
                        "is_verified": False,
                        "source": "curated_seed",
                        "image_url": item["image_url"],
                    },
                )

            for name, tier, desc, addr, lat, lon, price, rating, amenities in item["hotels"]:
                Hotel.objects.update_or_create(
                    destination=dest,
                    name=name,
                    defaults={
                        "category": tier,
                        "description": desc,
                        "address": addr,
                        "latitude": lat,
                        "longitude": lon,
                        "price_per_night": price,
                        "currency": item["currency"],
                        "rating": rating,
                        "amenities": amenities,
                        "source": "curated_seed",
                        "image_url": item["image_url"],
                    },
                )

            for name, cuisine, price_lvl, desc, addr, lat, lon, avg_cost, rating in item["restaurants"]:
                Restaurant.objects.update_or_create(
                    destination=dest,
                    name=name,
                    defaults={
                        "cuisine_type": cuisine,
                        "price_level": price_lvl,
                        "description": desc,
                        "address": addr,
                        "latitude": lat,
                        "longitude": lon,
                        "average_cost": avg_cost,
                        "currency": item["currency"],
                        "rating": rating,
                        "source": "curated_seed",
                        "image_url": item["image_url"],
                    },
                )

        # Seed demo users and collaborative rating matrix for recommendation evaluation
        demo_profiles = [
            ("maya@demo.voyageai.local", "maya_travels", "Maya Lin", False, {"cultural_score": 5, "food_score": 5, "historical_score": 4}, [("kyoto", 5), ("rome", 5), ("bangkok", 4), ("paris", 5)]),
            ("liam@demo.voyageai.local", "liam_alpine", "Liam Carter", False, {"adventure_score": 5, "nature_score": 5, "beach_score": 2}, [("interlaken-jungfrau", 5), ("banff", 5), ("queenstown", 5), ("bali", 4)]),
            ("sofia@demo.voyageai.local", "sofia_coast", "Sofia Rossi", False, {"beach_score": 5, "food_score": 4, "cultural_score": 4}, [("santorini", 5), ("bali", 5), ("maldives", 5), ("barcelona", 4)]),
            ("arjun@demo.voyageai.local", "arjun_explorer", "Arjun Mehta", False, {"historical_score": 5, "cultural_score": 5, "shopping_score": 4}, [("jaipur", 5), ("kyoto", 5), ("rome", 4), ("bangkok", 4)]),
            ("admin@demo.voyageai.local", "voyage_admin", "Platform Admin", True, {"cultural_score": 4, "nature_score": 4, "food_score": 4}, [("kyoto", 5), ("banff", 4)]),
        ]

        for email, username, full_name, is_staff, pref_kwargs, ratings in demo_profiles:
            user, created = User.objects.get_or_create(
                email=email,
                defaults={
                    "username": username,
                    "is_staff": is_staff,
                    "is_superuser": is_staff,
                    "is_email_verified": True,
                },
            )
            if created:
                user.set_password("DemoPass123!")
                user.save()
            UserProfile.objects.get_or_create(
                user=user,
                defaults={"full_name": full_name, "onboarding_completed": True},
            )
            TravelPreference.objects.update_or_create(user=user, defaults=pref_kwargs)

            for slug, score in ratings:
                dest = dest_map.get(slug)
                if dest:
                    r_obj, _ = DestinationRating.objects.update_or_create(
                        user=user, destination=dest, defaults={"score": score}
                    )
                    DestinationReview.objects.get_or_create(
                        user=user,
                        destination=dest,
                        defaults={
                            "rating": r_obj,
                            "title": f"Memorable {dest.name} experience",
                            "comment": f"Seeded demonstration review for {dest.name}. Highlights matched personal travel preferences.",
                            "is_approved": True,
                        },
                    )

        # Recalculate destination rating aggregates
        for dest in Destination.objects.all():
            qs = dest.ratings.all()
            count = qs.count()
            avg = round(sum(r.score for r in qs) / count, 2) if count else 0.0
            dest.rating_count = count
            dest.average_rating = avg
            dest.save(update_fields=["rating_count", "average_rating"])

        self.stdout.write(self.style.SUCCESS(f"Seeded {Destination.objects.count()} destinations and demo rating interactions."))
