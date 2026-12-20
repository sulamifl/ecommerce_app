from django.urls import path

from .views import (
    CatalogMetaView,
    CategoriesView,
    DashboardStatsView,
    MyProductsView,
    ProductCreateView,
    ProductDetailView,
    ProductListView,
    ProductManageView,
)

urlpatterns = [
    path('', ProductListView.as_view(), name='product-list'),
    path('create/', ProductCreateView.as_view(), name='product-create'),
    path('mine/', MyProductsView.as_view(), name='my-products'),
    path('categories/', CategoriesView.as_view(), name='product-categories'),
    path('meta/', CatalogMetaView.as_view(), name='catalog-meta'),
    path('stats/', DashboardStatsView.as_view(), name='dashboard-stats'),
    path('<int:pk>/', ProductDetailView.as_view(), name='product-detail'),
    path('<int:pk>/manage/', ProductManageView.as_view(), name='product-manage'),
]
