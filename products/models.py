from django.conf import settings
from django.db import models

from accounts.models import User


class Product(models.Model):
    """Marketplace product. `quantity` is the number of units available."""

    ELECTRONICS = 'electronics'
    FASHION = 'fashion'
    HOME = 'home'
    BEAUTY = 'beauty'
    SPORTS = 'sports'
    GAMING = 'gaming'
    BOOKS = 'books'
    KIDS = 'kids'

    CATEGORY_CHOICES = (
        (ELECTRONICS, 'Электроника'),
        (FASHION, 'Мода и аксессуары'),
        (HOME, 'Дом и уют'),
        (BEAUTY, 'Красота и здоровье'),
        (SPORTS, 'Спорт'),
        (GAMING, 'Гейминг'),
        (BOOKS, 'Книги'),
        (KIDS, 'Детям'),
    )

    CATEGORY_META = {
        ELECTRONICS: {'label': 'Электроника', 'icon': 'headphones'},
        FASHION: {'label': 'Мода и аксессуары', 'icon': 'shirt'},
        HOME: {'label': 'Дом и уют', 'icon': 'lamp'},
        BEAUTY: {'label': 'Красота и здоровье', 'icon': 'sparkles'},
        SPORTS: {'label': 'Спорт', 'icon': 'dumbbell'},
        GAMING: {'label': 'Гейминг', 'icon': 'gamepad'},
        BOOKS: {'label': 'Книги', 'icon': 'book'},
        KIDS: {'label': 'Детям', 'icon': 'teddy'},
    }

    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    category = models.CharField(
        max_length=20, choices=CATEGORY_CHOICES, default=ELECTRONICS, db_index=True
    )
    price = models.DecimalField(max_digits=10, decimal_places=2)
    old_price = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True
    )
    seller = models.ForeignKey(User, on_delete=models.CASCADE, related_name='products')
    image = models.ImageField(upload_to='products/', blank=True, null=True)
    image_url = models.CharField(
        max_length=500,
        blank=True,
        help_text='Внешняя ссылка на изображение (если файл не загружен).',
    )
    quantity = models.PositiveIntegerField(default=0)
    rating = models.DecimalField(max_digits=2, decimal_places=1, default=4.8)
    reviews_count = models.PositiveIntegerField(default=0)
    is_featured = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [models.Index(fields=['is_active', 'category'])]

    def __str__(self):
        return self.name

    @property
    def in_stock(self):
        return self.quantity > 0

    @property
    def discount_percent(self):
        if self.old_price and self.old_price > self.price:
            return round((self.old_price - self.price) / self.old_price * 100)
        return 0

    def get_image(self):
        """Return a usable image URL or a branded category placeholder."""
        if self.image:
            try:
                return self.image.url
            except ValueError:
                pass
        if self.image_url:
            return self.image_url
        icon = self.CATEGORY_META.get(self.category, {}).get('icon', 'bag')
        return f'{settings.STATIC_URL}storefront/img/products/{icon}.svg'
