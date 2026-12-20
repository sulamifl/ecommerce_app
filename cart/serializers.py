from rest_framework import serializers

from products.models import Product

from .models import CartItem


class CartItemSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_price = serializers.DecimalField(
        source='product.price', max_digits=10, decimal_places=2, read_only=True
    )
    product_old_price = serializers.DecimalField(
        source='product.old_price', max_digits=10, decimal_places=2,
        read_only=True, allow_null=True,
    )
    product_image = serializers.CharField(read_only=True)
    product_category = serializers.CharField(
        source='product.category', read_only=True
    )
    product_active = serializers.BooleanField(source='product.is_active', read_only=True)
    seller = serializers.CharField(source='product.seller.username', read_only=True)
    stock = serializers.IntegerField(source='product.quantity', read_only=True)
    subtotal = serializers.DecimalField(
        max_digits=12, decimal_places=2, read_only=True
    )

    class Meta:
        model = CartItem
        fields = [
            'id', 'product', 'product_name', 'product_price', 'product_old_price',
            'product_image', 'product_category', 'product_active', 'seller',
            'stock', 'quantity', 'subtotal',
        ]
        read_only_fields = fields


class CartItemCreateSerializer(serializers.Serializer):
    product = serializers.PrimaryKeyRelatedField(
        queryset=Product.objects.filter(is_active=True)
    )
    quantity = serializers.IntegerField(min_value=1, default=1)

    def validate(self, attrs):
        product = attrs['product']
        quantity = attrs['quantity']
        if product.quantity < quantity:
            raise serializers.ValidationError(
                f'Недостаточно товара «{product.name}» в наличии. '
                f'Доступно: {product.quantity} шт.'
            )
        return attrs


class CartItemUpdateSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1, max_value=999)

    def validate(self, attrs):
        item = self.context['cart_item']
        if attrs['quantity'] > item.product.quantity:
            raise serializers.ValidationError(
                f'Недостаточно товара «{item.product.name}» в наличии. '
                f'Доступно: {item.product.quantity} шт.'
            )
        return attrs


class CheckoutSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=200)
    phone = serializers.CharField(max_length=30)
    address = serializers.CharField(max_length=300)
    city = serializers.CharField(max_length=100, required=False, allow_blank=True)
    postal_code = serializers.CharField(max_length=20, required=False, allow_blank=True)
    comment = serializers.CharField(required=False, allow_blank=True)
    payment_method = serializers.ChoiceField(
        choices=['card', 'online', 'cash'], default='card'
    )

    def validate_full_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError('Укажите имя и фамилию.')
        return value

    def validate_phone(self, value):
        digits = [c for c in value if c.isdigit()]
        if len(digits) < 10:
            raise serializers.ValidationError('Введите корректный номер телефона.')
        return value.strip()

    def validate_address(self, value):
        value = value.strip()
        if len(value) < 5:
            raise serializers.ValidationError('Укажите полный адрес доставки.')
        return value
