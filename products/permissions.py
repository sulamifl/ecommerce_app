from rest_framework.permissions import SAFE_METHODS, BasePermission


class IsSellerOrAdmin(BasePermission):
    """Allow sellers and staff members to manage products."""

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.can_manage_products)

    def has_object_permission(self, request, view, obj):
        user = request.user
        if request.method in SAFE_METHODS:
            return True
        return bool(user.is_staff or obj.seller_id == user.id)
