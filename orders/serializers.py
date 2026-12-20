from rest_framework import serializers

from .models import Order, OrderItem


class OrderItemSerializer(serializers.ModelSerializer):
    subtotal = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    seller = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            'id', 'product', 'product_name', 'product_image',
            'unit_price', 'quantity', 'subtotal', 'seller',
        ]

    def get_seller(self, obj):
        if obj.product and obj.product.seller_id:
            return obj.product.seller.username
        return None


class OrderSerializer(serializers.ModelSerializer):
    order_items = OrderItemSerializer(many=True, read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    user_name = serializers.CharField(source='user.display_name', read_only=True)
    user_email = serializers.CharField(source='user.email', read_only=True)
    status_label = serializers.CharField(source='get_status_display', read_only=True)
    payment_method_label = serializers.CharField(
        source='get_payment_method_display', read_only=True
    )
    items_count = serializers.IntegerField(read_only=True)
    is_cancellable = serializers.BooleanField(read_only=True)

    class Meta:
        model = Order
        fields = [
            'id', 'user', 'username', 'user_name', 'user_email',
            'created_at', 'updated_at', 'total_price', 'status', 'status_label',
            'full_name', 'phone', 'address', 'city', 'postal_code', 'comment',
            'payment_method', 'payment_method_label', 'items_count',
            'is_cancellable', 'order_items',
        ]
        read_only_fields = fields


class OrderStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=[c[0] for c in Order.STATUS_CHOICES])
