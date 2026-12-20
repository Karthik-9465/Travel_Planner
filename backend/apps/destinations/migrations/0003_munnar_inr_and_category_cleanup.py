from django.db import migrations


def normalize_munnar_currency_and_category(apps, schema_editor):
    Attraction = apps.get_model("destinations", "Attraction")
    Destination = apps.get_model("destinations", "Destination")
    DestinationCategory = apps.get_model("destinations", "DestinationCategory")

    # 1. Update Munnar Tea Museum (ID 1) currency USD -> INR (preserve 149.81)
    Attraction.objects.filter(
        id=1,
        name="Munnar Tea Museum",
        destination__slug="munnar",
        currency="USD",
    ).update(currency="INR")

    # 2. Update Eravikulam National Park (ID 2) currency USD -> INR (preserve 0.00)
    Attraction.objects.filter(
        id=2,
        name="Eravikulam National Park",
        destination__slug="munnar",
        currency="USD",
    ).update(currency="INR")

    # 3. Reassign Munnar from legacy Nature (slug='nature') to Nature & Wildlife (slug='nature-wildlife').
    # Retain the legacy Nature category row safely without deleting it.
    munnar = Destination.objects.filter(slug="munnar").first()
    if munnar is not None:
        nature_cat = DestinationCategory.objects.filter(slug="nature").first()
        nature_wildlife_cat = DestinationCategory.objects.filter(slug="nature-wildlife").first()
        if nature_wildlife_cat is not None:
            munnar.categories.add(nature_wildlife_cat)
        if nature_cat is not None:
            munnar.categories.remove(nature_cat)


def reverse_munnar_currency_and_category(apps, schema_editor):
    Attraction = apps.get_model("destinations", "Attraction")
    Destination = apps.get_model("destinations", "Destination")
    DestinationCategory = apps.get_model("destinations", "DestinationCategory")

    Attraction.objects.filter(
        id=1,
        name="Munnar Tea Museum",
        destination__slug="munnar",
        currency="INR",
    ).update(currency="USD")

    Attraction.objects.filter(
        id=2,
        name="Eravikulam National Park",
        destination__slug="munnar",
        currency="INR",
    ).update(currency="USD")

    munnar = Destination.objects.filter(slug="munnar").first()
    if munnar is not None:
        nature_cat = DestinationCategory.objects.filter(slug="nature").first()
        nature_wildlife_cat = DestinationCategory.objects.filter(slug="nature-wildlife").first()
        if nature_cat is not None:
            munnar.categories.add(nature_cat)
        if nature_wildlife_cat is not None:
            munnar.categories.remove(nature_wildlife_cat)


class Migration(migrations.Migration):

    dependencies = [
        ("destinations", "0002_alter_attraction_currency_alter_destination_currency_and_more"),
    ]

    operations = [
        migrations.RunPython(
            normalize_munnar_currency_and_category,
            reverse_munnar_currency_and_category,
        ),
    ]
