"""Create/verify only the configured treeless provisioning account using Gramps."""

import contextlib
import io
import json
import logging
import os
import pathlib
import sys


def bootstrap():
    value = json.load(sys.stdin)
    username = value["username"]
    password = value["password"]
    if not isinstance(username, str) or not username.strip():
        raise ValueError("Missing username")
    if not isinstance(password, str) or len(password) < 24:
        raise ValueError("Missing strong password")

    # Docker exec does not inherit the entrypoint's generated secret. Use the
    # running native server's Gramps configuration, never another user database.
    found = False
    for process in pathlib.Path("/proc").iterdir():
        if not process.name.isdigit() or int(process.name) == os.getpid():
            continue
        try:
            arguments = (process / "cmdline").read_bytes().split(b"\0")
            if not any(b"gunicorn" in argument for argument in arguments[:2]):
                continue
            for item in (process / "environ").read_bytes().split(b"\0"):
                key, separator, data = item.partition(b"=")
                if separator and key.startswith(b"GRAMPS"):
                    os.environ[key.decode()] = data.decode()
            found = True
            break
        except OSError:
            continue
    if not found or os.environ.get("GRAMPSWEB_TREE") != "*":
        raise RuntimeError("Running multi-tree server required")

    from gramps_webapi.app import create_app
    from gramps_webapi.auth import User, add_user, user_db, verify_password
    from gramps_webapi.auth.const import ROLE_ADMIN

    app = create_app()
    with app.app_context():
        user_db.create_all()
        user = user_db.session.query(User).filter_by(name=username).scalar()
        if user is not None:
            if (
                user.role != ROLE_ADMIN
                or user.tree is not None
                or not verify_password(password, user.pwhash)
            ):
                raise RuntimeError("Existing account does not match")
            return "Existing provisioning account matches; no account was changed."
        add_user(username, password, "Platform provisioning service", None, ROLE_ADMIN, None)
        return "Dedicated provisioning account created using native Gramps."


if __name__ == "__main__":
    # Never expose library exceptions, database URLs, submitted credentials or
    # native diagnostics in deployment output.
    logging.disable(logging.CRITICAL)
    try:
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            result = bootstrap()
    except Exception:
        print(
            "Provisioning setup failed. Check the native configuration and the configured account; "
            "existing accounts are never overwritten.",
            file=sys.stderr,
        )
        sys.exit(1)
    print(result)
