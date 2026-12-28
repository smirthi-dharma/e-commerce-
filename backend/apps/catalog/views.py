from rest_framework import filters, permissions, viewsets
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.pagination import PageNumberPagination
from django.db.models import Q
from django.db.models.functions import Coalesce
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response
from drf_spectacular.utils import extend_schema
from datetime import datetime, time, timedelta
from django.db.models import Avg, Case, Count, DecimalField, Exists, F, IntegerField, Max, Min, OuterRef, Subquery, Sum, Value, When
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework.exceptions import PermissionDenied
from .models import Category, Product
from .permissions import IsStoreAdmin
from .serializers import AdminProductSerializer, CategorySerializer, ProductSerializer, PublicCategorySerializer

class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    def get_queryset(self):
        from .availability import sale_date_filter
        return super().get_queryset().filter(Exists(Product.objects.filter(category_id=OuterRef("pk"), is_active=True, stock__gt=0).filter(sale_date_filter())))
    queryset = Category.objects.filter(
        is_active=True,
    ).filter(
        Exists(Product.objects.filter(
            category_id=OuterRef("pk"),
            is_active=True,
            stock__gt=0,
        ))
    )
    serializer_class = PublicCategorySerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None

class ProductPagination(PageNumberPagination):
    page_size = 12
    page_size_query_param = "page_size"
    max_page_size = 100

    def get_paginated_response(self, data):
        response = super().get_paginated_response(data)
        response.data["page_size"] = self.get_page_size(self.request)
        response.data["total_pages"] = self.page.paginator.num_pages
        return response


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Product.objects.filter(
        is_active=True,
        category__is_active=True,
        stock__gt=0,
    ).select_related("category")
    serializer_class = ProductSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = ProductPagination
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    search_fields = ["name", "description", "category__name"]
    ordering_fields = ["name", "price"]
    ordering = ["-is_featured", "name", "pk"]
    filterset_fields = ["category", "is_featured", "brand", "variant_group"]

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "detail": self.action == "retrieve"}

    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        response.data["brands"] = list(Product.objects.filter(is_active=True, stock__gt=0, category__is_active=True).exclude(brand="").order_by("brand").values_list("brand", flat=True).distinct()[:100])
        return response


    def get_queryset(self):
        from .availability import sale_date_filter
        queryset = super().get_queryset().filter(sale_date_filter())
        self.ordering = ["-is_featured", "name", "pk"]
        query = self.request.query_params.get("search", "").strip()[:200]
        if query:
            from .search import search_products
            queryset = search_products(queryset, query)
            self.ordering = ["search_rank", "-is_featured", "name", "pk"]
        collection = self.request.query_params.get("collection")
        ids = self.request.query_params.get("ids")
        if ids:
            selected = [int(value) for value in ids.split(",")[:100] if value.isdigit()]
            queryset = queryset.filter(pk__in=selected)
        if collection == "buy-again":
            if not self.request.user.is_authenticated:
                return queryset.none()
            from apps.orders.models import OrderItem
            purchased = OrderItem.objects.filter(order__customer=self.request.user, order__status="delivered").values("product_id").annotate(units=Sum("quantity")).order_by("-units")[:50]
            queryset = queryset.filter(pk__in=[row["product_id"] for row in purchased])
        if collection == "deals":
            queryset = queryset.filter(Q(mrp_is_sample=False, mrp__gt=F("price")) | Q(regular_price__gt=F("price")))
        if self.request.query_params.get("collection") == "fast-moving":
            from apps.orders.models import OrderItem
            from django.db.models import Subquery, IntegerField
            sales = OrderItem.objects.filter(
                product_id=OuterRef("pk"), order__status="delivered",
                order__created_at__gte=timezone.now() - timedelta(days=30),
            ).values("product_id").annotate(units=Sum("quantity")).values("units")
            queryset = queryset.annotate(sold_units=Coalesce(Subquery(sales, output_field=IntegerField()), 0)).filter(sold_units__gt=0)
            self.ordering = ["-sold_units", "name", "pk"]
        if self.request.query_params.get("collection") == "referral":
            from apps.referrals.services import effective_commission_rates
            from apps.referrals.models import ReferralProgram
            rates = effective_commission_rates(ReferralProgram.current())
            queryset = queryset.filter(category_id__in={rate["category_id"] for rate in rates if rate["amount"] > 0})
        if self.action == "list" and self._wants_grouped_variants(bool(ids), collection):
            queryset = group_variants(queryset)
        return queryset

    def _wants_grouped_variants(self, has_ids, collection):
        # Opt-in, so a lookup of exact products (reorder, recently viewed, buy again) still returns each one.
        params = self.request.query_params
        return params.get("group_variants") in {"1", "true"} and not has_ids and collection != "buy-again" and not params.get("variant_group")


