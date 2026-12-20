from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from orders.models import Order, OrderItem
from products.models import Product

User = get_user_model()

PRODUCTS = [
    {
        'name': 'Наушники SuperPulse Pro',
        'category': 'electronics',
        'price': '7990.00',
        'old_price': '9990.00',
        'quantity': 24,
        'rating': '4.9',
        'reviews_count': 342,
        'is_featured': True,
        'image': 'headphones.svg',
        'description': (
            'Полноразмерные беспроводные наушники с активным шумоподавлением, '
            '40-часовой автономностью и бархатными амбушюрами. Звук, который '
            'хочется слушать снова и снова.'
        ),
    },
    {
        'name': 'Умные часы Nova Watch 2',
        'category': 'electronics',
        'price': '12490.00',
        'old_price': '14990.00',
        'quantity': 15,
        'rating': '4.8',
        'reviews_count': 218,
        'is_featured': True,
        'image': 'watch.svg',
        'description': (
            'Яркий AMOLED-экран, пульсометр, кислород в крови, GPS и более 100 '
            'спортивных режимов. Держат заряд до 10 дней и выглядят безупречно.'
        ),
    },
    {
        'name': 'Портативная колонка BoomBox Mini',
        'category': 'electronics',
        'price': '3490.00',
        'old_price': None,
        'quantity': 38,
        'rating': '4.7',
        'reviews_count': 156,
        'is_featured': False,
        'image': 'speaker.svg',
        'description': (
            'Компактная колонка с мощным басом, защитой IPX7 и 16 часами работы. '
            'Идеальный спутник для прогулок и вечеринок на открытом воздухе.'
        ),
    },
    {
        'name': 'Камера InstaSnap 4K',
        'category': 'electronics',
        'price': '18900.00',
        'old_price': '21900.00',
        'quantity': 7,
        'rating': '4.8',
        'reviews_count': 94,
        'is_featured': False,
        'image': 'camera.svg',
        'description': (
            'Компактная экшн-камера для съёмки в 4K/60fps, стабилизация HyperSteady, '
            'водонепроницаемый корпус до 10 метров и сенсорный дисплей.'
        ),
    },
    {
        'name': 'Кроссовки AeroRun Volt',
        'category': 'fashion',
        'price': '6490.00',
        'old_price': '8490.00',
        'quantity': 30,
        'rating': '4.8',
        'reviews_count': 273,
        'is_featured': True,
        'image': 'sneakers.svg',
        'description': (
            'Лёгкие беговые кроссовки с амортизирующей подошвой и дышащим верхом '
            'из переработанного трикотажа. Энергия в каждом шаге.'
        ),
    },
    {
        'name': 'Рюкзак Urban Flex 20L',
        'category': 'fashion',
        'price': '4290.00',
        'old_price': None,
        'quantity': 42,
        'rating': '4.6',
        'reviews_count': 88,
        'is_featured': False,
        'image': 'backpack.svg',
        'description': (
            'Городской рюкзак с отделением для ноутбука 16", водоотталкивающей '
            'тканью и скрытым карманом для ценных вещей.'
        ),
    },
    {
        'name': 'Худи Oversize Cloud',
        'category': 'fashion',
        'price': '3990.00',
        'old_price': '4990.00',
        'quantity': 55,
        'rating': '4.7',
        'reviews_count': 131,
        'is_featured': False,
        'image': 'hoodie.svg',
        'description': (
            'Мягкое худи из плотного футера с начёсом, свободный крой оверсайз и '
            'фирменная вышивка SuperCart. Уютно в любой сезон.'
        ),
    },
    {
        'name': 'Настольная лампа Lumen Halo',
        'category': 'home',
        'price': '2990.00',
        'old_price': None,
        'quantity': 19,
        'rating': '4.9',
        'reviews_count': 64,
        'is_featured': False,
        'image': 'lamp.svg',
        'description': (
            'Стильная LED-лампа с тремя режимами света, плавной регулировкой '
            'яркости и беспроводной зарядкой в основании.'
        ),
    },
    {
        'name': 'Кружка SmartMug с подогревом',
        'category': 'home',
        'price': '1890.00',
        'old_price': '2390.00',
        'quantity': 60,
        'rating': '4.5',
        'reviews_count': 47,
        'is_featured': False,
        'image': 'mug.svg',
        'description': (
            'Керамическая кружка с подставкой-подогревом: напиток остаётся горячим '
            'до 55 °C, пока вы работаете. Объём 350 мл.'
        ),
    },
    {
        'name': 'Набор ухода Glow Ritual',
        'category': 'beauty',
        'price': '3590.00',
        'old_price': '4290.00',
        'quantity': 26,
        'rating': '4.8',
        'reviews_count': 112,
        'is_featured': False,
        'image': 'skincare.svg',
        'description': (
            'Три шага к сияющей коже: мягкая пенка, сыворотка с витамином C и '
            'увлажняющий крем. Натуральные компоненты и лёгкие текстуры.'
        ),
    },
    {
        'name': 'Массажный роллер Relax',
        'category': 'beauty',
        'price': '1490.00',
        'old_price': None,
        'quantity': 44,
        'rating': '4.6',
        'reviews_count': 39,
        'is_featured': False,
        'image': 'roller.svg',
        'description': (
            'Ручной массажёр для лица и тела с натуральным розовым кварцем. '
            'Снимает напряжение и улучшает микроциркуляцию кожи.'
        ),
    },
    {
        'name': 'Гантели FlexGrip 2×5 кг',
        'category': 'sports',
        'price': '2790.00',
        'old_price': None,
        'quantity': 21,
        'rating': '4.7',
        'reviews_count': 58,
        'is_featured': False,
        'image': 'dumbbell.svg',
        'description': (
            'Виниловые гантели с нескользящим покрытием и удобным хватом. '
            'Подходят для домашних тренировок и кардио.'
        ),
    },
    {
        'name': 'Коврик для йоги ZenFlow',
        'category': 'sports',
        'price': '2190.00',
        'old_price': None,
        'quantity': 33,
        'rating': '4.8',
        'reviews_count': 76,
        'is_featured': False,
        'image': 'mat.svg',
        'description': (
            'Нескользящий коврик толщиной 6 мм из экологичного TPE с разметкой '
            'для идеального положения рук и ног. В комплекте ремень для переноски.'
        ),
    },
    {
        'name': 'Клавиатура KeyStorm RGB',
        'category': 'gaming',
        'price': '8990.00',
        'old_price': '10490.00',
        'quantity': 12,
        'rating': '4.9',
        'reviews_count': 189,
        'is_featured': True,
        'image': 'keyboard.svg',
        'description': (
            'Механическая клавиатура с переключателями Red, hot-swap, '
            'алюминиевым корпусом и настраиваемой RGB-подсветкой.'
        ),
    },
    {
        'name': 'Мышь HyperGlide Wireless',
        'category': 'gaming',
        'price': '3790.00',
        'old_price': None,
        'quantity': 40,
        'rating': '4.7',
        'reviews_count': 102,
        'is_featured': False,
        'image': 'mouse.svg',
        'description': (
            'Ультралёгкая беспроводная мышь 26 000 DPI с сенсором PixArt, '
            'до 70 часов автономности и подсветкой.'
        ),
    },
    {
        'name': 'Книга «Дизайн привычных вещей»',
        'category': 'books',
        'price': '1290.00',
        'old_price': None,
        'quantity': 50,
        'rating': '4.9',
        'reviews_count': 204,
        'is_featured': False,
        'image': 'book.svg',
        'description': (
            'Классика Дональда Нормана о том, как хороший дизайн делает вещи '
            'понятными и приятными в использовании. Подарочное издание.'
        ),
    },
    {
        'name': 'Конструктор KidsLab Space',
        'category': 'kids',
        'price': '2490.00',
        'old_price': '2990.00',
        'quantity': 27,
        'rating': '4.8',
        'reviews_count': 66,
        'is_featured': False,
        'image': 'toy.svg',
        'description': (
            'Развивающий конструктор из 320 деталей для сборки космической '
            'станции. Развивает инженерное мышление у детей от 6 лет.'
        ),
    },
    {
        'name': 'Плюшевый медведь Bramble',
        'category': 'kids',
        'price': '1690.00',
        'old_price': None,
        'quantity': 35,
        'rating': '4.9',
        'reviews_count': 91,
        'is_featured': False,
        'image': 'teddy.svg',
        'description': (
            'Большой и очень мягкий плюшевый медведь 45 см из гипоаллергенного '
            'материала. Станет лучшим другом для ребёнка.'
        ),
    },
]


