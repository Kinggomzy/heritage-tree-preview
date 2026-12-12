"""Probe this container's native Celery worker without exposing its secret."""
import os
from pathlib import Path
import socket
import sys


def main():
    try:
        # Docker exec/health processes do not inherit exports made by the entrypoint.
        if not os.environ.get("GRAMPSWEB_SECRET_KEY"):
            os.environ["GRAMPSWEB_SECRET_KEY"] = Path("/app/secret/secret").read_text().strip()
        from gramps_webapi.celery import celery

        destination = f"celery@{socket.gethostname()}"
        response = celery.control.inspect(destination=[destination], timeout=3).ping()
        return 0 if response and response.get(destination, {}).get("ok") == "pong" else 1
    except Exception:
        return 1


if __name__ == "__main__":
    sys.exit(main())
