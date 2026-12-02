#!/usr/bin/env python3
"""
Prompt Forge - local server.

Two jobs, no dependencies:
  1. Serve the static page (http://localhost:8765)
  2. Proxy POST /api/enhance to an OpenAI-compatible chat endpoint so the API
     key stays in an environment variable instead of the browser.

Usage
    python server.py                       # http://localhost:8765
    $env:PROMPT_FORGE_API_KEY="sk-..."; python server.py          (PowerShell)
    PROMPT_FORGE_API_KEY=sk-... python server.py                   (bash)

Optional environment
    PROMPT_FORGE_API_KEY   key for the upstream provider (falls back to OPENAI_API_KEY)
    PROMPT_FORGE_BASE_URL  default https://api.openai.com/v1
    PROMPT_FORGE_MODEL     default gpt-4o-mini
    PROMPT_FORGE_PORT      default 8765
    PROMPT_FORGE_HOST      default 127.0.0.1
"""

import json
import mimetypes
import os
import posixpath
import re
import socket
import sys
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote

HERE = os.path.dirname(os.path.abspath(__file__))
START_TIME = time.time()
HTML_EXTENSIONS = {".html", ".js", ".css", ".json", ".svg", ".txt", ".map"}

HOST = os.environ.get("PROMPT_FORGE_HOST", "127.0.0.1")
PORT = int(os.environ.get("PROMPT_FORGE_PORT", "8765"))
UPSTREAM_BASE = os.environ.get("PROMPT_FORGE_BASE_URL", "https://api.openai.com/v1").rstrip("/")
DEFAULT_MODEL = os.environ.get("PROMPT_FORGE_MODEL", "gpt-4o-mini")
REQUEST_TIMEOUT = int(os.environ.get("PROMPT_FORGE_TIMEOUT", "90"))

# Simple in-memory rate limiter. Set PROMPT_FORGE_RATE_MAX=0 to disable.
RATE_MAX = int(os.environ.get("PROMPT_FORGE_RATE_MAX", "60"))
RATE_WINDOW = int(os.environ.get("PROMPT_FORGE_RATE_WINDOW", "60"))
REQUEST_COUNTS = {}
# One process-wide lock. ThreadingHTTPServer runs a thread per connection, so a
# Lock() created inside check_rate_limit would guard nothing at all.
RATE_LOCK = threading.Lock()
_LAST_PRUNE = [0.0]


def api_key():
    return os.environ.get("PROMPT_FORGE_API_KEY") or os.environ.get("OPENAI_API_KEY") or ""


def coerce_float(value, default):
    """Accept only a real JSON number. bool/str/null/missing all fall back to
    `default`, exactly as server.js does with `typeof x === 'number'`."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return default
    return float(value)


def coerce_int(value, default):
    """Accept only a positive JSON integer, mirroring server.js
    `Number.isInteger(x) && x > 0`."""
    if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
        return default
    return value


# A percent escape that is not two hex digits. urllib.parse.unquote() passes
# these through as literal characters, where server.js's decodeURIComponent()
# throws - so without this check the two servers disagree about "GET /%".
BAD_PERCENT_ESCAPE = re.compile(r"%(?![0-9A-Fa-f]{2})")


def path_only(request_target):
    """Path portion of a request target: no query string, no fragment - the
    same value the WHATWG URL API yields as `pathname` in server.js."""
    return request_target.split("?", 1)[0].split("#", 1)[0]


def port_busy(host, port):
    """On Windows SO_REUSEADDR lets two servers bind the same port and the OS then
    splits incoming connections between them, so a successful bind proves nothing.
    The only safe check is to try connecting to it first."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.settimeout(0.4)
        return probe.connect_ex((host, port)) == 0


