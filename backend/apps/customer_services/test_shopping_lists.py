from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.catalog.models import Category, Product
from .models import ShoppingList


class ShoppingListTests(APITestCase):
    url = "/api/v1/account/shopping-lists/"

    def setUp(self):
        self.customer = User.objects.create_user(phone="9000000171")
        self.other = User.objects.create_user(phone="9000000172")
        self.client.force_authenticate(self.customer)
        category = Category.objects.create(name="Grains", slug="grains")
        self.rice = Product.objects.create(
            category=category, name="Rice", slug="rice", sku="RICE", stock=2, price="100",
        )
        self.items = [{"product_id": self.rice.pk, "quantity": 5}]
        self.saved = ShoppingList.objects.create(customer=self.customer, name="Weekly", items=self.items)
        self.detail = f"{self.url}{self.saved.pk}/"

    def test_summary_and_edits_are_private(self):
        ShoppingList.objects.create(customer=self.other, name="Other", items=[])
        response = self.client.get(self.url, {"summary": "1"})
        self.assertEqual(response.data["results"], [{"id": self.saved.pk, "name": "Weekly"}])
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.patch(self.detail, {"name": "Changed"}, format="json").status_code, 404)
        self.saved.refresh_from_db()
        self.assertEqual(self.saved.name, "Weekly")

    def test_partial_stock_does_not_change_requested_quantity(self):
        data = self.client.get(self.detail).data
        self.assertEqual(data["items"], self.items)
        self.assertEqual(data["products"][0]["quantity"], 2)
        updated = self.client.patch(self.detail, {
            "name": "Monthly", "expected_updated_at": data["updated_at"],
        }, format="json")
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data["name"], "Monthly")
        self.assertEqual(updated.data["items"], self.items)
        cleared = self.client.patch(self.detail, {"items": []}, format="json")
        self.assertEqual(cleared.data["items"], [])

    def test_out_of_stock_suggestions_do_not_expose_hidden_or_expired_products(self):
        self.rice.stock = 0
        self.rice.save()
        data = self.client.get(self.detail).data
        self.assertEqual(data["products"], [])
        self.assertEqual(data["unavailable"], [
            {"id": self.rice.pk, "name": "Rice", "category": self.rice.category_id},
        ])
        self.rice.best_before = timezone.localdate() - timedelta(days=1)
        self.rice.save()
        self.assertEqual(self.client.get(self.detail).data["unavailable"], [])
        self.rice.best_before = None
        self.rice.is_active = False
        self.rice.save()
        self.assertEqual(self.client.get(self.detail).data["unavailable"], [])

    def test_stale_or_invalid_patch_preserves_items(self):
        version = self.client.get(self.detail).data["updated_at"]
        ShoppingList.objects.filter(pk=self.saved.pk).update(updated_at=timezone.now() + timedelta(days=1))
        stale = self.client.patch(self.detail, {"items": [], "expected_updated_at": version}, format="json")
        self.assertEqual(stale.status_code, 409)
        for lines in [[{"product_id": self.rice.pk}], self.items * 2, [{"product_id": self.rice.pk, "quantity": 100}]]:
            response = self.client.patch(self.detail, {"items": lines}, format="json")
            self.assertEqual(response.status_code, 400)
        self.saved.refresh_from_db()
        self.assertEqual(self.saved.items, self.items)
