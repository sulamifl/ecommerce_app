from django.contrib.auth import get_user_model
from django.core.exceptions import ObjectDoesNotExist
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView as BaseTokenRefreshView,
)
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .serializers import (
    ChangePasswordSerializer,
    RegisterSerializer,
    UserSerializer,
    tokens_for_user,
)
from .utils import fetch_location
import json

User = get_user_model()


class LoginSerializer(TokenObtainPairSerializer):
    """JWT login that also returns the current user profile."""

    def validate(self, attrs):
        data = super().validate(attrs)
        data['user'] = UserSerializer(self.user).data
        return data


class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer


class TokenRefreshView(BaseTokenRefreshView):
    """Refresh JWT, returning 401 instead of 500 if the user no longer exists."""

    def post(self, request, *args, **kwargs):
        try:
            return super().post(request, *args, **kwargs)
        except ObjectDoesNotExist:
            return Response(
                {
                    'detail': 'Сессия недействительна. Войдите снова.',
                    'code': 'user_not_found',
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            {
                'user': UserSerializer(user).data,
                **tokens_for_user(user),
            },
            status=status.HTTP_201_CREATED,
        )


class MeView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user

    def update(self, request, *args, **kwargs):
        response = super().update(request, *args, **kwargs)
        return Response(UserSerializer(self.request.user).data)

    def destroy(self, request, *args, **kwargs):
        self.request.user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SellersListView(APIView):
    """List of users that can own products (used by the admin product form)."""

    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        users = User.objects.filter(
            role__in=[User.SELLER, User.ADMIN]
        ).order_by('username')
        return Response(
            [
                {'id': u.id, 'username': u.username, 'display_name': u.display_name}
                for u in users
            ]
        )


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, *args, **kwargs):
        serializer = ChangePasswordSerializer(
            data=request.data, context={'request': request}
        )
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save(update_fields=['password'])
        return Response({'message': 'Пароль успешно обновлён.'})


@csrf_exempt
def location_view(request):
    if request.method == 'POST':
        try:
            body = json.loads(request.body.decode('utf-8') or '{}')
        except json.JSONDecodeError:
            body = {}
        ip_address = body.get('ip') or request.META.get('REMOTE_ADDR', '127.0.0.1')
    else:
        ip_address = request.META.get('REMOTE_ADDR', '127.0.0.1')
    return JsonResponse(fetch_location(ip_address))