def guess_type(path):
    ctype, encoding = mimetypes.guess_type(path)
    if not ctype:
        ctype = "application/octet-stream"
    if os.path.splitext(path)[1] in HTML_EXTENSIONS and not ctype.startswith("text/"):
        ctype = ctype + "; charset=utf-8"
    elif ctype.startswith("text/"):
        ctype = ctype + "; charset=utf-8"
    return ctype, encoding


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class Handler(BaseHTTPRequestHandler):
    server_version = "PromptForge/1.0"
    protocol_version = "HTTP/1.1"

    # ------------------------------------------------------------- plumbing
    def log_message(self, fmt, *args):
        sys.stderr.write("[pf] %s - %s\n" % (self.address_string(), fmt % args))

    def send_json(self, status, payload, extra_headers=None):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for name, value in (extra_headers or {}).items():
            self.send_header(name, value)
        # drain_body() may have marked this connection unusable; tell the
        # client instead of letting it reuse a socket full of leftover bytes.
        if self.close_connection:
            self.send_header("Connection", "close")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def drain_body(self, cap=1_500_000):
        """Consume and discard an unread request body. protocol_version is
        HTTP/1.1, so answering over unread bytes corrupts the next request
        parsed on this connection (the same reason server.js drains before it
        answers 404). If more than `cap` bytes are declared, stop reading and
        mark the connection for close instead of draining without bound."""
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0:
            return
        remaining = min(length, cap)
        while remaining > 0:
            chunk = self.rfile.read(min(remaining, 65536))
            if not chunk:
                break
            remaining -= len(chunk)
        if length > cap:
            self.close_connection = True

    def read_body(self, limit=1_500_000):
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0:
            return b""
        if length > limit:
            # Consume what we can before refusing, otherwise the unread bytes
            # corrupt the next request on this keep-alive connection.
            self.drain_body(limit)
            raise ValueError("Request body too large.")
        return self.rfile.read(length)

    def check_rate_limit(self):
        """Returns True if the request is allowed, sends 429 and returns False otherwise."""
        if RATE_MAX <= 0:
            return True
        ip = self.client_address[0]
        now = time.time()
        retry_after = 0
        # The lock is shared across every handler thread. Holding it only for
        # the bookkeeping (not the socket write) keeps the counter correct
        # without serialising responses.
        with RATE_LOCK:
            record = REQUEST_COUNTS.get(ip)
            if not record or now > record[1]:
                record = [0, now + RATE_WINDOW]
                REQUEST_COUNTS[ip] = record
            record[0] += 1
            if record[0] > RATE_MAX:
                retry_after = max(1, int(record[1] - now))
            # Drop expired windows at most once per rate window, so a long-lived
            # server does not hold one entry per distinct client forever.
            if now - _LAST_PRUNE[0] >= RATE_WINDOW:
                _LAST_PRUNE[0] = now
                for stale in [key for key, rec in REQUEST_COUNTS.items() if now > rec[1]]:
                    del REQUEST_COUNTS[stale]
        if retry_after:
            # The body has not been read yet; drain it or the next request on
            # this keep-alive connection is parsed from leftover bytes.
            self.drain_body()
            self.send_json(
                429,
                {"ok": False, "error": "Too many requests. Try again in %ds." % retry_after},
                extra_headers={"Retry-After": str(retry_after)},
            )
            return False
        return True

    # ------------------------------------------------------------ static
    def resolve_static(self, url_path):
        """Map a URL path to a file inside HERE, refusing anything that escapes."""
        path = unquote(url_path.split("?", 1)[0].split("#", 1)[0])
        if path in ("", "/"):
            path = "/index.html"
        path = posixpath.normpath(path).lstrip("/")
        target = os.path.realpath(os.path.join(HERE, path.replace("/", os.sep)))
        root = os.path.realpath(HERE)
        if target != root and not target.startswith(root + os.sep):
            return None
        if os.path.isdir(target):
            target = os.path.join(target, "index.html")
        return target if os.path.isfile(target) else None

    def do_GET(self):
        if BAD_PERCENT_ESCAPE.search(path_only(self.path)):
            self.drain_body()
            return self.send_json(400, {"ok": False, "error": "Malformed URL encoding."})
        if self.path.startswith("/api/health"):
            key = api_key()
            return self.send_json(200, {
                "ok": True,
                "service": "prompt-forge",
                "version": "1.0.0",
                "keyConfigured": bool(key),
                "upstream": UPSTREAM_BASE,
                "defaultModel": DEFAULT_MODEL,
                "uptime": time.time() - START_TIME,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            })

        target = self.resolve_static(self.path)
        if not target:
            self.drain_body()
            return self.send_json(404, {"ok": False, "error": "Not found: %s" % self.path})

        try:
            with open(target, "rb") as handle:
                data = handle.read()
        except OSError as error:
            return self.send_json(500, {"ok": False, "error": "Could not read file: %s" % error})

        ctype, _encoding = guess_type(target)
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("X-XSS-Protection", "1; mode=block")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def do_HEAD(self):
        self.do_GET()

    # ------------------------------------------------------------- proxy
    def evren_proxy(self):
        # Only this local page may call this route, and the destination is fixed.
        port = self.server.server_address[1]
        host = self.headers.get('Host', '').lower()
        allowed = {'127.0.0.1:%d' % port, 'localhost:%d' % port, '[::1]:%d' % port}
        if self.client_address[0] not in ('127.0.0.1', '::1') or host not in allowed or self.headers.get('Origin', '').lower() != 'http://' + host:
            return self.send_json(403, {'ok': False, 'error': 'Evren proxy is available only to this local page.'})
        if not self.headers.get('Content-Type', '').lower().startswith('application/json'):
            return self.send_json(415, {'ok': False, 'error': 'Expected JSON.'})
        key = self.headers.get('X-Prompt-Forge-Key', '')
        if not key or len(key) > 8192 or '\r' in key or '\n' in key:
            return self.send_json(400, {'ok': False, 'error': 'Enter a valid Evren API key.'})
        try:
            payload = json.loads(self.read_body().decode('utf-8') or '{}')
            if not isinstance(payload, dict): raise ValueError('Expected an object.')
            action = payload.get('action')
            if action == 'models':
                suffix, body, method = '/models', None, 'GET'
            elif action == 'chat':
                model = str(payload.get('model') or '').strip()
                user = str(payload.get('user') or '').strip()
                if not model or not user: raise ValueError('Model and request are required.')
                messages = []
                if payload.get('system'): messages.append({'role':'system', 'content':str(payload['system'])})
                messages.append({'role':'user', 'content':user})
                body = json.dumps({'model':model, 'messages':messages, 'temperature':coerce_float(payload.get('temperature', 0.4), 0.4), 'max_tokens':coerce_int(payload.get('max_tokens'), 1600)}).encode('utf-8')
                suffix, method = '/chat/completions', 'POST'
            else: raise ValueError('Unknown action.')
        except (ValueError, TypeError, UnicodeDecodeError):
            return self.send_json(400, {'ok': False, 'error': 'Invalid Evren request.'})
        request = urllib.request.Request('https://evren-llmapi.ssyz.org.tr/v1' + suffix, data=body, method=method, headers={'Authorization':'Bearer ' + key, 'Content-Type':'application/json', 'Accept':'application/json'})
        try:
            with urllib.request.build_opener(NoRedirect).open(request, timeout=REQUEST_TIMEOUT) as response:
                data = json.loads(response.read(1500000).decode('utf-8'))
            if action == 'models':
                if not isinstance(data.get('data'), list): raise ValueError('Invalid models response.')
                return self.send_json(200, {'data':[{'id':item['id']} for item in data['data'] if isinstance(item, dict) and isinstance(item.get('id'), str)]})
            choices = data.get('choices') or []
            content = (choices[0].get('message') or {}).get('content') if choices else None
            if not isinstance(content, str) or not content.strip(): raise ValueError('No text response.')
            return self.send_json(200, {'choices':[{'message':{'content':content}}]})
        except urllib.error.HTTPError as error:
            return self.send_json(error.code if 400 <= error.code < 600 else 502, {'error':'Evren returned HTTP %s. Check the key, model, and service access.' % error.code})
        except Exception:
            return self.send_json(502, {'error':'Could not reach Evren or read its response.'})

    def do_POST(self):
        if BAD_PERCENT_ESCAPE.search(path_only(self.path)):
            self.drain_body()
            return self.send_json(400, {"ok": False, "error": "Malformed URL encoding."})
        if self.path.split("?", 1)[0] == "/api/evren":
            if not self.check_rate_limit(): return
            return self.evren_proxy()
        if self.path.split("?", 1)[0] != "/api/enhance":
            self.drain_body()
            return self.send_json(404, {"ok": False, "error": "Unknown endpoint. Use POST /api/enhance."})
        if not self.check_rate_limit(): return

        try:
            payload = json.loads(self.read_body().decode("utf-8") or "{}")
            if not isinstance(payload, dict):
                raise ValueError("Body must be a JSON object.")
        except (ValueError, UnicodeDecodeError) as error:
            return self.send_json(400, {"ok": False, "error": "Invalid JSON body: %s" % error})

        user_prompt = str(payload.get("user") or "").strip()
        if not user_prompt:
            return self.send_json(400, {"ok": False, "error": "Missing 'user' message."})

        key = api_key()
        if not key:
            return self.send_json(503, {
                "ok": False,
                "error": ("No API key configured on the server. Set PROMPT_FORGE_API_KEY "
                          "(or OPENAI_API_KEY) and restart, or pick a different provider "
                          "such as Ollama in API settings."),
            })

        model = str(payload.get("model") or DEFAULT_MODEL).strip()
        body = {
            "model": model,
            "messages": [],
            "temperature": coerce_float(payload.get("temperature", 0.4), 0.4),
            "max_tokens": coerce_int(payload.get("max_tokens"), 1600),
        }
        system_prompt = str(payload.get("system") or "").strip()
        if system_prompt:
            body["messages"].append({"role": "system", "content": system_prompt})
        body["messages"].append({"role": "user", "content": user_prompt})

        request = urllib.request.Request(
            UPSTREAM_BASE + "/chat/completions",
            data=json.dumps(body).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": "Bearer " + key,
                "Accept": "application/json",
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT) as response:
                raw = response.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as error:
            detail = error.read().decode("utf-8", "replace")[:600]
            return self.send_json(502, {
                "ok": False,
                "error": "Upstream returned HTTP %s: %s" % (error.code, detail or error.reason),
            })
        except urllib.error.URLError as error:
            return self.send_json(502, {"ok": False, "error": "Could not reach %s (%s)" % (UPSTREAM_BASE, error.reason)})
        except Exception as error:  # noqa: BLE001 - always answer the browser with JSON
            return self.send_json(500, {"ok": False, "error": "Unexpected proxy failure: %s" % error})

        try:
            data = json.loads(raw)
        except json.JSONDecodeError:
            return self.send_json(502, {"ok": False, "error": "Upstream replied with non-JSON text: %s" % raw[:300]})

        content = ""
        choices = data.get("choices") or []
        if choices:
            message = choices[0].get("message") or {}
            content = message.get("content")
            if isinstance(content, list):  # some gateways return content parts
                content = "".join(part.get("text", "") for part in content if isinstance(part, dict))
            if not content:
                content = choices[0].get("text") or ""
        if not content:
            return self.send_json(502, {"ok": False, "error": "Upstream reply had no text: %s" % raw[:300]})

        return self.send_json(200, {
            "ok": True,
            "content": str(content).strip(),
            "model": data.get("model") or model,
            "usage": data.get("usage") or {},
        })


