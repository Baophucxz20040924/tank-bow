"""Cross-platform online entrypoint.

Configuration comes from environment variables so systemd, Docker, and a local
shell can use the same command.  The bundled portable launcher remains Windows
only for the offline desktop workflow.
"""
from __future__ import annotations

import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "server"))
os.chdir(ROOT)

os.environ.setdefault("BB_DATABASE", str(ROOT / "data" / "bangbang.sqlite3"))
os.environ.setdefault("BB_ACCELERATION", "auto")

import app


def main() -> None:
    bind = os.environ.get("BB_BIND", "127.0.0.1")
    port = int(os.environ.get("BB_PORT", "18083"))
    native_port = int(os.environ.get("BB_NATIVE_PORT", "49119"))
    https_port = int(os.environ.get("BB_HTTPS_PORT", "18443"))
    argv = [str(ROOT / "server" / "app.py"), "--bind", bind,
            "--port", str(port), "--native-port", str(native_port),
            "--https-port", str(https_port), "--log-level",
            os.environ.get("BB_LOG_LEVEL", "WARNING")]
    if os.environ.get("BB_ENABLE_ADMIN_BUFF", "").lower() in ("1", "true", "yes"):
        argv.append("--enable-admin-buff")
        argv.extend(("--admin-key-file", os.environ.get(
            "BB_ADMIN_KEY", str(ROOT / "data" / "admin_buff.key"))))
    sys.argv = argv
    app.main()


if __name__ == "__main__":
    main()