def group_variants(queryset):
    """Keep one product per variant group: the cheapest one that matches the current filters.

    Products without a group are all kept. Each kept product is annotated with how many
    variants of its group a shopper can buy, and their lowest and highest price.
    """
    from .availability import sale_date_filter
    cheapest = queryset.filter(variant_group=OuterRef("variant_group")).order_by("price", "pk").values("pk")[:1]
    siblings = Product.objects.filter(
        sale_date_filter(), variant_group=OuterRef("variant_group"),
        is_active=True, category__is_active=True, stock__gt=0,
    ).order_by().values("variant_group")
    grouped = Q(variant_group__gt="")

    def per_group(aggregate, output_field=None):
        return Case(When(grouped, then=Subquery(siblings.annotate(value=aggregate).values("value")[:1], output_field=output_field)), default=Value(None), output_field=output_field)

    money = DecimalField(max_digits=10, decimal_places=2)
    return queryset.filter(Q(variant_group="") | Q(pk=Subquery(cheapest))).annotate(
        variant_count=per_group(Count("pk"), IntegerField()),
        variant_price_min=per_group(Min("price"), money),
        variant_price_max=per_group(Max("price"), money),
    )

MAX_VARIANTS_PER_REQUEST = 50
PACK_SIZE_ATTRIBUTES = {"weight", "quantity", "volume", "pack size", "pack", "size (weight)"}


def _json_value(raw, default):
    import json
    if raw in (None, ""):
        return default
    if isinstance(raw, (dict, list)):
        return raw
    try:
        return json.loads(raw)
    except (TypeError, ValueError):
        return None


def _unique_slug(base, taken):
    from django.utils.text import slugify
    root = (slugify(base) or "product")[:160]
    slug, counter = root, 2
    while slug in taken or Product.objects.filter(slug=slug).exists():
        slug, counter = f"{root}-{counter}", counter + 1
    taken.add(slug)
    return slug


def _new_variant_group(name):
    from django.utils.text import slugify
    root = (slugify(name) or "variants")[:90]
    group, counter = root, 2
    while Product.objects.filter(variant_group=group).exists():
        group, counter = f"{root}-{counter}", counter + 1
    return group


class AdminProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.select_related("category").all()
    serializer_class = AdminProductSerializer
    permission_classes = [IsStoreAdmin]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ["variant_group"]
    search_fields = ["name", "sku"]

    @action(detail=False, methods=["post"], url_path="bulk-variants")
    def bulk_variants(self, request):
        """Create one product per variant (e.g. every size x colour) in a single all-or-nothing step.

        `product` holds the fields every variant shares; `variants` lists what differs:
        `variant_options`, `sku`, `price`, `mrp`, `stock` and optionally `pack_size` or `image_url`.
        A shared `image` upload applies to every variant unless `variant_image_<n>` replaces it.
        """
        from django.db import transaction
        from .serializers import clean_variant_options
        from rest_framework.exceptions import ValidationError as DRFValidationError
        shared = _json_value(request.data.get("product"), {})
        rows = _json_value(request.data.get("variants"), [])
        if not isinstance(shared, dict):
            return Response({"product": ["Send the shared product details as an object."]}, status=400)
        if not isinstance(rows, list) or not rows:
            return Response({"variants": ["Add at least one variant."]}, status=400)
        if len(rows) > MAX_VARIANTS_PER_REQUEST:
            return Response({"variants": [f"Add at most {MAX_VARIANTS_PER_REQUEST} variants at a time."]}, status=400)
        name = str(shared.get("name") or "").strip()
        if not name:
            return Response({"name": ["Enter the product name."]}, status=400)

        errors, seen_options, seen_skus, cleaned_rows = {}, set(), set(), []
        for index, row in enumerate(rows):
            if not isinstance(row, dict):
                errors[index] = {"variant": ["Each variant must be an object."]}
                continue
            try:
                options = clean_variant_options(row.get("variant_options"))
            except DRFValidationError as error:
                errors[index] = {"variant_options": error.detail}
                continue
            if not options:
                errors[index] = {"variant_options": ["Choose at least one option for this variant."]}
                continue
            key = tuple(sorted((k.casefold(), v.casefold()) for k, v in options.items()))
            if key in seen_options:
                errors[index] = {"variant_options": ["This combination is listed twice."]}
                continue
            seen_options.add(key)
            sku = str(row.get("sku") or "").strip()
            if sku and sku.casefold() in seen_skus:
                errors[index] = {"sku": ["Each variant needs its own SKU."]}
                continue
            seen_skus.add(sku.casefold())
            cleaned_rows.append((index, row, options))
        if errors:
            return Response({"variants": errors}, status=400)

        group = str(shared.get("variant_group") or "").strip() or _new_variant_group(name)
        shared_image = request.FILES.get("image")
        blocked = {"id", "variants", "variant_options", "variant_group", "name", "slug", "image", "remove_image"}
        base = {key: value for key, value in shared.items() if key not in blocked}
        taken_slugs, created = set(), []
        from apps.customer_services.views import audit_admin_change
        with transaction.atomic():
            for index, row, options in cleaned_rows:
                label = " / ".join(options.values())
                pack_size = row.get("pack_size")
                if not pack_size:
                    pack_size = next((value for attr, value in options.items() if attr.casefold() in PACK_SIZE_ATTRIBUTES), base.get("pack_size", ""))
                data = {**base, **{key: row[key] for key in ("sku", "price", "mrp", "stock", "regular_price", "wholesale_price", "wholesale_min_quantity", "image_url") if key in row}}
                data.update(name=f"{name} – {label}"[:150], slug=_unique_slug(f"{name} {label}", taken_slugs), variant_group=group, variant_options=options, pack_size=pack_size or "")
                image = request.FILES.get(f"variant_image_{index}") or shared_image
                if image:
                    image.seek(0)
                    data["image"] = image
                serializer = AdminProductSerializer(data=data, context=self.get_serializer_context())
                if not serializer.is_valid():
                    errors[index] = serializer.errors
                    continue
                product = serializer.save()
                audit_admin_change(request, product, "create", {"sku": product.sku, "variant_group": group})
                created.append(product)
            if errors:
                transaction.set_rollback(True)
                return Response({"variants": errors}, status=400)
        return Response({"variant_group": group, "products": AdminProductSerializer(created, many=True, context=self.get_serializer_context()).data}, status=201)

    def destroy(self, request, *args, **kwargs):
        product = self.get_object()
        from apps.customer_services.views import audit_admin_change
        from django.db.models.deletion import ProtectedError
        audit_admin_change(request, product, "remove", {"sku": product.sku})
        from apps.orders.models import OrderItem
        if OrderItem.objects.filter(product=product).exists():
            product.is_active = False
            product.save(update_fields=["is_active"])
            return Response(status=204)
        try:
            product.delete()
        except ProtectedError:
            product.is_active = False
            product.save(update_fields=["is_active"])
        return Response(status=204)

    def perform_create(self, serializer):
        product = serializer.save()
        from apps.customer_services.views import audit_admin_change
        audit_admin_change(self.request, product, "create", {"sku": product.sku})

    def perform_update(self, serializer):
        product = serializer.save()
        from apps.customer_services.views import audit_admin_change
        audit_admin_change(self.request, product, "update", {key: str(value.pk) if hasattr(value, "pk") else str(value) for key, value in serializer.validated_data.items()})

class AdminCategoryViewSet(viewsets.ModelViewSet):
    pagination_class = None
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsStoreAdmin]

    def destroy(self, request, *args, **kwargs):
        category = self.get_object()
        if category.products.exists():
            return Response({"detail": "Move or remove this category's products first, or deactivate the category."}, status=400)
        from apps.customer_services.views import audit_admin_change
        audit_admin_change(request, category, "remove", {"name": category.name})
        from django.db.models.deletion import ProtectedError
        try:
            category.delete()
        except ProtectedError:
            return Response({"detail": "This category is used in order history. Deactivate it instead."}, status=400)
        return Response(status=204)

    def _validate_referral_eligibility_permission(self, serializer):
        if "referral_rewards_enabled" not in serializer.validated_data:
            return
        user = self.request.user
        if user.role not in {"admin", "super_admin"} and not user.has_perm("referrals.change_referralprogram"):
            raise PermissionDenied("You are not allowed to change category referral eligibility.")

    def perform_create(self, serializer):
        self._validate_referral_eligibility_permission(serializer)
        category = serializer.save()
        from apps.customer_services.views import audit_admin_change
        audit_admin_change(self.request, category, "create", {"name": category.name})

    def perform_update(self, serializer):
        self._validate_referral_eligibility_permission(serializer)
        category = serializer.save()
        from apps.customer_services.views import audit_admin_change
        audit_admin_change(
            self.request,
            category,
            "update",
            {
                key: str(value.pk) if hasattr(value, "pk") else str(value)
                for key, value in serializer.validated_data.items()
            },
        )

