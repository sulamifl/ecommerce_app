from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import Seller, User


@admin.register(User)
class SuperCartUserAdmin(UserAdmin):
    list_display = ('username', 'email', 'role', 'is_staff', 'date_joined')
    list_filter = ('role', 'is_staff', 'is_superuser')
    fieldsets = UserAdmin.fieldsets + (
        ('SuperCart', {'fields': ('role', 'phone', 'address')}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ('SuperCart', {'fields': ('email', 'role', 'phone', 'address')}),
    )


@admin.register(Seller)
class SellerAdmin(admin.ModelAdmin):
    list_display = ('id', 'user')
    search_fields = ('user__username', 'user__email')
