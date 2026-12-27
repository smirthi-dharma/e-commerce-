"""Isolated database started by scripts/test_postgres.py, never the app's database."""
import os

from .test_settings import *

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "HOST": "127.0.0.1",
        "PORT": int(os.environ["STORE_TEST_PORT"]),
        "USER": "store_test",
        "PASSWORD": os.environ["STORE_TEST_PASSWORD"],
        "NAME": "postgres",
        "TEST": {"NAME": "test_pandiyan"},
        "DISABLE_SERVER_SIDE_CURSORS": True,
        "OPTIONS": {"sslmode": "disable", "connect_timeout": 5},
    }
}
