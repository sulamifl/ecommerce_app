from django.contrib import admin

from .models import Product


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        'id', 'name', 'category', 'price', 'quantity', 'seller',
        'is_featured', 'is_active', 'created_at',
    )
    list_filter = ('category', 'is_featured', 'is_active')
    list_editable = ('price', 'quantity', 'is_featured', 'is_active')
    search_fields = ('name', 'description', 'seller__username')
    autocomplete_fields = ('seller',)
    list_select_related = ('seller',)
