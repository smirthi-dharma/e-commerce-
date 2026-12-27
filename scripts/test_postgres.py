"""Run Django tests on a disposable PostgreSQL instance without using the app database."""
import argparse
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]


def run_tests(env, labels):
    return subprocess.call(
        [sys.executable, "manage.py", "test", "--settings=config.postgres_test_settings",
         "--noinput", *labels],
        cwd=ROOT / "backend", env=env,
    )


def with_compose(env, labels):
    # A unique project prevents teardown from touching another local stack.
    compose = ["docker", "compose", "-p", f"pandiyan-test-{secrets.token_hex(6)}",
               "-f", str(ROOT / "compose.test.yaml")]
    try:
        subprocess.run([*compose, "up", "--wait", "--wait-timeout", "90"], env=env, check=True)
        return run_tests(env, labels)
    finally:
        subprocess.run([*compose, "down", "--volumes"], env=env, check=True)


def with_local_postgres(env, labels, bin_dir):
    with TemporaryDirectory(prefix="pandiyan-test-") as temp:
        data = Path(temp) / "data"
        password = Path(temp) / "password"
        password.write_text(env["STORE_TEST_PASSWORD"] + "\n", encoding="ascii")
        subprocess.run([
            bin_dir / "initdb", "-D", data, "--encoding=UTF8", "--locale=C",
            "--username=store_test", "--auth=scram-sha-256", "--pwfile", password,
        ], check=True)
        ctl = [bin_dir / "pg_ctl", "-D", data, "-w"]
        options = f"-h 127.0.0.1 -p {env['STORE_TEST_PORT']}"
        subprocess.run([*ctl, "-l", Path(temp) / "server.log", "-o", options, "start"], check=True)
        try:
            return run_tests(env, labels)
        finally:
            subprocess.run([*ctl, "-m", "fast", "stop"], check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pg-bin", type=Path, help="Use local PostgreSQL binaries instead of Docker Compose")
    parser.add_argument("labels", nargs="*", help="Optional Django test labels")
    args = parser.parse_args()
    if not args.pg_bin and not shutil.which("docker"):
        parser.error("Install Docker Compose or pass --pg-bin with the PostgreSQL bin directory.")

    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    env = dict(os.environ, DJANGO_DEBUG="True", DATABASE_URL="", POSTGRES_URL="",
               STORE_TEST_PORT=str(port), STORE_TEST_PASSWORD=secrets.token_urlsafe(24))
    if args.pg_bin:
        return with_local_postgres(env, args.labels, args.pg_bin.resolve())
    return with_compose(env, args.labels)


if __name__ == "__main__":
    sys.exit(main())
