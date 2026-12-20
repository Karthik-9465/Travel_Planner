from rest_framework import permissions


class IsOwnerOrAdmin(permissions.BasePermission):
    """Allow access only to the resource owner or staff administrators."""

    def has_object_permission(self, request, view, obj):
        if request.user and request.user.is_staff:
            return True
        if hasattr(obj, "user"):
            return obj.user == request.user
        if hasattr(obj, "trip") and hasattr(obj.trip, "user"):
            return obj.trip.user == request.user
        if hasattr(obj, "conversation") and hasattr(obj.conversation, "user"):
            return obj.conversation.user == request.user
        return False


class IsAdminStaff(permissions.BasePermission):
    """Restrict endpoint strictly to authenticated staff users."""

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_staff)
