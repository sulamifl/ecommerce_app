from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import Product

User = get_user_model()


class ProductSerializer(serializers.ModelSerializer):
    seller_username = serializers.CharField(source='seller.username', read_only=True)
    seller_name = serializers.CharField(source='seller.display_name', read_only=True)
    seller_id = serializers.PrimaryKeyRelatedField(
        source='seller',
        queryset=User.objects.filter(role__in=[User.SELLER, User.ADMIN]),
        write_only=True,
        required=False,
    )
    category_label = serializers.CharField(source='get_category_display', read_only=True)
    image_display = serializers.SerializerMethodField()
    in_stock = serializers.BooleanField(read_only=True)
    discount_percent = serializers.IntegerField(read_only=True)

    class Meta:
        model = Product
        fields = [
            'id', 'name', 'description', 'category', 'category_label',
            'price', 'old_price', 'seller', 'seller_id', 'seller_username',
            'seller_name', 'image', 'image_url', 'image_display', 'quantity',
            'in_stock', 'rating', 'reviews_count', 'discount_percent',
            'is_featured', 'is_active', 'created_at', 'updated_at',
        ]
        read_only_fields = ['seller', 'created_at', 'updated_at']
        extra_kwargs = {
            'image': {'required': False, 'allow_null': True},
        }

    def get_image_display(self, obj):
        request = self.context.get('request')
        url = obj.get_image()
        if url.startswith('/') and request is not None:
            return request.build_absolute_uri(url)
        return url

    def to_internal_value(self, data):
        # Multipart forms send an empty string to clear the optional old price.
        if hasattr(data, 'copy'):
            data = data.copy()
        if 'old_price' in data and str(data.get('old_price', '')).strip() in ('', 'null', 'None'):
            data['old_price'] = None
        return super().to_internal_value(data)

    def update(self, instance, validated_data):
        # A newly supplied URL replaces a previously uploaded image file.
        new_image = validated_data.get('image')
        new_url = validated_data.get('image_url')
        if new_image is None and new_url and instance.image:
            instance.image.delete(save=False)
            instance.image = None
        return super().update(instance, validated_data)

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError('Цена должна быть больше нуля.')
        return value

    def validate(self, attrs):
        price = attrs.get('price', getattr(self.instance, 'price', None))
        old_price = attrs.get('old_price', getattr(self.instance, 'old_price', None))
        if old_price is not None and price is not None and old_price <= price:
            raise serializers.ValidationError(
                {'old_price': 'Старая цена должна быть выше текущей.'}
            )
        request = self.context.get('request')
        if 'seller' in attrs and request and not request.user.is_staff:
            raise serializers.ValidationError(
                {'seller_id': 'Только администратор может менять продавца.'}
            )
        return attrs


class CategorySerializer(serializers.Serializer):
    slug = serializers.CharField()
    label = serializers.CharField()
    icon = serializers.CharField()
    count = serializers.IntegerField()
