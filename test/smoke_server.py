#!/usr/bin/env python3
"""
Prompt Forge - server smoke test.

Starts one of the local servers on a free port, checks static serving, content
types, path-traversal protection and every /api/enhance failure path, then
shuts it down. The port is chosen by the OS and the server must identify
itself as "prompt-forge", so a foreign service can never answer for it:

    python test/smoke_server.py            # tests server.py
    python test/smoke_server.py node       # tests server.js
"""

import json
import os
import signal
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOST = "127.0.0.1"


def free_port():
    """Ask the OS for a port nobody owns, so a foreign service can never answer for us."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.bind((HOST, 0))
        return probe.getsockname()[1]


PORT = int(os.environ.get("PROMPT_FORGE_TEST_PORT") or free_port())
BASE = "http://%s:%d" % (HOST, PORT)

passed = 0
failed = 0


def check(label, condition, detail=""):
    global passed, failed
    if condition:
        passed += 1
        print("  ok   " + label)
    else:
        failed += 1
        print("  FAIL %s  %s" % (label, detail))


def get(path):
    request = urllib.request.Request(BASE + path, method="GET")
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            return response.status, response.headers.get("Content-Type", ""), response.read()
    except urllib.error.HTTPError as error:
        return error.code, error.headers.get("Content-Type", ""), error.read()
    except Exception as error:  # noqa: BLE001
        return 0, "", str(error).encode("utf-8")


def post(path, payload, base=None):
    body = payload if isinstance(payload, bytes) else json.dumps(payload).encode("utf-8")
    request = urllib.request.Request(
        (base or BASE) + path, data=body, method="POST",
        headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            return response.status, json.loads(response.read().decode("utf-8", "replace"))
    except urllib.error.HTTPError as error:
        raw = error.read().decode("utf-8", "replace")
        try:
            return error.code, json.loads(raw)
        except json.JSONDecodeError:
            return error.code, {"raw": raw}
    except Exception as error:  # noqa: BLE001
        return 0, {"raw": str(error)}


def wait_for_server(process):
    """True only when a server identifying itself as prompt-forge answers."""
    for _ in range(80):
        if process.poll() is not None:
            return False
        try:
            with urllib.request.urlopen(BASE + "/api/health", timeout=1) as response:
                payload = json.loads(response.read().decode("utf-8", "replace"))
                if payload.get("service") == "prompt-forge":
                    return True
        except Exception:  # noqa: BLE001 - wrong port, half-open socket, foreign app, ...
            time.sleep(0.25)
    return False


def main():
    which = sys.argv[1].lower() if len(sys.argv) > 1 else "python"
    if which not in ("python", "node"):
        print("usage: python test/smoke_server.py [python|node]")
        return 2

    if which == "node":
        command = ["node", os.path.join(ROOT, "server.js")]
    else:
        command = [sys.executable or "python", os.path.join(ROOT, "server.py")]

    env = dict(os.environ)
    env["PROMPT_FORGE_PORT"] = str(PORT)
    env["PROMPT_FORGE_HOST"] = HOST
    env.pop("PROMPT_FORGE_API_KEY", None)
    env.pop("OPENAI_API_KEY", None)

    print("starting %s server on %s" % (which, BASE))
    flags = 0x08000000 if os.name == "nt" else 0  # CREATE_NO_WINDOW
    process = subprocess.Popen(command, cwd=ROOT, env=env, stdout=subprocess.PIPE,
                               stderr=subprocess.STDOUT, creationflags=flags)
    try:
        if not wait_for_server(process):
            output = b""
            try:
                process.kill()
                output = process.communicate(timeout=5)[0] or b""
            except Exception:  # noqa: BLE001
                pass
            print("server never identified itself as prompt-forge on %s." % BASE)
            print("The port may be owned by another program. Server output follows:")
            print(output.decode("utf-8", "replace")[:2000])
            return 1

        print("\nstatic serving")
        status, ctype, body = get("/")
        check("GET / returns 200", status == 200, str(status))
        check("index.html is served as HTML", "text/html" in ctype, ctype)
        check("index declares the app root", b"Prompt Forge" in body, "brand string missing")

        for asset, needle in [("/js/enhancer.js", b"PromptForge"), ("/js/app.js", b"readOptions"),
                              ("/js/api.js", b"STRUCTURE_SPEC"), ("/js/examples.js", b"category"),
                              ("/assets/styles.css", b"--accent")]:
            status, ctype, body = get(asset)
            check("GET %s is 200" % asset, status == 200, str(status))
            check("%s content type is sane" % asset, "javascript" in ctype or "css" in ctype or "text" in ctype, ctype)
            check("%s body intact" % asset, needle in body, "expected to find " + needle.decode())

        status, _ctype, _body = get("/does-not-exist.html")
        check("missing file returns 404", status == 404, str(status))

        status, _ctype, _body = get("/assets/../../../Windows/win.ini")
        check("plain traversal is refused", status in (400, 403, 404), str(status))
        status, _ctype, _body = get("/%2e%2e%2f%2e%2e%2fWindows/win.ini")
        check("encoded traversal is refused", status in (400, 403, 404), str(status))
        status, _ctype, _body = get("/js/../server.py")
        check("normalised traversal stays inside the project", status in (200, 404), str(status))

        # Regression: an uncaught URIError here used to exit the whole process
        # (node) or answer 404 instead of 400 (python) - the servers must agree.
        status, ctype, body = get("/%")
        check("malformed percent-escape returns 400", status == 400, str(status))
        check("malformed percent-escape answers JSON with ok",
              "json" in ctype and b'"ok"' in body, "%s %s" % (ctype, body[:80]))
        status, _ctype, _body = get("/%E0%A4%A")
        check("truncated UTF-8 escape returns 400", status == 400, str(status))
        status, ctype, body = get("/api/health")
        alive = json.loads(body.decode()) if status == 200 else {}
        check("server survives a malformed request target",
              status == 200 and alive.get("service") == "prompt-forge", "%s %s" % (status, body[:80]))

        print("\napi")
        status, _ctype, body = get("/api/health")
        health = json.loads(body.decode())
        check("health reports ok", status == 200 and health.get("ok") is True, body.decode()[:120])
        check("health reports no key when none is set", health.get("keyConfigured") is False, body.decode()[:120])

        status, payload = post("/api/enhance", {"user": "   "})
        check("blank prompt is rejected with 400", status == 400, "%s %s" % (status, payload))
        status, payload = post("/api/enhance", {})
        check("missing user field is rejected with 400", status == 400, "%s %s" % (status, payload))
        status, payload = post("/api/enhance", b"not json at all{")
        check("malformed JSON is rejected with 400", status == 400, "%s %s" % (status, payload))
        status, payload = post("/api/enhance", {"user": "improve this prompt"})
        check("no key configured answers 503 with guidance",
              status == 503 and "key" in json.dumps(payload).lower(), "%s %s" % (status, payload))
        status, payload = post("/api/nope", {"user": "x"})
        check("unknown endpoint returns 404", status == 404, str(status))

        # Regression: these used to raise inside the handler (python: an
        # uncaught ValueError traceback + dead socket; node: NaN reaching the
        # upstream). Both must answer clean JSON and stay alive.
        for label, body in [
            ("string temperature", {"user": "x", "temperature": "not-a-number"}),
            ("null temperature", {"user": "x", "temperature": None}),
            ("string max_tokens", {"user": "x", "max_tokens": "abc"}),
            ("zero max_tokens", {"user": "x", "max_tokens": 0}),
        ]:
            status, payload = post("/api/enhance", body)
            check("%s answered with JSON, not a crash" % label,
                  status in (400, 502, 503) and isinstance(payload, dict)
                  and "ok" in payload, "%s %s" % (status, payload))

        status, _ctype, _body = get("/api/health")
        check("server survives bad coercion inputs", status == 200, str(status))

        print("\n" + "-" * 56)
        print("  %d passed, %d failed" % (passed, failed))
        print("-" * 56)
        return 1 if failed else 0
    finally:
        try:
            if os.name == "nt":
                subprocess.call(["taskkill", "/F", "/T", "/PID", str(process.pid)],
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            else:
                process.send_signal(signal.SIGTERM)
                process.wait(timeout=5)
        except Exception as error:  # noqa: BLE001
            print("cleanup note:", error)


if __name__ == "__main__":
    sys.exit(main())
