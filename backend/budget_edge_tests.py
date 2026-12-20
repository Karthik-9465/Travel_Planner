
from apps.chatbot.budget_validator import validate_budget_breakdown


# ==========================================
# TEST DATA
# ==========================================

base = {
    "Accommodation": 5000,
    "Food": 3000,
    "Transport": 2000,
    "Sightseeing": 2000,
}

days = [
    {
        "day": 1,
        "expenses": {
            "Accommodation": 2000,
            "Food": 1000,
            "Transport": 500,
            "Sightseeing": 500,
        },
    },
    {
        "day": 2,
        "expenses": {
            "Accommodation": 2000,
            "Food": 1000,
            "Transport": 500,
            "Sightseeing": 500,
        },
    },
    {
        "day": 3,
        "expenses": {
            "Accommodation": 1000,
            "Food": 1000,
            "Transport": 1000,
            "Sightseeing": 1000,
        },
    },
]


# ==========================================
# 10 VALIDATION TEST CASES
# ==========================================

tests = [
    (
        "01. Valid budget",
        dict(
            expenses=base,
            budget_limit=12000,
            travelers=2,
            daily_expenses=days,
        ),
        "valid",
    ),
    (
        "02. Daily/category mismatch",
        dict(
            expenses=base,
            budget_limit=12000,
            travelers=2,
            daily_expenses=days[:2],
        ),
        "invalid",
    ),
    (
        "03. Duplicate day numbers",
        dict(
            expenses=base,
            budget_limit=12000,
            travelers=2,
            daily_expenses=[days[0], days[0], days[2]],
        ),
        "invalid",
    ),
    (
        "04. Negative expense",
        dict(
            expenses={**base, "Food": -100},
            budget_limit=12000,
            travelers=2,
            daily_expenses=days,
        ),
        "error",
    ),
    (
        "05. Invalid expense text",
        dict(
            expenses={**base, "Food": "invalid"},
            budget_limit=12000,
            travelers=2,
            daily_expenses=days,
        ),
        "error",
    ),
    (
        "06. Zero travelers",
        dict(
            expenses=base,
            budget_limit=12000,
            travelers=0,
            daily_expenses=days,
        ),
        "error",
    ),
    (
        "07. Budget exceeded",
        dict(
            expenses=base,
            budget_limit=10000,
            travelers=2,
            daily_expenses=days,
        ),
        "over_budget",
    ),
    (
        "08. Missing daily expenses",
        dict(
            expenses=base,
            budget_limit=12000,
            travelers=2,
            daily_expenses=[],
        ),
        "error",
    ),
    (
        "09. Unknown daily category",
        dict(
            expenses=base,
            budget_limit=12000,
            travelers=2,
            daily_expenses=[
                {
                    "day": 1,
                    "expenses": {
                        "Accommodation": 2000,
                        "Food": 1000,
                        "Transport": 500,
                        "Sightseeing": 500,
                        "Shopping": 100,
                    },
                }
            ],
        ),
        "invalid",
    ),
    (
        "10. Duplicate category names",
        dict(
            expenses={
                "Food": 3000,
                "food": 2000,
            },
            budget_limit=12000,
            travelers=2,
            daily_expenses=days,
        ),
        "error",
    ),
]


# ==========================================
# TEST EXECUTION
# ==========================================

passed = 0
failed = 0

print("\n========== VOYAGEAI BUDGET VALIDATION ==========\n")

for name, arguments, expected in tests:

    try:
        result = validate_budget_breakdown(**arguments)

        if expected == "valid":
            success = (
                result["valid"] is True
                and result["arithmetic_valid"] is True
            )

        elif expected == "invalid":
            success = result["arithmetic_valid"] is False

        elif expected == "over_budget":
            success = (
                result["arithmetic_valid"] is True
                and result["exceeds_budget"] is True
            )

        else:
            success = False

        details = (
            f"valid={result['valid']}, "
            f"arithmetic_valid={result['arithmetic_valid']}"
        )

    except (ValueError, TypeError, KeyError) as exc:

        # Explicit exceptions are valid rejection behavior
        # for invalid and error test cases.
        success = expected in ("invalid", "error")

        details = f"{type(exc).__name__}: {exc}"

    if success:
        passed += 1
        status = "PASS"
    else:
        failed += 1
        status = "FAIL"

    print(f"{status} | {name}")
    if not success:
        print(f"   Details: {details}")


# ==========================================
# FINAL REPORT
# ==========================================

print("\n========== FINAL TEST SUMMARY ==========")
print("Total tests :", len(tests))
print("Passed      :", passed)
print("Failed      :", failed)

if failed == 0:
    print("\nRESULT: ALL TESTS PASSED")
else:
    print("\nRESULT: CHECK FAILED TESTS")
