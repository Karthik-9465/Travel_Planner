from django.contrib import admin
from .models import Expense


@admin.register(Expense)
class ExpenseAdmin(admin.ModelAdmin):
    list_display = ("title", "trip", "category", "amount", "currency", "expense_date", "is_estimated")
    list_filter = ("category", "currency", "is_estimated")
