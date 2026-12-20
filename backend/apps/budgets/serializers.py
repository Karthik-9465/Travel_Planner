from rest_framework import serializers
from .models import Expense
from .services import REFERENCE_USD_RATES


class ExpenseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Expense
        fields = (
            "id",
            "trip",
            "category",
            "title",
            "amount",
            "currency",
            "expense_date",
            "notes",
            "is_estimated",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def validate_currency(self, value: str) -> str:
        code = value.strip().upper()
        if code not in REFERENCE_USD_RATES:
            raise serializers.ValidationError(
                f"Unsupported currency '{code}'. Supported codes: {', '.join(sorted(REFERENCE_USD_RATES.keys()))}."
            )
        return code

    def validate_amount(self, value):
        if value < 0:
            raise serializers.ValidationError("Expense amount cannot be negative.")
        return value
