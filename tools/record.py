#!/usr/bin/env python3
"""Local recorder for Word Quest voice clips.

    python3 tools/record.py

Opens http://localhost:8765/tools/record.html. Recordings from the browser are cleaned up with
ffmpeg (silence trimmed, volume evened out, mono mp3) and saved to audio/<word>.mp3, and
audio/manifest.json is rewritten so the game knows which words have a recording.
Needs ffmpeg (brew install ffmpeg). Standard library only. Listens on this computer only.
"""
import json, os, re, subprocess, sys, tempfile, time, webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIO = os.path.join(ROOT, "audio")
PORT = int(os.environ.get("PORT", "8765"))
NAME = re.compile(r"^[a-z0-9_]{1,40}$")  # same shape as WQ.audioName() in words.js
FILTER = ",".join([
    "highpass=f=80",  # rumble / handling noise
    "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06",  # trim the start
    "areverse",
    "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06",  # trim the end
    "areverse",
    "loudnorm=I=-18:TP=-2:LRA=7",  # similar loudness for every word
])


def write_manifest():
    os.makedirs(AUDIO, exist_ok=True)
    files = sorted(f[:-4] for f in os.listdir(AUDIO) if f.endswith(".mp3"))
    with open(os.path.join(AUDIO, "manifest.json"), "w") as f:
        json.dump({"v": int(time.time()), "files": files}, f)
    return files


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def reply(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")  # always show the newest recording
        super().end_headers()

    def name(self):
        n = parse_qs(urlparse(self.path).query).get("name", [""])[0]
        return n if NAME.match(n) else None

    def do_GET(self):
        if urlparse(self.path).path == "/api/files":
            return self.reply(200, {"files": write_manifest()})
        super().do_GET()

    def do_POST(self):
        if urlparse(self.path).path != "/api/save" or not self.name():
            return self.reply(400, {"error": "bad request"})
        size = int(self.headers.get("Content-Length", "0"))
        if not 0 < size < 10_000_000:
            return self.reply(400, {"error": "bad size"})
        data = self.rfile.read(size)
        os.makedirs(AUDIO, exist_ok=True)
        with tempfile.TemporaryDirectory() as tmp:
            src, out = os.path.join(tmp, "in"), os.path.join(tmp, "out.mp3")
            with open(src, "wb") as f:
                f.write(data)
            cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-af", FILTER,
                   "-ac", "1", "-ar", "22050", "-b:a", "48k", out]
            try:
                r = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
            except FileNotFoundError:
                return self.reply(500, {"error": "ffmpeg not found. Install it with: brew install ffmpeg"})
            if r.returncode or not os.path.exists(out) or os.path.getsize(out) < 500:
                return self.reply(422, {"error": "nothing audible in that recording, try again"})
            os.replace(out, os.path.join(AUDIO, self.name() + ".mp3"))
            size = os.path.getsize(os.path.join(AUDIO, self.name() + ".mp3"))
        write_manifest()
        self.reply(200, {"ok": True, "bytes": size})

    def do_DELETE(self):
        if urlparse(self.path).path != "/api/save" or not self.name():
            return self.reply(400, {"error": "bad request"})
        try:
            os.remove(os.path.join(AUDIO, self.name() + ".mp3"))
        except FileNotFoundError:
            pass
        write_manifest()
        self.reply(200, {"ok": True})

    def log_message(self, fmt, *args):
        if "/api/" in str(args[0] if args else ""):
            sys.stderr.write("  " + fmt % args + "\n")


if __name__ == "__main__":
    url = f"http://localhost:{PORT}/tools/record.html"
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"Word Quest recorder: {url}\nSaving to {AUDIO}\nCtrl+C to stop.")
    if os.environ.get("NO_BROWSER") != "1":
        webbrowser.open(url)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print()
