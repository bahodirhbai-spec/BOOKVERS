#!/usr/bin/env python3
"""BOOKVERSE smoke tests: public API + phone-sized browser checks.

Run:
    ./venv/bin/python test.py
    ./venv/bin/python test.py https://current-public-url
    ./venv/bin/python test.py https://animal.tail6cc46f.ts.net https://current-fallback-url

Login credentials are read from backend/.env (TEST_EMAIL / TEST_PASSWORD).
"""

import asyncio
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DEFAULT_BASE = "https://animal.tail6cc46f.ts.net"
# Quick-tunnel URLs change on every restart; read the current one written by
# scripts/start-tunnel.sh instead of relying on a stale hardcoded link.
_TUNNEL_FILE = ROOT / ".tunnel-url"
DEFAULT_FALLBACK = (
    _TUNNEL_FILE.read_text(encoding="utf-8").strip()
    if _TUNNEL_FILE.exists() and _TUNNEL_FILE.read_text(encoding="utf-8").strip()
    else "https://improved-variation-gained-eden.trycloudflare.com"
)
BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else DEFAULT_BASE
# When only one URL is given, test both HTTP sets against it; otherwise use arg 2.
FALLBACK = sys.argv[2].rstrip("/") if len(sys.argv) > 2 else (BASE if len(sys.argv) > 1 else DEFAULT_FALLBACK)


def read_env(path):
    """Minimal .env parser so tests never hardcode credentials."""
    values = {}
    if not path.exists():
        return values
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


_env = read_env(ROOT / ".env")
EMAIL = os.getenv("TEST_EMAIL") or _env.get("TEST_EMAIL", "")
PASSWORD = os.getenv("TEST_PASSWORD") or _env.get("TEST_PASSWORD", "")

results = []


def check(name, ok, detail=""):
    results.append((bool(ok), name, str(detail)[:180]))
    print(("PASS  " if ok else "FAIL  ") + name + ((" — " + str(detail)[:180]) if detail else ""))


def skip(name, detail=""):
    print("SKIP  " + name + ((" — " + detail) if detail else ""))


def http_get(url, timeout=25):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "BOOKVERSE-test/1.0"})
        with urllib.request.urlopen(req, timeout=timeout) as response:
            return response.status, response.read(), dict(response.headers)
    except urllib.error.HTTPError as e:
        return e.code, b"", dict(e.headers)
    except Exception as e:
        return 0, b"", {"error": str(e)}


def test_http():
    print("\n=== HTTP / API: " + BASE + " ===")
    for path in ("/health", "/", "/library.html", "/book-details.html",
                 "/js/i18n.js", "/js/books.js", "/js/vendor/pdf.min.js",
                 "/js/vendor/pdf.worker.min.js", "/js/vendor/epub.min.js",
                 "/api/v1/books", "/api/v1/categories"):
        status, _, _ = http_get(BASE + path)
        check("GET " + path, status == 200, "HTTP " + str(status))

    status, data, _ = http_get(BASE + "/api/v1/categories")
    if status == 200:
        cats = json.loads(data.decode("utf-8"))
        check("18 ta kategoriya", len(cats) == 18, str(len(cats)))
        names = [c["name"] for c in cats]
        check("Kategoriya nomlari yangilangan",
              "Badiiy adabiyot" in names and "Bolalar adabiyoti" in names and "Fan va ilm" in names,
              ", ".join(names[:5]))

    status, data, _ = http_get(BASE + "/api/v1/books")
    books = []
    if status == 200:
        books = json.loads(data.decode("utf-8")).get("items", [])
        check("Kitoblar API ishlaydi", True, str(len(books)) + " ta kitob")
    if books:
        bid = books[0]["id"]
        status, data, headers = http_get(BASE + "/api/v1/books/%s/files" % bid)
        files = json.loads(data.decode("utf-8")) if status == 200 else []
        check("Kitob fayli mavjud", bool(files), str([f.get("format") for f in files]))
        if files:
            status, _, headers = http_get(BASE + files[0]["url"], timeout=40)
            check("Fayl yuklanadi", status == 200,
                  "HTTP %s, %s" % (status, headers.get("Content-Type", "")))

    print("\n=== Zaxira link: " + FALLBACK + " ===")
    status, _, _ = http_get(FALLBACK + "/health")
    if status != 200:
        # A quick tunnel is best-effort and expires; don't fail the whole suite.
        skip("Zaxira link (tunnel o'chgan)", "HTTP " + str(status))
        return
    for path in ("/health", "/", "/api/v1/books"):
        status, _, _ = http_get(FALLBACK + path)
        check("GET " + path, status == 200, "HTTP " + str(status))


