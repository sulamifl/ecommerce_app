from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from orders.models import Order
from products.models import Product

User = get_user_model()


class SuperCartAPITests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            username='admin', email='admin@example.com', password='admin12345',
            role=User.ADMIN, is_staff=True, is_superuser=True,
        )
        self.seller = User.objects.create_user(
            username='seller', email='seller@example.com', password='seller12345',
            role=User.SELLER, first_name='Мария', last_name='Соколова',
        )
        self.other_seller = User.objects.create_user(
            username='other', email='other@example.com', password='seller12345',
            role=User.SELLER,
        )
        self.buyer = User.objects.create_user(
            username='buyer', email='buyer@example.com', password='buyer12345',
            role=User.BUYER, first_name='Иван', last_name='Петров',
        )
        self.product = Product.objects.create(
            name='Наушники Тест', category='electronics', price=Decimal('5000.00'),
            old_price=Decimal('6000.00'), quantity=10, seller=self.seller,
            image_url='/static/storefront/img/products/headphones.svg',
        )

    # ---------- helpers ----------

    def login(self, username, password):
        res = self.client.post(
            '/api/auth/login/', {'username': username, 'password': password}, format='json'
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK, res.data)
        return res.data

    def auth(self, user):
        self.client.force_authenticate(user=user)

    def add_to_cart(self, user, product=None, quantity=1):
        self.auth(user)
        return self.client.post(
            '/api/cart/items/',
            {'product': (product or self.product).id, 'quantity': quantity},
            format='json',
        )

    def checkout_payload(self, **overrides):
        data = {
            'full_name': 'Иван Петров', 'phone': '+7 900 123-45-67',
            'address': 'ул. Арбат, 12, кв. 5', 'city': 'Москва',
            'postal_code': '101000', 'comment': 'Тест', 'payment_method': 'card',
        }
        data.update(overrides)
        return data

    # ---------- auth ----------

    def test_login_register_me_and_refresh(self):
        data = self.login('buyer', 'buyer12345')
        self.assertIn('access', data)
        self.assertIn('refresh', data)
        self.assertEqual(data['user']['username'], 'buyer')

        res = self.client.post('/api/auth/register/', {
            'username': 'newuser', 'email': 'new@example.com',
            'password': 'strongpass123', 'role': 'seller',
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        self.assertIn('access', res.data)
        self.assertEqual(res.data['user']['role'], 'seller')

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {data['access']}")
        me = self.client.get('/api/auth/me/')
        self.assertEqual(me.status_code, status.HTTP_200_OK)
        self.assertEqual(me.data['display_name'], 'Иван Петров')

        patched = self.client.patch('/api/auth/me/', {'phone': '+7 900 000-00-00'}, format='json')
        self.assertEqual(patched.status_code, status.HTTP_200_OK)
        self.assertEqual(patched.data['phone'], '+7 900 000-00-00')

        fresh = self.client.post('/api/auth/refresh/', {'refresh': data['refresh']}, format='json')
        self.assertEqual(fresh.status_code, status.HTTP_200_OK)
        self.assertIn('access', fresh.data)

        # password change
        changed = self.client.post('/api/auth/change-password/', {
            'old_password': 'buyer12345', 'new_password': 'newbuyer12345',
        }, format='json')
        self.assertEqual(changed.status_code, status.HTTP_200_OK, changed.data)
        self.login('buyer', 'newbuyer12345')

    def test_refresh_token_for_deleted_user_returns_401(self):
        token = str(RefreshToken.for_user(self.buyer))
        self.buyer.delete()
        res = self.client.post('/api/auth/refresh/', {'refresh': token}, format='json')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_only_admin_can_list_sellers(self):
        self.auth(self.buyer)
        self.assertEqual(self.client.get('/api/auth/sellers/').status_code, status.HTTP_403_FORBIDDEN)
        self.auth(self.admin)
        res = self.client.get('/api/auth/sellers/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        usernames = {item['username'] for item in res.data}
        self.assertTrue({'seller', 'other', 'admin'} <= usernames)

    # ---------- catalog & products ----------

    def test_public_catalog_filters_and_detail(self):
        Product.objects.create(
            name='Кроссовки', category='fashion', price=Decimal('3000.00'),
            quantity=0, seller=self.seller, is_featured=True,
        )
        res = self.client.get('/api/products/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 2)

        res = self.client.get('/api/products/?category=electronics')
        self.assertEqual([p['id'] for p in res.data['results']], [self.product.id])

        res = self.client.get('/api/products/?on_sale=1')
        self.assertEqual([p['id'] for p in res.data['results']], [self.product.id])

        res = self.client.get('/api/products/?in_stock=1')
        self.assertEqual([p['id'] for p in res.data['results']], [self.product.id])

        res = self.client.get('/api/products/?search=наушники')
        self.assertEqual(res.data['count'], 1)

        res = self.client.get('/api/products/?ordering=price_asc')
        self.assertEqual(res.data['results'][0]['name'], 'Кроссовки')

        res = self.client.get('/api/products/?min_price=4000&max_price=6000')
        self.assertEqual(res.data['count'], 1)

        res = self.client.get(f'/api/products/{self.product.id}/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['discount_percent'], 17)
        self.assertTrue(res.data['in_stock'])

        cats = self.client.get('/api/products/categories/')
        self.assertEqual(len(cats.data), 8)

        meta = self.client.get('/api/products/meta/')
        self.assertEqual(meta.data['total_products'], 2)

    def test_inactive_products_hidden_from_public_catalog(self):
        hidden = Product.objects.create(
            name='Скрытый', category='home', price=Decimal('100.00'), quantity=1,
            seller=self.seller, is_active=False,
        )
        res = self.client.get('/api/products/')
        self.assertEqual(res.data['count'], 1)
        self.assertEqual(self.client.get(f'/api/products/{hidden.id}/').status_code, 404)
        self.auth(self.admin)
        res = self.client.get('/api/products/?include_inactive=1')
        self.assertEqual(res.data['count'], 2)

    def test_product_crud_permissions(self):
        payload = {
            'name': 'Новый товар', 'category': 'gaming', 'price': '1500.00',
            'old_price': '2000.00', 'quantity': 5, 'description': 'Описание',
            'image_url': '/static/storefront/img/products/mouse.svg',
        }
        # buyer cannot create
        self.auth(self.buyer)
        self.assertEqual(
            self.client.post('/api/products/create/', payload, format='json').status_code, 403
        )
        # seller creates product assigned to self
        self.auth(self.seller)
        res = self.client.post('/api/products/create/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        created_id = res.data['id']
        self.assertEqual(res.data['seller'], self.seller.id)

        # seller edits own product
        res = self.client.patch(
            f'/api/products/{created_id}/manage/', {'price': '1400.00'}, format='json'
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['price'], '1400.00')

        # other seller cannot edit or delete
        self.auth(self.other_seller)
        self.assertEqual(
            self.client.patch(
                f'/api/products/{created_id}/manage/', {'price': '1.00'}, format='json'
            ).status_code, 403,
        )
        self.assertEqual(
            self.client.delete(f'/api/products/{created_id}/manage/').status_code, 403
        )

        # seller cannot reassign product to another seller
        self.auth(self.seller)
        res = self.client.patch(
            f'/api/products/{created_id}/manage/', {'seller_id': self.other_seller.id},
            format='json',
        )
        self.assertEqual(res.status_code, 400)

        # admin can edit any product and reassign seller
        self.auth(self.admin)
        res = self.client.patch(
            f'/api/products/{created_id}/manage/',
            {'quantity': 9, 'seller_id': self.other_seller.id}, format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK, res.data)
        self.assertEqual(res.data['quantity'], 9)
        self.assertEqual(res.data['seller'], self.other_seller.id)

        # old_price must be greater than price
        res = self.client.patch(
            f'/api/products/{created_id}/manage/', {'old_price': '100.00'}, format='json'
        )
        self.assertEqual(res.status_code, 400)

        # delete
        self.assertEqual(
            self.client.delete(f'/api/products/{created_id}/manage/').status_code, 204
        )
        self.assertFalse(Product.objects.filter(pk=created_id).exists())

    def test_seller_my_products_endpoint(self):
        Product.objects.create(
            name='Неактивный', category='home', price=Decimal('100.00'), quantity=1,
            seller=self.seller, is_active=False,
        )
        self.auth(self.seller)
        res = self.client.get('/api/products/mine/')
        self.assertEqual(res.data['count'], 1)
        res = self.client.get('/api/products/mine/?include_inactive=1')
        self.assertEqual(res.data['count'], 2)
        self.auth(self.buyer)
        self.assertEqual(self.client.get('/api/products/mine/').status_code, 403)

    # ---------- cart & checkout ----------

    def test_cart_crud_and_checkout(self):
        self.assertEqual(
            self.client.get('/api/cart/').status_code, status.HTTP_401_UNAUTHORIZED
        )
        # add
        res = self.add_to_cart(self.buyer, quantity=2)
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        cart = res.data['cart']
        self.assertEqual(cart['total_quantity'], 2)
        self.assertEqual(Decimal(cart['total']), Decimal('10000.00'))
        item_id = cart['items'][0]['id']

        # adding same product increments quantity
        res = self.add_to_cart(self.buyer, quantity=1)
        self.assertEqual(res.data['cart']['total_quantity'], 3)
        item_id = res.data['cart']['items'][0]['id']

        # over stock rejected
        res = self.add_to_cart(self.buyer, quantity=100)
        self.assertEqual(res.status_code, 400)

        # update quantity
        self.auth(self.buyer)
        res = self.client.patch(f'/api/cart/items/{item_id}/', {'quantity': 4}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['cart']['total_quantity'], 4)
        res = self.client.patch(f'/api/cart/items/{item_id}/', {'quantity': 50}, format='json')
        self.assertEqual(res.status_code, 400)

        # other user cannot modify buyer's item
        self.add_to_cart(self.other_seller)
        self.auth(self.buyer)
        self.assertEqual(self.client.get('/api/cart/').data['items_count'], 1)

        # checkout decrements stock, snapshots price, clears cart
        self.product.refresh_from_db()
        stock_before = self.product.quantity
        res = self.client.post('/api/cart/checkout/', self.checkout_payload(), format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        order_id = res.data['order']['id']
        self.assertEqual(Decimal(res.data['order']['total_price']), Decimal('20000.00'))
        self.product.refresh_from_db()
        self.assertEqual(self.product.quantity, stock_before - 4)
        self.assertEqual(self.client.get('/api/cart/').data['total_quantity'], 0)

        # buyer sees own order and items snapshot
        res = self.client.get(f'/api/orders/{order_id}/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['order_items'][0]['product_name'], 'Наушники Тест')
        self.assertTrue(res.data['is_cancellable'])

        # cancel restores stock and cannot be repeated
        res = self.client.post(f'/api/orders/{order_id}/cancel/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['status'], 'cancelled')
        self.product.refresh_from_db()
        self.assertEqual(self.product.quantity, stock_before)
        self.assertEqual(self.client.post(f'/api/orders/{order_id}/cancel/').status_code, 400)

        # removing item / clearing cart
        self.add_to_cart(self.buyer, quantity=1)
        item_id = self.client.get('/api/cart/').data['items'][0]['id']
        res = self.client.delete(f'/api/cart/items/{item_id}/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['cart']['items_count'], 0)
        self.add_to_cart(self.buyer, quantity=1)
        res = self.client.delete('/api/cart/')
        self.assertEqual(res.data['cart']['items_count'], 0)

    def test_checkout_validation_and_empty_cart(self):
        self.auth(self.buyer)
        res = self.client.post('/api/cart/checkout/', self.checkout_payload(), format='json')
        self.assertEqual(res.status_code, 400)
        self.add_to_cart(self.buyer, quantity=1)
        res = self.client.post(
            '/api/cart/checkout/', self.checkout_payload(phone='123'), format='json'
        )
        self.assertEqual(res.status_code, 400)
        self.assertEqual(self.client.get('/api/cart/').data['items_count'], 1)

    def test_seller_cannot_buy_own_product(self):
        res = self.add_to_cart(self.seller)
        self.assertEqual(res.status_code, 400)

    # ---------- orders & admin ----------

    def test_order_visibility_and_status_management(self):
        self.add_to_cart(self.buyer, quantity=2)
        self.auth(self.buyer)
        res = self.client.post('/api/cart/checkout/', self.checkout_payload(), format='json')
        order_id = res.data['order']['id']
        self.product.refresh_from_db()
        stock_after_checkout = self.product.quantity

        # another buyer cannot see the order
        self.auth(self.other_seller)
        self.assertEqual(self.client.get(f'/api/orders/{order_id}/').status_code, 404)
        self.assertEqual(self.client.get('/api/orders/').data['count'], 0)

        # admin sees all, can search and filter
        self.auth(self.admin)
        self.assertEqual(self.client.get('/api/orders/').data['count'], 1)
        res = self.client.get(f'/api/orders/?search={order_id}&status=pending')
        self.assertEqual(res.data['count'], 1)

        # buyer cannot change status
        self.auth(self.buyer)
        res = self.client.patch(f'/api/orders/{order_id}/status/', {'status': 'shipped'}, format='json')
        self.assertEqual(res.status_code, 403)

        # admin changes status to shipped; buyer cannot cancel shipped order
        self.auth(self.admin)
        res = self.client.patch(f'/api/orders/{order_id}/status/', {'status': 'shipped'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['status'], 'shipped')
        self.auth(self.buyer)
        res = self.client.post(f'/api/orders/{order_id}/cancel/')
        self.assertEqual(res.status_code, 400)

        # admin cancels a shipped order -> stock restored
        self.auth(self.admin)
        res = self.client.patch(f'/api/orders/{order_id}/status/', {'status': 'cancelled'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.product.refresh_from_db()
        self.assertEqual(self.product.quantity, stock_after_checkout + 2)

        # admin restores cancelled order -> stock deducted again
        res = self.client.patch(f'/api/orders/{order_id}/status/', {'status': 'confirmed'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.product.refresh_from_db()
        self.assertEqual(self.product.quantity, stock_after_checkout)

        # status update to cancelled for order with insufficient stock is rejected
        Order.objects.filter(pk=order_id).update(status=Order.CANCELLED)
        Product.objects.filter(pk=self.product.pk).update(quantity=1)
        res = self.client.patch(f'/api/orders/{order_id}/status/', {'status': 'pending'}, format='json')
        self.assertEqual(res.status_code, 400)

    def test_admin_stats_permissions(self):
        self.auth(self.buyer)
        self.assertEqual(self.client.get('/api/products/stats/').status_code, 403)
        self.auth(self.seller)
        self.assertEqual(self.client.get('/api/products/stats/').status_code, 403)
        self.auth(self.admin)
        res = self.client.get('/api/products/stats/')
        self.assertEqual(res.status_code, 200)
        for key in ('products', 'orders', 'revenue', 'customers', 'sellers', 'sold_items'):
            self.assertIn(key, res.data)

    def test_storefront_index_page(self):
        res = self.client.get('/')
        self.assertEqual(res.status_code, 200)
        self.assertContains(res, 'SuperCart')
        self.assertContains(res, 'storefront/js/app.js')
