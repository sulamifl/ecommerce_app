from django.db import transaction
from django.db.models import F, Q
from rest_framework import generics, status
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from products.models import Product

from .models import Order
from .serializers import OrderSerializer, OrderStatusSerializer


def order_queryset():
    return Order.objects.select_related('user').prefetch_related(
        'order_items', 'order_items__product'
    )


def restore_order_stock(order):
    for item in order.order_items.all():
        if item.product_id:
            Product.objects.filter(pk=item.product_id).update(
                quantity=F('quantity') + item.quantity
            )


def deduct_order_stock(order):
    for item in order.order_items.all():
        if item.product_id:
            product = Product.objects.select_for_update().get(pk=item.product_id)
            if product.quantity < item.quantity:
                raise ValueError(
                    f'Недостаточно товара «{product.name}» на складе.'
                )
            product.quantity -= item.quantity
            product.save(update_fields=['quantity'])


class OrderListView(generics.ListAPIView):
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        queryset = order_queryset()
        if not user.is_staff:
            queryset = queryset.filter(user=user)

        params = self.request.query_params
        status_filter = (params.get('status') or '').strip()
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        search = (params.get('search') or '').strip()
        if search and user.is_staff:
            queryset = queryset.filter(
                Q(id__icontains=search)
                | Q(user__username__icontains=search)
                | Q(user__email__icontains=search)
                | Q(full_name__icontains=search)
                | Q(phone__icontains=search)
            )
        return queryset.order_by('-created_at')


class OrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        queryset = order_queryset()
        if user.is_staff:
            return queryset
        return queryset.filter(user=user)


class CancelOrderView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        user = request.user
        order = (
            Order.objects.select_for_update()
            .prefetch_related('order_items')
            .filter(pk=pk)
            .first()
        )
        if order is None or (not user.is_staff and order.user_id != user.id):
            return Response(
                {'detail': 'Заказ не найден.'}, status=status.HTTP_404_NOT_FOUND
            )
        if order.status == Order.CANCELLED:
            return Response(
                {'detail': 'Заказ уже отменён.'}, status=status.HTTP_400_BAD_REQUEST
            )
        if order.status == Order.DELIVERED:
            return Response(
                {'detail': 'Доставленный заказ нельзя отменить.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not user.is_staff and not order.is_cancellable:
            return Response(
                {'detail': 'Заказ уже передан в доставку — отменить его нельзя.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        restore_order_stock(order)
        order.status = Order.CANCELLED
        order.save(update_fields=['status', 'updated_at'])
        order = order_queryset().get(pk=order.pk)
        return Response({'message': 'Заказ отменён.', **OrderSerializer(order).data})


class OrderStatusUpdateView(APIView):
    permission_classes = [IsAdminUser]

    @transaction.atomic
    def patch(self, request, pk):
        order = (
            Order.objects.select_for_update()
            .prefetch_related('order_items')
            .filter(pk=pk)
            .first()
        )
        if order is None:
            return Response(
                {'detail': 'Заказ не найден.'}, status=status.HTTP_404_NOT_FOUND
            )
        serializer = OrderStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_status = serializer.validated_data['status']
        old_status = order.status

        if new_status == old_status:
            return Response(OrderSerializer(order_queryset().get(pk=order.pk)).data)

        try:
            if new_status == Order.CANCELLED and old_status != Order.CANCELLED:
                restore_order_stock(order)
            elif old_status == Order.CANCELLED and new_status != Order.CANCELLED:
                deduct_order_stock(order)
        except ValueError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        order.status = new_status
        order.save(update_fields=['status', 'updated_at'])
        order = order_queryset().get(pk=order.pk)
        return Response(OrderSerializer(order).data)