class CDP:
    def __init__(self, ws):
        self.ws = ws
        self.n = 0
        self.errors = []
        self.urls = []

    async def call(self, method, params=None):
        self.n += 1
        ident = self.n
        await self.ws.send(json.dumps({"id": ident, "method": method, "params": params or {}}))
        while True:
            msg = json.loads(await asyncio.wait_for(self.ws.recv(), 45))
            if msg.get("method") == "Network.requestWillBeSent":
                self.urls.append(msg["params"]["request"]["url"])
            elif msg.get("method") == "Network.responseReceived":
                r = msg["params"]["response"]
                if r.get("status", 200) >= 400:
                    self.errors.append("HTTP %s %s" % (r["status"], r["url"][:120]))
            elif msg.get("method") == "Runtime.exceptionThrown":
                self.errors.append("JS " + str(msg["params"]["exceptionDetails"].get("text"))[:140])
            elif msg.get("method") == "Log.entryAdded":
                entry = msg["params"]["entry"]
                if entry.get("level") == "error" and "401" not in entry.get("text", ""):
                    self.errors.append("Log " + entry.get("text", "")[:140])
            if msg.get("id") == ident:
                if "error" in msg:
                    raise RuntimeError(msg["error"])
                return msg.get("result", {})

    async def ev(self, expression):
        result = await self.call("Runtime.evaluate", {
            "expression": expression, "returnByValue": True, "awaitPromise": True})
        if "exceptionDetails" in result:
            self.errors.append("Eval " + str(result["exceptionDetails"].get("text"))[:140])
        return result.get("result", {}).get("value")

    async def goto(self, path):
        await self.call("Page.navigate", {"url": BASE + path})
        for _ in range(30):
            if await self.ev("document.readyState") == "complete":
                break
            await asyncio.sleep(0.2)
        await asyncio.sleep(3)


HERO = "(document.querySelector('.hero h1')||{}).innerText || ''"