def main():
    if not os.path.isfile(os.path.join(HERE, "index.html")):
        print("Prompt Forge: index.html is missing next to server.py - run it from the project folder.")
        return 1

    httpd = None
    port = PORT
    last_error = None
    skipped = []
    for candidate in [PORT] + [PORT + i for i in range(1, 11)]:
        if port_busy(HOST, candidate):
            skipped.append(candidate)
            last_error = "already serving connections (another program owns it)"
            continue
        try:
            httpd = ThreadingHTTPServer((HOST, candidate), Handler)
            port = candidate
            break
        except OSError as error:
            skipped.append(candidate)
            last_error = error
    if httpd is None:
        print("Could not find a free port from %d to %d (%s)." % (PORT, PORT + 10, last_error))
        print("Another program owns them. Free one, or pick your own:")
        print("  PowerShell:  $env:PROMPT_FORGE_PORT=8899; python server.py")
        print("  bash:        PROMPT_FORGE_PORT=8899 python server.py")
        return 1

    key_state = "key loaded" if api_key() else "NO KEY - API mode will fall back to the local engine"
    print("=" * 66)
    print("  Prompt Forge")
    print("  page    : http://%s:%d" % (HOST, port))
    print("  proxy   : POST /api/enhance -> %s/chat/completions" % UPSTREAM_BASE)
    print("  model   : %s" % DEFAULT_MODEL)
    print("  key     : %s" % key_state)
    if skipped:
        print("  NOTE    : %s %s busy and already answered by another program, so this server moved to %d."
              % (", ".join(str(p) for p in skipped), "was" if len(skipped) == 1 else "were", port))
        print("            Use http://%s:%d - not the old address." % (HOST, port))
    print("  Ctrl+C to stop")
    print("=" * 66, flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        httpd.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
