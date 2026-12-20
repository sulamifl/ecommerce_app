from decimal import Decimal

from django.db import transaction
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from orders.models import Order, OrderItem
from orders.serializers import OrderSerializer
from products.models import Product

from .models import CartItem
from .serializers import (
    CartItemCreateSerializer,
    CartItemSerializer,
    CartItemUpdateSerializer,
    CheckoutSerializer,
)


def cart_payload(user, request=None):
    items = list(
        CartItem.objects.filter(user=user)
        .select_related('product', 'product__seller')
        .order_by('created_at')
    )
    subtotal = sum((item.product.price * item.quantity for item in items), Decimal('0'))
    data = CartItemSerializer(items, many=True, context={'request': request}).data
    return {
        'items': data,
        'subtotal': subtotal,
        'items_count': len(items),
        'total_quantity': sum(item.quantity for item in items),
        'delivery': Decimal('0'),
        'total': subtotal,
        'free_delivery': True,
    }


class CartView(APIView):
    """Current user's cart."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(cart_payload(request.user, request))

    def delete(self, request):
        deleted, _ = CartItem.objects.filter(user=request.user).delete()
        payload = cart_payload(request.user, request)
        return Response(
            {
                'message': 'Корзина очищена.' if deleted else 'Корзина уже пуста.',
                'cart': payload,
            }
        )


class CartItemsView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = CartItemCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = serializer.validated_data['product']
        quantity = serializer.validated_data['quantity']

        if product.seller_id == request.user.id and not request.user.is_staff:
            return Response(
                {'detail': 'Нельзя добавить в корзину собственный товар.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        item = CartItem.objects.filter(user=request.user, product=product).first()
        current_quantity = item.quantity if item else 0
        if current_quantity + quantity > product.quantity:
            available = max(product.quantity - current_quantity, 0)
            return Response(
                {
                    'detail': (
                        f'Недостаточно товара «{product.name}» в наличии. '
                        f'В корзине уже {current_quantity} шт., '
                        f'можно добавить ещё {available} шт.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if item:
            item.quantity += quantity
            item.save(update_fields=['quantity', 'updated_at'])
        else:
            CartItem.objects.create(
                user=request.user, product=product, quantity=quantity
            )

        return Response(
            {
                'message': f'«{product.name}» добавлен в корзину.',
                'cart': cart_payload(request.user, request),
            },
            status=status.HTTP_201_CREATED,
        )


class CartItemDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_item(self, request, pk):
        return (
            CartItem.objects.filter(user=request.user, pk=pk)
            .select_related('product')
            .first()
        )

    def patch(self, request, pk):
        item = self.get_item(request, pk)
        if item is None:
            return Response(
                {'detail': 'Товар не найден в корзине.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        serializer = CartItemUpdateSerializer(
            data=request.data, context={'cart_item': item}
        )
        serializer.is_valid(raise_exception=True)
        item.quantity = serializer.validated_data['quantity']
        item.save(update_fields=['quantity', 'updated_at'])
        return Response(
            {
                'message': 'Количество обновлено.',
                'cart': cart_payload(request.user, request),
            }
        )

    def delete(self, request, pk):
        item = self.get_item(request, pk)
        if item is None:
            return Response(
                {'detail': 'Товар не найден в корзине.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        name = item.product.name
        item.delete()
        return Response(
            {
                'message': f'«{name}» удалён из корзины.',
                'cart': cart_payload(request.user, request),
            }
        )


class CheckoutView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        cart_items = list(
            CartItem.objects.select_for_update()
            .filter(user=request.user)
            .select_related('product', 'product__seller')
            .order_by('created_at')
        )
        if not cart_items:
            return Response(
                {'detail': 'Корзина пуста — добавьте товары перед оформлением.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        product_ids = [item.product_id for item in cart_items]
        locked_products = {
            p.id: p
            for p in Product.objects.select_for_update()
            .filter(pk__in=product_ids)
            .select_related('seller')
        }

        errors = []
        for item in cart_items:
            product = locked_products.get(item.product_id)
            if product is None or not product.is_active:
                errors.append(f'Товар «{item.product.name}» больше не продаётся.')
            elif product.quantity < item.quantity:
                errors.append(
                    f'Товара «{product.name}» недостаточно на складе '
                    f'(доступно {product.quantity} шт.).'
                )
        if errors:
            return Response({'detail': ' '.join(errors)}, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        order = Order.objects.create(
            user=request.user,
            status=Order.PENDING,
            full_name=data['full_name'],
            phone=data['phone'],
            address=data['address'],
            city=data.get('city', ''),
            postal_code=data.get('postal_code', ''),
            comment=data.get('comment', ''),
            payment_method=data.get('payment_method', 'card'),
            total_price=0,
        )

        total = Decimal('0')
        for item in cart_items:
            product = locked_products[item.product_id]
            image = product.get_image()
            if image.startswith('/') and request is not None:
                image = request.build_absolute_uri(image)
            OrderItem.objects.create(
                order=order,
                product=product,
                product_name=product.name,
                product_image=image,
                unit_price=product.price,
                quantity=item.quantity,
            )
            total += product.price * item.quantity
            product.quantity -= item.quantity
            product.save(update_fields=['quantity', 'updated_at'])

        order.total_price = total
        order.save(update_fields=['total_price'])

        CartItem.objects.filter(user=request.user).delete()

        order = (
            Order.objects.select_related('user')
            .prefetch_related('order_items', 'order_items__product')
            .get(pk=order.pk)
        )
        return Response(
            {
                'message': f'Заказ №{order.id} успешно оформлен!',
                'order': OrderSerializer(order).data,
            },
            status=status.HTTP_201_CREATED,
        )
