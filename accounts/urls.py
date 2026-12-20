from django.urls import path

from .views import (
    ChangePasswordView,
    LoginView,
    MeView,
    RegisterView,
    SellersListView,
    TokenRefreshView,
    location_view,
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='token_obtain_pair'),
    path('refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('me/', MeView.as_view(), name='me'),
    path('sellers/', SellersListView.as_view(), name='sellers-list'),
    path('profile/', MeView.as_view(), name='user-detail-update-delete'),
    path('change-password/', ChangePasswordView.as_view(), name='change-password'),
    path('location/', location_view, name='location_view'),
]
