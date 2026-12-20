from django.contrib.auth import get_user_model
from django.db import models

from products.models import Product

User = get_user_model()


class Order(models.Model):
    PENDING = 'pending'
    CONFIRMED = 'confirmed'
    PROCESSING = 'processing'
    SHIPPED = 'shipped'
    DELIVERED = 'delivered'
    CANCELLED = 'cancelled'

    STATUS_CHOICES = (
        (PENDING, 'Новый'),
        (CONFIRMED, 'Подтверждён'),
        (PROCESSING, 'Собирается'),
        (SHIPPED, 'В пути'),
        (DELIVERED, 'Доставлен'),
        (CANCELLED, 'Отменён'),
    )

    PAYMENT_CHOICES = (
        ('card', 'Банковской картой'),
        ('online', 'Онлайн-оплата'),
        ('cash', 'При получении'),
    )

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='orders')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    total_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    status = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default=PENDING, db_index=True
    )

    full_name = models.CharField(max_length=200, blank=True)
    phone = models.CharField(max_length=30, blank=True)
    address = models.CharField(max_length=300, blank=True)
    city = models.CharField(max_length=100, blank=True)
    postal_code = models.CharField(max_length=20, blank=True)
    comment = models.TextField(blank=True)
    payment_method = models.CharField(
        max_length=20, choices=PAYMENT_CHOICES, default='card'
    )

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'Заказ №{self.pk} — {self.user}'

    def update_total_price(self):
        total = sum(
            (item.unit_price * item.quantity for item in self.order_items.all()),
            0,
        )
        self.total_price = total
        self.save(update_fields=['total_price'])

    @property
    def items_count(self):
        return sum(item.quantity for item in self.order_items.all())

    @property
    def is_cancellable(self):
        return self.status in (self.PENDING, self.CONFIRMED, self.PROCESSING)


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='order_items')
    product = models.ForeignKey(
        Product,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='order_items',
    )
    product_name = models.CharField(max_length=255)
    product_image = models.CharField(max_length=500, blank=True)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ['id']

    def __str__(self):
        return f'{self.quantity} × {self.product_name}'

    @property
    def subtotal(self):
        return self.unit_price * self.quantity
