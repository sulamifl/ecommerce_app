from decimal import Decimal, InvalidOperation

from django.db.models import Count, Min, Max, Q, Sum
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Product
from .permissions import IsSellerOrAdmin
from .serializers import CategorySerializer, ProductSerializer

ORDERING_MAP = {
    'new': '-created_at',
    'price_asc': 'price',
    'price_desc': '-price',
    'rating': '-rating',
    'popular': '-reviews_count',
}


def apply_product_filters(queryset, params):
    search = (params.get('search') or '').strip()
    if search:
        queryset = queryset.filter(
            Q(name__icontains=search)
            | Q(description__icontains=search)
            | Q(category__icontains=search)
            | Q(seller__username__icontains=search)
        )

    category = (params.get('category') or '').strip()
    if category:
        queryset = queryset.filter(category=category)

    for param, lookup in (('min_price', 'price__gte'), ('max_price', 'price__lte')):
        raw = params.get(param)
        if raw not in (None, ''):
            try:
                queryset = queryset.filter(**{lookup: Decimal(str(raw))})
            except (InvalidOperation, ValueError):
                pass

    if str(params.get('in_stock', '')).lower() in ('1', 'true', 'yes'):
        queryset = queryset.filter(quantity__gt=0)

    if str(params.get('featured', '')).lower() in ('1', 'true', 'yes'):
        queryset = queryset.filter(is_featured=True)

    if str(params.get('on_sale', '')).lower() in ('1', 'true', 'yes'):
        queryset = queryset.filter(old_price__isnull=False, old_price__gt=0).exclude(
            old_price__lte=0
        )

    seller = params.get('seller')
    if seller:
        if seller == 'me' and params.get('_user') is not None and params['_user'].is_authenticated:
            queryset = queryset.filter(seller=params['_user'])
        elif str(seller).isdigit():
            queryset = queryset.filter(seller_id=int(seller))

    ordering = ORDERING_MAP.get(params.get('ordering', 'new'), '-created_at')
    return queryset.order_by(ordering)


class ProductListView(generics.ListAPIView):
    """Public catalog with search, filters, sorting and pagination."""

    serializer_class = ProductSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = Product.objects.select_related('seller')
        user = self.request.user
        include_inactive = (
            user.is_authenticated
            and user.is_staff
            and str(self.request.query_params.get('include_inactive', '')).lower()
            in ('1', 'true', 'yes')
        )
        if not include_inactive:
            queryset = queryset.filter(is_active=True)
        params = self.request.query_params.copy()
        params['_user'] = user
        return apply_product_filters(queryset, params)


class ProductDetailView(generics.RetrieveAPIView):
    serializer_class = ProductSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        user = self.request.user
        if user.is_authenticated and user.is_staff:
            return Product.objects.select_related('seller').all()
        return Product.objects.select_related('seller').filter(is_active=True)


class ProductCreateView(generics.CreateAPIView):
    serializer_class = ProductSerializer
    permission_classes = [IsSellerOrAdmin]

    def perform_create(self, serializer):
        user = self.request.user
        if user.is_staff and 'seller' in serializer.validated_data:
            serializer.save()
        else:
            serializer.save(seller=user)


class ProductManageView(generics.RetrieveUpdateDestroyAPIView):
    """Sellers can edit only their own products, staff can edit any."""

    queryset = Product.objects.select_related('seller')
    serializer_class = ProductSerializer
    permission_classes = [IsSellerOrAdmin]

    def update(self, request, *args, **kwargs):
        kwargs['partial'] = True
        return super().update(request, *args, **kwargs)


class MyProductsView(generics.ListAPIView):
    serializer_class = ProductSerializer
    permission_classes = [IsSellerOrAdmin]

    def get_queryset(self):
        queryset = Product.objects.filter(seller=self.request.user).select_related('seller')
        if str(self.request.query_params.get('include_inactive', '')).lower() not in (
            '1',
            'true',
            'yes',
        ):
            queryset = queryset.filter(is_active=True)
        params = self.request.query_params.copy()
        params['_user'] = self.request.user
        return apply_product_filters(queryset, params)


class CategoriesView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        counts = dict(
            Product.objects.filter(is_active=True)
            .values_list('category')
            .annotate(total=Count('id'))
        )
        data = []
        for slug, meta in Product.CATEGORY_META.items():
            data.append(
                {
                    'slug': slug,
                    'label': meta['label'],
                    'icon': meta['icon'],
                    'count': counts.get(slug, 0),
                }
            )
        serializer = CategorySerializer(data, many=True)
        return Response(serializer.data)


class CatalogMetaView(APIView):
    """Small summary used on the home page and catalog filters."""

    permission_classes = [AllowAny]

    def get(self, request):
        active = Product.objects.filter(is_active=True)
        agg = active.aggregate(
            total=Count('id'),
            min_price=Min('price'),
            max_price=Max('price'),
            in_stock=Count('id', filter=Q(quantity__gt=0)),
        )
        return Response(
            {
                'total_products': agg['total'] or 0,
                'in_stock': agg['in_stock'] or 0,
                'min_price': agg['min_price'] or 0,
                'max_price': agg['max_price'] or 0,
                'sellers': active.values('seller').distinct().count(),
            }
        )


class DashboardStatsView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        from accounts.models import User
        from orders.models import Order, OrderItem

        paid_statuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered']
        orders = Order.objects.filter(status__in=paid_statuses)
        revenue = orders.aggregate(total=Sum('total_price'))['total'] or 0
        sold_items = OrderItem.objects.filter(order__status__in=paid_statuses).aggregate(
            total=Sum('quantity')
        )['total'] or 0
        return Response(
            {
                'products': Product.objects.filter(is_active=True).count(),
                'out_of_stock': Product.objects.filter(is_active=True, quantity=0).count(),
                'orders': orders.count(),
                'revenue': revenue,
                'sold_items': sold_items,
                'customers': User.objects.filter(role=User.BUYER).count(),
                'sellers': User.objects.filter(role=User.SELLER).count(),
                'recent_orders': Order.objects.select_related('user')
                .order_by('-created_at')
                .values('id', 'status', 'total_price', 'created_at', 'user__username')[:5],
            }
        )
