from decimal import Decimal, ROUND_HALF_UP
from apps.trips.models import Trip
from .models import Expense

# Indicative static reference rates (USD base) clearly labeled as estimates when cross-currency conversion is needed.
REFERENCE_USD_RATES = {
    "USD": Decimal("1.00"),
    "EUR": Decimal("0.92"),
    "GBP": Decimal("0.79"),
    "JPY": Decimal("154.00"),
    "INR": Decimal("84.50"),
    "CAD": Decimal("1.40"),
    "AUD": Decimal("1.54"),
    "CHF": Decimal("0.88"),
    "THB": Decimal("34.50"),
    "SGD": Decimal("1.34"),
}


def convert_currency(amount: Decimal, from_curr: str, to_curr: str) -> tuple[Decimal, bool]:
    src = (from_curr or "USD").upper()
    dst = (to_curr or "USD").upper()
    if src == dst:
        return amount, False
    if src not in REFERENCE_USD_RATES or dst not in REFERENCE_USD_RATES:
        raise ValueError(f"Unsupported currency conversion between {src} and {dst}.")
    usd_val = amount / REFERENCE_USD_RATES[src]
    converted = (usd_val * REFERENCE_USD_RATES[dst]).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return converted, True


def compute_trip_budget_summary(trip: Trip) -> dict:
    expenses = list(Expense.objects.filter(trip=trip))
    trip_curr = (trip.currency or "USD").upper()

    category_totals = {key: Decimal("0.00") for key, _ in Expense.CATEGORY_CHOICES}
    estimated_items_total = Decimal("0.00")
    actual_spent = Decimal("0.00")
    conversion_applied = False

    for exp in expenses:
        converted_amt, converted = convert_currency(exp.amount, exp.currency, trip_curr)
        if converted:
            conversion_applied = True
        if exp.is_estimated:
            estimated_items_total += converted_amt
        else:
            actual_spent += converted_amt
            category_totals[exp.category] = category_totals.get(exp.category, Decimal("0.00")) + converted_amt

    # Include itinerary activity estimates if user hasn't logged manual estimated items
    itinerary_estimated = Decimal("0.00")
    if hasattr(trip, "itinerary"):
        for day in trip.itinerary.days.prefetch_related("activities"):
            for act in day.activities.all():
                amt, conv = convert_currency(act.estimated_cost, act.currency, trip_curr)
                if conv:
                    conversion_applied = True
                itinerary_estimated += amt

    total_budget = trip.total_budget
    remaining = total_budget - actual_spent
    travelers = max(trip.travelers_count, 1)
    cost_per_person = (actual_spent / travelers).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    utilization_pct = float((actual_spent / total_budget * 100) if total_budget > 0 else 0)

    alerts = []
    if total_budget > 0:
        if actual_spent > total_budget:
            alerts.append(
                {
                    "level": "danger",
                    "message": f"Actual spending ({trip_curr} {actual_spent:.2f}) exceeds planned budget ({trip_curr} {total_budget:.2f}).",
                }
            )
        elif utilization_pct >= 80:
            alerts.append(
                {
                    "level": "warning",
                    "message": f"You have used {utilization_pct:.1f}% of your {trip_curr} {total_budget:.2f} trip budget.",
                }
            )

    breakdown = [
        {"category": key, "label": label, "amount": float(category_totals[key]), "currency": trip_curr}
        for key, label in Expense.CATEGORY_CHOICES
    ]

    return {
        "trip_id": trip.id,
        "currency": trip_curr,
        "total_estimated_budget": float(total_budget),
        "itinerary_estimated_cost": float(itinerary_estimated),
        "logged_estimated_expenses": float(estimated_items_total),
        "total_spent": float(actual_spent),
        "remaining_amount": float(remaining),
        "cost_per_person": float(cost_per_person),
        "travelers_count": travelers,
        "utilization_percent": round(utilization_pct, 1),
        "conversion_applied": conversion_applied,
        "conversion_note": "Indicative reference FX rates applied for non-trip currency entries." if conversion_applied else None,
        "category_breakdown": breakdown,
        "alerts": alerts,
    }
