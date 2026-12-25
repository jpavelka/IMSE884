#!/usr/bin/env python3
"""Step through review findings in a browser and apply them to the chapter files.

    python3 review_ui.py [review.json]           # default: newest in local/reviews/
    python3 review_ui.py --check [review.json]   # verify that the quoted text matches

Passages are located by quoted text, never by line number, so earlier edits do
not throw later items off. Only files named in the review can be written.
"""

import argparse
import json
import os
import secrets
import subprocess
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
PAGE = Path(__file__).with_name("review_ui.html")


class Review:
    def __init__(self, path):
        self.path = path
        self.data = json.loads(path.read_text(encoding="utf-8"))
        self.items = {item["id"]: item for item in self.data["items"]}
        self.undo = {}  # item id -> (file, text before, text after, previous fields)

    def save(self):
        write_atomic(self.path, json.dumps(self.data, indent=2, ensure_ascii=False) + "\n")

    def target(self, name):
        if name not in {item["file"] for item in self.data["items"]}:
            raise ValueError(f"{name} is not part of this review")
        path = (ROOT / name).resolve()
        if not path.is_relative_to(ROOT):
            raise ValueError(f"{name} is outside the repository")
        return path


def read(path):
    """File text with LF line endings, and the line ending to write back."""
    text = path.read_bytes().decode("utf-8")
    newline = "\r\n" if "\r\n" in text else "\n"
    return text.replace("\r\n", "\n"), newline


def write_atomic(path, text, newline="\n"):
    temp = path.with_name(path.name + ".review-tmp")
    temp.write_bytes(text.replace("\n", newline).encode("utf-8"))
    if path.exists():
        os.chmod(temp, path.stat().st_mode)
    os.replace(temp, path)


def quotes(item):
    """Every passage an item refers to."""
    found = [c["old"] for o in item.get("options", []) for c in o["changes"]]
    return list(dict.fromkeys(found + item.get("anchors", [])))


def spans(text, item):
    """Line ranges (start, end exclusive) of the paragraphs an item touches."""
    lines = text.split("\n")
    wanted = item.get("result") or quotes(item)
    hits = []
    for quote in wanted:
        if quote and text.count(quote) == 1:
            first = text[: text.index(quote)].count("\n")
            hits.append((first, first + quote.rstrip("\n").count("\n") + 1))
    exact = bool(hits)
    if not hits:  # the passage has changed: fall back to the line number
        first = min(max(item.get("line", 1) - 1, 0), len(lines) - 1)
        hits = [(first, first + 1)]
    grown = []
    for start, end in sorted(hits):
        while start > 0 and lines[start - 1].strip() and lines[start].strip():
            start -= 1
        while end < len(lines) and lines[end].strip() and lines[end - 1].strip():
            end += 1
        if grown and start <= grown[-1][1]:
            grown[-1] = (grown[-1][0], max(end, grown[-1][1]))
        else:
            grown.append((start, end))
    return grown, lines, exact


def regions(review, item, above=0, below=0):
    text, _ = read(review.target(item["file"]))
    found, lines, exact = spans(text, item)
    result = []
    for start, end in found:
        start, end = max(start - above, 0), min(end + below, len(lines))
        # Widen until the passage is unique, so that saving it is unambiguous.
        while text.count("\n".join(lines[start:end])) != 1 and (start > 0 or end < len(lines)):
            start, end = max(start - 1, 0), min(end + 1, len(lines))
        result.append({"line": start + 1, "text": "\n".join(lines[start:end])})
    return {"regions": result, "exact": exact}


def replace_all_or_nothing(text, changes):
    for change in changes:
        count = text.count(change["old"]) if change["old"] else 0
        if count != 1:
            problem = "no longer appears" if count == 0 else f"appears {count} times"
            raise ValueError(f"Nothing was changed: this text {problem}:\n{change['old']}")
        text = text.replace(change["old"], change["new"], 1)
    return text


def modify(review, item, changes, status):
    path = review.target(item["file"])
    before, newline = read(path)
    after = replace_all_or_nothing(before, changes)
    previous = {key: item.get(key) for key in ("status", "result", "line")}
    write_atomic(path, after, newline)
    review.undo[item["id"]] = (path, before, after, previous)
    item["status"] = status
    item["result"] = [c["new"] for c in changes if c["new"]]
    if item["result"] and item["result"][0] in after:
        item["line"] = after[: after.index(item["result"][0])].count("\n") + 1
    review.save()


