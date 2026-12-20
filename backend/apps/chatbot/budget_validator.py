
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP


CENT = Decimal("0.01")


def _to_decimal(value, field_name):
    """Convert a numeric input to Decimal safely."""

    try:
        amount = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        raise ValueError(f"{field_name} must be a valid number.")

    if not amount.is_finite() or amount < 0:
        raise ValueError(f"{field_name} must be a non-negative number.")

    return amount.quantize(CENT, rounding=ROUND_HALF_UP)


def _normalize_expenses(expenses, field_name):
    """Validate and normalize a category-to-amount dictionary."""

    if not isinstance(expenses, dict) or not expenses:
        raise ValueError(f"{field_name} must be a non-empty dictionary.")

    normalized = {}

    for category, amount in expenses.items():

        if not isinstance(category, str) or not category.strip():
            raise ValueError("Every expense must have a category name.")

        category = category.strip()

        if category in normalized:
            raise ValueError(f"Duplicate expense category: {category}")

        normalized[category] = _to_decimal(amount, category)

    return normalized


def validate_budget_breakdown(
    expenses,
    budget_limit,
    travelers=1,
    daily_expenses=None,
):
    """
    Validate category totals, daily totals and the overall budget.

    Example category expenses:
    {
        "Accommodation": 4000,
        "Food": 3000,
        "Transport": 1200,
        "Sightseeing": 600
    }

    Example daily expenses:
    [
        {
            "day": 1,
            "expenses": {
                "Accommodation": 2000,
                "Food": 1000,
                "Transport": 400,
                "Sightseeing": 100
            }
        },
        {
            "day": 2,
            "expenses": {
                "Accommodation": 2000,
                "Food": 1200,
                "Transport": 400,
                "Sightseeing": 400
            }
        },
        {
            "day": 3,
            "expenses": {
                "Food": 800,
                "Transport": 400,
                "Sightseeing": 100
            }
        }
    ]

    All amounts must represent total group-level costs.
    """

    if isinstance(travelers, bool) or not isinstance(travelers, int):
        raise ValueError("Travelers must be a positive integer.")

    if travelers <= 0:
        raise ValueError("Travelers must be a positive integer.")

    limit = _to_decimal(budget_limit, "Budget limit")

    if limit <= 0:
        raise ValueError("Budget limit must be greater than zero.")

    category_totals = _normalize_expenses(
        expenses,
        "Category expenses",
    )

    calculated_total = sum(
        category_totals.values(),
        Decimal("0.00"),
    ).quantize(CENT, rounding=ROUND_HALF_UP)

    remaining = (limit - calculated_total).quantize(
        CENT,
        rounding=ROUND_HALF_UP,
    )

    daily_validation = None

    if daily_expenses is not None:

        if not isinstance(daily_expenses, list) or not daily_expenses:
            raise ValueError("Daily expenses must be a non-empty list.")

        daily_category_totals = {
            category: Decimal("0.00")
            for category in category_totals
        }

        seen_days = set()
        daily_total = Decimal("0.00")

        for day_data in daily_expenses:

            if not isinstance(day_data, dict):
                raise ValueError("Each daily expense must be an object.")

            day_number = day_data.get("day")

            if (
                isinstance(day_number, bool)
                or not isinstance(day_number, int)
                or day_number <= 0
            ):
                raise ValueError("Each day must have a positive integer number.")

            if day_number in seen_days:
                raise ValueError(f"Duplicate itinerary day: {day_number}")

            seen_days.add(day_number)

            day_categories = _normalize_expenses(
                day_data.get("expenses"),
                f"Day {day_number} expenses",
            )

            for category, amount in day_categories.items():

                if category not in category_totals:
                    raise ValueError(
                        f"Day {day_number} contains an undeclared category: "
                        f"{category}"
                    )

                daily_category_totals[category] += amount
                daily_total += amount

        daily_total = daily_total.quantize(
            CENT,
            rounding=ROUND_HALF_UP,
        )

        mismatches = {}

        for category, declared_amount in category_totals.items():

            daily_amount = daily_category_totals[category]

            if daily_amount != declared_amount:
                mismatches[category] = {
                    "declared_category_total": float(declared_amount),
                    "calculated_from_days": float(daily_amount),
                }

        if daily_total != calculated_total:
            mismatches["grand_total"] = {
                "declared_category_total": float(calculated_total),
                "calculated_from_days": float(daily_total),
            }

        daily_validation = {
            "valid": not mismatches,
            "daily_total": float(daily_total),
            "category_totals_from_days": {
                category: float(amount)
                for category, amount in daily_category_totals.items()
            },
            "mismatches": mismatches,
            "days_validated": len(seen_days),
        }

    arithmetic_valid = (
        daily_validation is None or daily_validation["valid"]
    )

    return {
        "valid": arithmetic_valid and calculated_total <= limit,
        "arithmetic_valid": arithmetic_valid,
        "daily_validation": daily_validation,
        "travelers": travelers,
        "budget_limit": float(limit),
        "category_breakdown": {
            category: float(amount)
            for category, amount in category_totals.items()
        },
        "calculated_total": float(calculated_total),
        "remaining_budget": float(remaining),
        "exceeds_budget": calculated_total > limit,
        "per_person_total": float(
            (calculated_total / travelers).quantize(
                CENT,
                rounding=ROUND_HALF_UP,
            )
        ),
    }