@extend_schema(responses={
    "200": {
        "type": "object",
        "properties": {
            "orders": {"type": "integer"},
            "pending_orders": {"type": "integer"},
            "delivered_orders": {"type": "integer"},
            "customers": {"type": "integer"},
            "active_products": {"type": "integer"},
            "low_stock_products": {"type": "integer"},
            "sales_total": {"type": "number"},
            "referrals": {"type": "integer"},
            "rewards_issued": {"type": "integer"},
            "recent_orders": {"type": "array", "items": {"type": "object"}},
        },
    },
})
@api_view(["GET"])
@permission_classes([IsStoreAdmin])
def dashboard(request):
    from apps.orders.models import Order
    from apps.accounts.models import User
    from apps.referrals.models import Referral, ReferralReward
    from apps.customer_services.models import CustomerRequest, ResellerCommission, ResellerPayoutRequest, ReturnRequest, SupportTicket, Refund
    from apps.orders.models import OrderItem

    now = timezone.localtime()
    period = request.query_params.get("period", "last_30_days")
    if period == "all_time":
        start, end = None, None
    elif period == "today":
        start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        end = now
    elif period == "last_7_days":
        start, end = now - timedelta(days=7), now
    elif period == "this_month":
        start, end = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0), now
    elif period == "custom":
        start_date = parse_date(request.query_params.get("start", ""))
        end_date = parse_date(request.query_params.get("end", ""))
        if not start_date or not end_date or start_date > end_date:
            return Response({"detail": "Custom date range requires valid start and end dates."}, status=400)
        start, end = timezone.make_aware(datetime.combine(start_date, time.min)), timezone.make_aware(datetime.combine(end_date + timedelta(days=1), time.min))
    else:
        period = "last_30_days"
        start, end = now - timedelta(days=30), now
    period_orders = Order.objects.all() if period == "all_time" else Order.objects.filter(created_at__gte=start, created_at__lt=end)
    active_orders = period_orders.exclude(status=Order.Status.CANCELLED)
    gross_sales = active_orders.aggregate(total=Sum("total"))["total"] or 0
    product_sales = OrderItem.objects.all() if period == "all_time" else OrderItem.objects.filter(
        order__created_at__gte=start, order__created_at__lt=end,
    )
    product_sales = product_sales.filter(order__status=Order.Status.DELIVERED).values("product_name").annotate(
        quantity=Sum("quantity"),
    ).order_by("-quantity")[:5]
    top_products = list(product_sales)
    financial_allowed = request.user.role in {"admin", "super_admin", "finance_manager"}
    response = {
        "period": period,
        "range": {
            "start": start.isoformat() if start else None,
            "end": end.isoformat() if end else None,
        },
        "orders": period_orders.count(),
        "awaiting_confirmation": period_orders.filter(status=Order.Status.PENDING).count(),
        "confirmed_orders": period_orders.filter(status=Order.Status.CONFIRMED).count(),
        "processing_orders": period_orders.filter(status__in=[Order.Status.PROCESSING, Order.Status.PACKED, Order.Status.PICKED_UP]).count(),
        "out_for_delivery": period_orders.filter(status=Order.Status.OUT_FOR_DELIVERY).count(),
        "delivered_orders": period_orders.filter(status=Order.Status.DELIVERED).count(),
        "cancelled_orders": period_orders.filter(status=Order.Status.CANCELLED).count(),
        "customers": User.objects.filter(role="customer").count(),
        "new_customers": (
            User.objects.filter(role="customer").count()
            if period == "all_time"
            else User.objects.filter(role="customer", date_joined__gte=start, date_joined__lt=end).count()
        ),
        "active_products": Product.objects.filter(is_active=True).count(),
        "low_stock_products": Product.objects.filter(is_active=True, stock__gt=0, stock__lte=F("low_stock_threshold")).count(),
        "out_of_stock_products": Product.objects.filter(is_active=True, stock=0).count(),
        "pending_support_tickets": SupportTicket.objects.filter(status__in=["open", "in_progress"]).count(),
        "pending_requests": CustomerRequest.objects.filter(status__in=["submitted", "in_progress"]).count(),
        "pending_returns": ReturnRequest.objects.filter(status="submitted").count(),
        "referrals": Referral.objects.count(),
        "rewards_issued": ReferralReward.objects.count(),
        "top_products": top_products,
        "recent_orders": list(period_orders.order_by("-created_at").values("id", "order_number", "status", "created_at")[:8]),
        "financials_available": financial_allowed,
    }
    if financial_allowed:
        from apps.referrals.models import WalletLedger
        from apps.customer_services.models import PaymentTransaction
        from apps.referrals.wallet import expire_all_credits
        expire_all_credits()
        ledger = WalletLedger.objects.all()
        payments = PaymentTransaction.objects.filter(status="successful")
        if start:
            ledger = ledger.filter(created_at__gte=start, created_at__lt=end)
            payments = payments.filter(updated_at__gte=start, updated_at__lt=end)
        totals = ledger.aggregate(
            referral_credits=Sum("amount", filter=Q(transaction_type="credit")),
            referral_reversals=Sum("amount", filter=Q(transaction_type="reversal")),
            wallet_redeemed=Sum("amount", filter=Q(transaction_type="redemption")),
            wallet_restored=Sum("amount", filter=Q(transaction_type="restore")),
            wallet_expired=Sum("amount", filter=Q(transaction_type="expiry")),
        )
        response["referral_financials"] = {key: abs(value or 0) for key, value in totals.items()}
        balances = WalletLedger.objects.values("customer_id").annotate(balance=Sum("amount"))
        response["wallet_outstanding"] = balances.filter(balance__gt=0).aggregate(total=Sum("balance"))["total"] or 0
        response["purchasing_customers"] = period_orders.filter(status="delivered").values("customer_id").distinct().count()
        response["delivered_sales"] = period_orders.filter(status="delivered").aggregate(total=Sum("total"))["total"] or 0
        response["cash_collected"] = payments.aggregate(total=Sum("amount"))["total"] or 0
        financial_product_sales = OrderItem.objects.all() if period == "all_time" else OrderItem.objects.filter(
            order__created_at__gte=start, order__created_at__lt=end,
        )
        top_products = list(
            financial_product_sales.filter(order__status=Order.Status.DELIVERED)
            .values("product_name").annotate(quantity=Sum("quantity"), revenue=Sum("line_total"))
            .order_by("-quantity")[:5]
        )
        response["top_products"] = top_products
        response.update({
            "gross_sales": gross_sales,
            "refund_total": (
                Refund.objects.filter(status=Refund.Status.RECORDED).aggregate(total=Sum("amount"))["total"] or 0
                if period == "all_time"
                else Refund.objects.filter(created_at__gte=start, created_at__lt=end, status=Refund.Status.RECORDED).aggregate(total=Sum("amount"))["total"] or 0
            ),
            "average_order_value": active_orders.aggregate(value=Avg("total"))["value"] or 0,
            "pending_commissions": ResellerCommission.objects.filter(status="pending").aggregate(total=Sum("amount"))["total"] or 0,
            "approved_commissions": ResellerCommission.objects.filter(status="approved").aggregate(total=Sum("amount"))["total"] or 0,
            "pending_payouts": ResellerPayoutRequest.objects.filter(status="pending").aggregate(total=Sum("amount"))["total"] or 0,
        })
        response["net_sales"] = gross_sales - response["refund_total"]
        response["recent_orders"] = list(period_orders.order_by("-created_at").values("id", "order_number", "status", "total", "created_at")[:8])
    from apps.customer_services.models import ShoppingActivity
    activity = ShoppingActivity.objects.all()
    if start:
        activity = activity.filter(created_at__gte=start, created_at__lt=end)
    from django.db.models import Count
    response["shopping_activity"] = {row["kind"]:row["count"] for row in activity.values("kind").annotate(count=Count("pk"))}
    response["sales_total"] = response.get("gross_sales", 0)
    return Response(response)
