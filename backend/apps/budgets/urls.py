from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import ExpenseViewSet, TripBudgetSummaryView

router = DefaultRouter()
router.register("expenses", ExpenseViewSet, basename="expense")

urlpatterns = [
    path("summary/<int:trip_id>/", TripBudgetSummaryView.as_view(), name="trip-budget-summary"),
    path("", include(router.urls)),
]
