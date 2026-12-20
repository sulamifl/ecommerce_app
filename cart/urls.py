from django.urls import path

from .views import CartItemsView, CartItemDetailView, CartView, CheckoutView

urlpatterns = [
    path('', CartView.as_view(), name='cart-detail'),
    path('items/', CartItemsView.as_view(), name='cart-items'),
    path('items/<int:pk>/', CartItemDetailView.as_view(), name='cart-item-detail'),
    path('checkout/', CheckoutView.as_view(), name='checkout'),
]
