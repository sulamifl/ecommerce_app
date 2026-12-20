from django.contrib.auth.models import AbstractUser, Group, Permission
from django.db import models


class User(AbstractUser):
    """SuperCart account. Sellers and staff can manage products."""

    BUYER = 'buyer'
    SELLER = 'seller'
    ADMIN = 'admin'
    ROLE_CHOICES = (
        (BUYER, 'Покупатель'),
        (SELLER, 'Продавец'),
        (ADMIN, 'Администратор'),
    )

    groups = models.ManyToManyField(Group, related_name='custom_user_groups', blank=True)
    user_permissions = models.ManyToManyField(
        Permission, related_name='custom_user_permissions', blank=True
    )
    first_name = models.CharField(max_length=30, blank=True)
    last_name = models.CharField(max_length=150, blank=True)
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=20, blank=True)
    address = models.TextField(blank=True)
    role = models.CharField(max_length=6, choices=ROLE_CHOICES, default=BUYER)

    @property
    def is_seller(self):
        return self.role == self.SELLER

    @property
    def can_manage_products(self):
        return self.is_staff or self.role in (self.SELLER, self.ADMIN)

    @property
    def display_name(self):
        full_name = f'{self.first_name} {self.last_name}'.strip()
        return full_name or self.username

    def __str__(self):
        return self.username


class Seller(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='seller_profile')

    def __str__(self):
        return self.user.username
