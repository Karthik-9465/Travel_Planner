from django.urls import path
from .views import (
    AdminOverviewView,
    AdminReviewModerationDetailView,
    AdminReviewModerationListView,
    AdminUserListView,
    AdminUserUpdateView,
    UserDashboardSummaryView,
)

urlpatterns = [
    path("dashboard/", UserDashboardSummaryView.as_view(), name="user-dashboard-summary"),
    path("admin/overview/", AdminOverviewView.as_view(), name="admin-overview"),
    path("admin/users/", AdminUserListView.as_view(), name="admin-users"),
    path("admin/users/<int:user_id>/", AdminUserUpdateView.as_view(), name="admin-user-update"),
    path("admin/reviews/", AdminReviewModerationListView.as_view(), name="admin-reviews"),
    path("admin/reviews/<int:review_id>/", AdminReviewModerationDetailView.as_view(), name="admin-review-moderate"),
]
