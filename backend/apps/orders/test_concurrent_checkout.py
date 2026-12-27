"""Exercise checkout with independent connections and real row locks."""
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from threading import Barrier

from django.contrib.auth import get_user_model
from django.db import connections, transaction
from django.test import TransactionTestCase, skipUnlessDBFeature
from rest_framework.exceptions import ValidationError

from apps.catalog.models import Category, Product
from .models import InventoryMovement, Order
from .services import place_order


class ConcurrentCheckoutTests(TransactionTestCase):
    @skipUnlessDBFeature("has_select_for_update")
    def test_only_one_customer_can_buy_the_last_unit(self):
        product = Product.objects.create(
            category=Category.objects.create(name="Pantry", slug="pantry"),
            name="Rice", slug="rice", sku="LAST-RICE", price=Decimal("600"), stock=1,
        )
        users = get_user_model().objects
        buyers = [users.create_user(phone=phone) for phone in ("9876543210", "9876543211")]
        ready = Barrier(2, timeout=15)

        def checkout(buyer_id):
            try:
                with transaction.atomic():
                    buyer = users.get(pk=buyer_id)
                    # Both transactions are open before either tries to reserve the product.
                    ready.wait()
                    place_order(customer=buyer, payload={
                        "customer_name": "Buyer",
                        "phone": buyer.phone,
                        "address": "1 Market Road",
                        "delivery_pin_code": "625531",
                        "items": [{"product_id": product.pk, "quantity": 1}],
                    })
                return "placed"
            except ValidationError as exc:
                return str(exc.detail["items"])
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(checkout, [buyer.pk for buyer in buyers]))

        self.assertCountEqual(results, ["placed", "Not enough stock for Rice."])
        product.refresh_from_db()
        self.assertEqual(product.stock, 0)
        order = Order.objects.get()
        self.assertEqual(order.items.get().quantity, 1)
        movement = InventoryMovement.objects.get()
        self.assertEqual((movement.order_id, movement.product_id, movement.kind, movement.quantity),
                         (order.pk, product.pk, InventoryMovement.Kind.SALE, 1))