async def browser_checks():
    print("\n=== Brauzer: 390px mobil ekran ===")
    if not shutil.which("google-chrome"):
        skip("Brauzer sinovlari", "google-chrome topilmadi")
        return

    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    profile = tempfile.mkdtemp(prefix="bv-test-")
    chrome = subprocess.Popen([
        "google-chrome", "--headless=new", "--no-sandbox", "--disable-gpu",
        "--disable-dev-shm-usage", "--remote-debugging-port=%d" % port,
        "--user-data-dir=" + profile, "about:blank",
    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        page = None
        for _ in range(60):
            try:
                targets = json.load(urllib.request.urlopen(
                    "http://127.0.0.1:%d/json/list" % port, timeout=1))
                pages = [t for t in targets if t.get("type") == "page"]
                if pages:
                    page = pages[0]
                    break
            except Exception:
                pass
            await asyncio.sleep(0.25)
        if not page:
            check("Chrome ishga tushdi", False, "CDP port ochilmadi")
            return

        import websockets
        async with websockets.connect(page["webSocketDebuggerUrl"], max_size=None) as ws:
            c = CDP(ws)
            await c.call("Runtime.enable")
            await c.call("Log.enable")
            await c.call("Network.enable")
            await c.call("Page.enable")
            await c.call("Network.setCacheDisabled", {"cacheDisabled": True})
            await c.call("Emulation.setDeviceMetricsOverride", {
                "width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": True})

            await c.goto("/")
            check("UZ bosh sahifa", "Kitoblar dunyosini" in await c.ev(HERO))
            await c.ev("document.querySelector('[data-lang-btn=en]').click()")
            await asyncio.sleep(0.8)
            check("EN tarjima", "Discover the world" in await c.ev(HERO))
            await c.ev("document.querySelector('[data-lang-btn=ru]').click()")
            await asyncio.sleep(0.8)
            check("RU tarjima", "Откройте мир" in await c.ev(HERO))
            await c.ev("document.querySelector('[data-lang-btn=uz]').click()")
            await asyncio.sleep(0.8)
            check("Qaytadan UZ", "Kitoblar dunyosini" in await c.ev(HERO))

            await c.goto("/login.html")
            await c.ev(
                "document.querySelector('#loginForm [name=email]').value=%s;"
                "document.querySelector('#loginForm [name=password]').value=%s;"
                "document.querySelector('#loginForm button[type=submit]').click();true"
                % (json.dumps(EMAIL), json.dumps(PASSWORD)))
            await asyncio.sleep(4)
            check("Login ishlaydi", "/dashboard.html" in await c.ev("location.pathname"))

            await c.goto("/library.html")
            layout = await c.ev("""(() => {
              const rect = s => { const e=document.querySelector(s); if(!e) return null;
                const b=e.getBoundingClientRect(); return {x:Math.round(b.x),y:Math.round(b.y)}; };
              const grid=document.querySelector('.book-grid');
              const read=document.querySelector('.book-card-read');
              return {
                cols: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 0,
                cards: document.querySelectorAll('.book-card').length,
                readHref: read ? read.getAttribute('href') : null,
                bell: rect('[data-notifications]'), menu: rect('[data-mobile-menu]'),
                overflow: document.documentElement.scrollWidth - window.innerWidth
              };
            })()""") or {}
            check("2 ustunli mobil grid", layout.get("cols") == 2, str(layout.get("cols")) + " ustun")
            check("Ekrandan o'tib ketish yo'q", layout.get("overflow", 99) <= 1, str(layout.get("overflow")))
            bell, menu = layout.get("bell"), layout.get("menu")
            check("Qo'ng'iroqcha menyu oldida", bool(bell and menu and bell["y"] == menu["y"] and bell["x"] < menu["x"]),
                  "bell=%s menu=%s" % (bell, menu))
            check("Kitob kartochkasi bor", layout.get("cards", 0) > 0, str(layout.get("cards")) + " ta")

            if layout.get("readHref"):
                check("O'qish tugmasi reader ga yo'naltiradi", "reader.html?id=" in layout["readHref"], layout["readHref"])
                await c.ev("document.querySelector('[data-notifications]').click()")
                await asyncio.sleep(0.7)
                panel = await c.ev("""(() => { const p=document.querySelector('[data-notifications-panel]');
                  return {hidden:p.hidden, overflow:document.documentElement.scrollWidth-window.innerWidth}; })()""") or {}
                check("Bildirishnoma paneli ochiladi", panel.get("hidden") is False and panel.get("overflow", 9) <= 1, str(panel))
                await c.ev("document.querySelector('[data-notifications]').click()")

                await c.ev("document.querySelector('.book-card-read').click()")
                await asyncio.sleep(8)
                reader = await c.ev("""(() => ({
                  path: location.pathname + location.search,
                  canvas: !!document.getElementById('pdfCanvas'),
                  pdfjs: !!window.pdfjsLib,
                  title: (document.querySelector('.reader-title strong')||{}).innerText || ''
                }))()""") or {}
                check("O'qish tugmasi o'quvchiga o'tadi", "/reader.html" in reader.get("path", ""), reader.get("path"))
                check("PDF mahalliy kutubxona bilan ochildi", bool(reader.get("canvas") and reader.get("pdfjs")), reader.get("title"))
                cdn = [u for u in c.urls if "jsdelivr" in u]
                check("CDN ga so'rov yo'q", not cdn, str(cdn[:2]))
            else:
                skip("O'qish tugmasi sinovi", "kutubxonada kitob yo'q")

            real_errors = [e for e in c.errors if "/auth/me" not in e]
            check("Brauzer xatolari yo'q", not real_errors, str(real_errors[:3]))
    finally:
        chrome.terminate()
        try:
            chrome.wait(timeout=5)
        except Exception:
            chrome.kill()
        shutil.rmtree(profile, ignore_errors=True)


def test_pytest():
    print("\n=== API unit testlari ===")
    proc = subprocess.run([sys.executable, "-m", "pytest", "tests", "-q"],
                          cwd=ROOT, capture_output=True, text=True, timeout=180)
    tail = [line for line in proc.stdout.strip().splitlines() if line.strip()][-1:]
    check("pytest tests", proc.returncode == 0, tail[0] if tail else proc.stderr[-180:])


async def main():
    print("BOOKVERSE test — " + BASE)
    if not EMAIL or not PASSWORD:
        print("FAIL  .env da TEST_EMAIL va TEST_PASSWORD bo'lishi shart")
        sys.exit(1)
    test_http()
    await browser_checks()
    test_pytest()
    failed = [name for ok, name, _ in results if not ok]
    print("\n=== Natija: %d passed, %d failed ===" % (len(results) - len(failed), len(failed)))
    if failed:
        print("Xatolar: " + ", ".join(failed))
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
