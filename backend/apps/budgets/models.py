from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from apps.trips.models import Trip
from common.models import TimeStampedModel


class Expense(TimeStampedModel):
    CATEGORY_CHOICES = [
        ("transportation", "Transportation"),
        ("accommodation", "Accommodation"),
        ("food", "Food"),
        ("activities", "Activities"),
        ("shopping", "Shopping"),
        ("miscellaneous", "Miscellaneous"),
    ]

    trip = models.ForeignKey(Trip, on_delete=models.CASCADE, related_name="expenses")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="expenses")
    category = models.CharField(max_length=25, choices=CATEGORY_CHOICES, db_index=True)
    title = models.CharField(max_length=160)
    amount = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])
    currency = models.CharField(max_length=3, default="USD")
    expense_date = models.DateField(db_index=True)
    notes = models.CharField(max_length=240, blank=True)
    is_estimated = models.BooleanField(default=False)

    class Meta:
        db_table = "budgets_expense"
        ordering = ["-expense_date", "-created_at"]
        indexes = [models.Index(fields=["trip", "category"])]

    def __str__(self) -> str:
        return f"{self.title} ({self.currency} {self.amount})"