def act(review, request):
    item = review.items[request["id"]]
    action = request["action"]
    if action == "apply":
        modify(review, item, item["options"][request["option"]]["changes"], "applied")
    elif action == "edit":
        changes = [c for c in request["changes"] if c["old"] != c["new"]]
        if not changes:
            raise ValueError("The text is unchanged.")
        modify(review, item, changes, "edited")
    elif action == "mark":
        item["status"] = request["status"]
        review.save()
    elif action == "undo":
        if item["id"] not in review.undo:
            raise ValueError("Nothing to undo from this session. Use git to revert.")
        path, before, after, previous = review.undo[item["id"]]
        current, newline = read(path)
        if current != after:
            raise ValueError("The file has changed since that edit, so it can't be undone here.")
        write_atomic(path, before, newline)
        del review.undo[item["id"]]
        for key, value in previous.items():
            if value is None:
                item.pop(key, None)
            else:
                item[key] = value
        review.save()
    else:
        raise ValueError(f"Unknown action {action}")


def uncommitted(review):
    files = sorted({item["file"] for item in review.data["items"]})
    result = subprocess.run(
        ["git", "status", "--porcelain", "--", *files],
        cwd=ROOT, capture_output=True, text=True,
    )
    return [line[3:] for line in result.stdout.splitlines()]


def make_handler(review, token, port):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def send(self, status, body, kind="application/json"):
            data = body if isinstance(body, bytes) else json.dumps(body).encode()
            self.send_response(status)
            self.send_header("Content-Type", f"{kind}; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)

        def allowed(self):
            # The Host check stops other websites reaching this server by DNS
            # rebinding; the token stops them posting to it.
            return self.headers.get("Host") in (f"127.0.0.1:{port}", f"localhost:{port}")

        def do_GET(self):
            if not self.allowed():
                return self.send(403, {"error": "forbidden"})
            if self.path.split("?")[0] == "/":
                return self.send(200, PAGE.read_bytes(), "text/html")
            self.handle_api(None)

        def do_POST(self):
            if not self.allowed():
                return self.send(403, {"error": "forbidden"})
            length = int(self.headers.get("Content-Length", 0))
            self.handle_api(json.loads(self.rfile.read(length)))

        def handle_api(self, request):
            if not secrets.compare_digest(self.headers.get("X-Token", ""), token):
                return self.send(403, {"error": "Open the exact link printed in the terminal."})
            try:
                if self.path == "/api/review" and request is None:
                    self.send(200, {**review.data, "uncommitted": uncommitted(review)})
                elif self.path == "/api/regions" and request:
                    item = review.items[request["id"]]
                    self.send(200, regions(review, item, request.get("above", 0), request.get("below", 0)))
                elif self.path == "/api/act" and request:
                    act(review, request)
                    self.send(200, {"item": review.items[request["id"]]})
                else:
                    self.send(404, {"error": "not found"})
            except (ValueError, KeyError, IndexError, OSError) as error:
                self.send(400, {"error": str(error)})

    return Handler


def check(review):
    """Report quoted text that does not match exactly once."""
    bad = 0
    for item in review.data["items"]:
        if item.get("status"):
            continue
        text, _ = read(review.target(item["file"]))
        for quote in quotes(item):
            if text.count(quote) != 1:
                bad += 1
                print(f"{item['id']}: matches {text.count(quote)} times: {quote!r}")
        if not quotes(item):
            bad += 1
            print(f"{item['id']}: has no options or anchors")
    print(f"{len(review.data['items'])} items, {bad} problems")
    return 1 if bad else 0


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("review", nargs="?", type=Path)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()

    path = args.review
    if path is None:
        found = sorted((ROOT / "local/reviews").glob("*.json"), key=lambda p: p.stat().st_mtime)
        if not found:
            sys.exit("No review files in local/reviews/. Run /review-manuscript first.")
        path = found[-1]
    review = Review(path.resolve())
    if args.check:
        sys.exit(check(review))

    token = secrets.token_urlsafe(16)
    try:
        server = HTTPServer(("127.0.0.1", args.port), make_handler(review, token, args.port))
    except OSError as error:
        sys.exit(f"Can't use port {args.port} ({error.strerror}). Try --port {args.port + 1}.")
    url = f"http://127.0.0.1:{args.port}/#{token}"
    if uncommitted(review):
        print("Note: the reviewed files have uncommitted changes. Committing first")
        print("      lets you see and revert exactly what the review changed.")
    print(f"Reviewing {path.name}\n\n  {url}\n\nCtrl-C to stop.", flush=True)
    if not args.no_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print()


if __name__ == "__main__":
    main()