class Command(BaseCommand):
    help = 'Создаёт демо-пользователей, товары и примеры заказов SuperCart.'

    @transaction.atomic
    def handle(self, *args, **options):
        admin, created = User.objects.get_or_create(
            username='admin',
            defaults={
                'email': 'admin@supercart.ru',
                'role': User.ADMIN,
                'first_name': 'Алекс',
                'last_name': 'Админов',
                'phone': '+7 900 000-00-01',
                'address': 'Москва, ул. Тверская, 1',
                'is_staff': True,
                'is_superuser': True,
            },
        )
        if created:
            admin.set_password('admin12345')
            admin.save()

        seller, created = User.objects.get_or_create(
            username='seller',
            defaults={
                'email': 'seller@supercart.ru',
                'role': User.SELLER,
                'first_name': 'Мария',
                'last_name': 'Соколова',
                'phone': '+7 900 000-00-02',
                'address': 'Санкт-Петербург, Невский пр., 10',
            },
        )
        if created:
            seller.set_password('seller12345')
            seller.save()

        buyer, created = User.objects.get_or_create(
            username='buyer',
            defaults={
                'email': 'buyer@supercart.ru',
                'role': User.BUYER,
                'first_name': 'Иван',
                'last_name': 'Петров',
                'phone': '+7 900 000-00-03',
                'address': 'Москва, ул. Арбат, 12, кв. 5',
            },
        )
        if created:
            buyer.set_password('buyer12345')
            buyer.save()

        created_products = 0
        for item in PRODUCTS:
            product, was_created = Product.objects.get_or_create(
                name=item['name'],
                defaults={
                    'description': item['description'],
                    'category': item['category'],
                    'price': Decimal(item['price']),
                    'old_price': (
                        Decimal(item['old_price']) if item['old_price'] else None
                    ),
                    'seller': seller,
                    'image_url': f'/static/storefront/img/products/{item["image"]}',
                    'quantity': item['quantity'],
                    'rating': Decimal(item['rating']),
                    'reviews_count': item['reviews_count'],
                    'is_featured': item['is_featured'],
                    'is_active': True,
                },
            )
            if was_created:
                created_products += 1

        if not Order.objects.exists():
            first = Product.objects.filter(name='Наушники SuperPulse Pro').first()
            second = Product.objects.filter(name='Кружка SmartMug с подогревом').first()
            if first and second:
                order = Order.objects.create(
                    user=buyer,
                    status=Order.DELIVERED,
                    full_name='Иван Петров',
                    phone='+7 900 000-00-03',
                    address='ул. Арбат, 12, кв. 5',
                    city='Москва',
                    postal_code='119002',
                    payment_method='card',
                    total_price=first.price + second.price * 2,
                )
                OrderItem.objects.create(
                    order=order, product=first, product_name=first.name,
                    product_image=first.get_image(), unit_price=first.price, quantity=1,
                )
                OrderItem.objects.create(
                    order=order, product=second, product_name=second.name,
                    product_image=second.get_image(), unit_price=second.price, quantity=2,
                )

                pending = Order.objects.create(
                    user=buyer,
                    status=Order.PENDING,
                    full_name='Иван Петров',
                    phone='+7 900 000-00-03',
                    address='ул. Арбат, 12, кв. 5',
                    city='Москва',
                    payment_method='cash',
                    total_price=Product.objects.get(name='Книга «Дизайн привычных вещей»').price,
                )
                book = Product.objects.get(name='Книга «Дизайн привычных вещей»')
                OrderItem.objects.create(
                    order=pending, product=book, product_name=book.name,
                    product_image=book.get_image(), unit_price=book.price, quantity=1,
                )

        self.stdout.write(self.style.SUCCESS(
            f'SuperCart готов: добавлено товаров — {created_products}, '
            f'всего товаров — {Product.objects.count()}.'
        ))
        self.stdout.write('  admin  / admin12345   (администратор)')
        self.stdout.write('  seller / seller12345  (продавец)')
        self.stdout.write('  buyer  / buyer12345   (покупатель)')
