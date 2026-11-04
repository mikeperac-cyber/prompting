#!/usr/bin/env python3
"""
Prompt Forge - fake upstream model.

Speaks just enough of the OpenAI (/v1/chat/completions) and Anthropic
(/v1/messages) wire format to prove the whole chain works:
browser -> local proxy -> upstream -> back into the page.

Nothing here calls the internet, so it is safe to run with no key and no
network. Start it, then point the proxy at it:

    python test/mock_upstream.py 8790
    $env:PROMPT_FORGE_BASE_URL="http://127.0.0.1:8790/v1"
    $env:PROMPT_FORGE_API_KEY="test-key-123"
    python server.py
"""

import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8790

FAKE_BRIEF = """# Role
You are a communications professional who writes short, warm, unambiguous emails that get replies.

# Objective
**Task:** Tell my manager I will arrive late and keep the morning running without them having to ask.
Bar to clear: the recipient knows the situation, the new time, and the one thing they may need to do.

# Context
- Original request: "email my boss i will be late"
- Unknowns this draft refuses to invent: reason, arrival time, any meeting already booked.

# Requirements
1. Subject line that states the outcome, not the mood.
2. Body of at most three short sentences, ask inside the first two.
3. Offer one concrete adjustment to anything already scheduled.
4. Bracket every fact only the sender knows.

# Constraints
- No more than 90 words in the email body.
- No apologies beyond one line; no excuses, no health detail.

# Output format
Subject, greeting, body, sign-off, then a one-line mobile variant.

# Quality bar - check before answering
- [ ] Could the manager act without replying to ask a question?
- [ ] Is every invented fact inside brackets?
"""


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        sys.stderr.write("[mock] %s\n" % (fmt % args))

    def _send(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length) if length else b"{}"
        try:
            payload = json.loads(raw.decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            return self._send(400, {"error": {"message": "body is not json"}})

        auth = self.headers.get("Authorization", "")
        key = self.headers.get("x-api-key", "")
        if "test-key-123" not in auth and "test-key-123" not in key:
            return self._send(401, {"error": {"message": "Invalid API key provided."}})

        if self.path.endswith("/chat/completions"):
            return self._send(200, {
                "id": "chatcmpl-mock",
                "model": payload.get("model", "mock-model"),
                "choices": [{"index": 0, "message": {"role": "assistant", "content": FAKE_BRIEF},
                             "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 400, "completion_tokens": 300, "total_tokens": 700},
            })

        if self.path.endswith("/messages"):
            return self._send(200, {
                "id": "msg_mock", "type": "message", "role": "assistant",
                "content": [{"type": "text", "text": FAKE_BRIEF}],
                "usage": {"input_tokens": 400, "output_tokens": 300},
            })

        return self._send(404, {"error": {"message": "no such route: " + self.path}})


if __name__ == "__main__":
    print("mock upstream listening on http://127.0.0.1:%d/v1" % PORT)
    sys.stdout.flush()
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
