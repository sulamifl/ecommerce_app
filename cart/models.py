from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import models

from products.models import Product

User = get_user_model()


class CartItem(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='cart_items')
    product = models.ForeignKey(
        Product, on_delete=models.CASCADE, related_name='cart_items'
    )
    quantity = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'product'], name='unique_cart_item_per_user'
            )
        ]

    def __str__(self):
        return f'{self.quantity} × {self.product.name}'

    @property
    def subtotal(self):
        return self.product.price * self.quantity

    @property
    def product_image(self):
        if self.product.image:
            try:
                return self.product.image.url
            except ValueError:
                pass
        if self.product.image_url:
            return self.product.image_url
        icon = Product.CATEGORY_META.get(self.product.category, {}).get('icon', 'bag')
        return f'{settings.STATIC_URL}storefront/img/products/{icon}.svg'
