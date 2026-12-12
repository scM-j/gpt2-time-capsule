"""Loopback-only Chat and Playground server. Start via Time Capsule.cmd."""
import json
import gc
from models import Library, REGISTRY
import os
import sys
import threading
import time
import traceback
import webbrowser
from conversation import prepare
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BASE = Path(os.environ.get("CAPSULE_HOME", r"E:\GPT-2 Time Capsule"))
for name in ("TEMP", "TMP", "TMPDIR"):
    os.environ[name] = str(BASE / "tmp")
for name, folder in (("HF_HOME","hf"), ("TORCH_HOME","torch"), ("PIP_CACHE_DIR","pip")):
    os.environ[name] = str(BASE / "cache" / folder)
os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1")
DESKTOP = "--desktop" in sys.argv
SECRET = os.environ.pop("CAPSULE_SESSION", "") if DESKTOP else ""
if DESKTOP and not SECRET:
    raise RuntimeError("Launch the desktop application to start this service")
PORT = 18743 if DESKTOP else 18742
HOST = f"127.0.0.1:{PORT}"
URL = "http://" + HOST
STATIC = {"/": ("index.html","text/html"), "/index.html": ("index.html","text/html"),
          "/ui.css": ("ui.css","text/css"), "/app.js": ("app.js","text/javascript"),
          "/library.js": ("library.js","text/javascript"),
          "/chat.js": ("chat.js","text/javascript"),
          "/playground.js": ("playground.js","text/javascript")}
library = Library(BASE)
status = {"service": "time-capsule-3", "state": "Loading", "model": None, "busy": True}
lock = threading.Lock()
active = {}
last_seen = time.monotonic()
engine = None


def progress(message):
    status["detail"]=message


def switch(key):
    global engine,validate
    from engine import Engine,validate
    path=library.folder(key)
    library.verify(key,path,progress)
    progress("Loading GPT-2 "+REGISTRY[key]["title"])
    engine=None
    status["model"]=None
    gc.collect()
    engine=Engine(path,REGISTRY[key])
    status["model"]=key
    print("Ready:",key,"CPU FP32",flush=True)


def manage(action,key,path=None):
    global last_seen
    previous=status["model"]
    try:
        if action=="import":
            library.link(key,path,progress)
        elif action=="download":
            library.download(key,progress)
        elif action=="load":
            switch(key)
            library.preferred=key
            library.save()
    except Exception as exc:
        if not isinstance(exc, (ValueError, OSError)):
            traceback.print_exc()
        status["error"]=str(exc)[:240]
        if engine is None and previous:
            try:
                switch(previous)
            except Exception:
                traceback.print_exc()
    finally:
        with lock:
            status.update(busy=False,state="Ready" if engine else "Idle",detail="")
            last_seen=time.monotonic()


def load():
    found=[m["id"] for m in library.list_models() if m["installed"]]
    if found:
        manage("load",library.preferred if library.preferred in found else found[0])
    else:
        status.update(busy=False,state="Idle")


def encode(obj):
    return (json.dumps(obj)+"\n").encode()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, code, data, content="application/json"):
        self.send_response(code)
        self.send_header("Content-Type", content+"; charset=utf-8")
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        if data is not None:
            self.wfile.write(data if isinstance(data, bytes) else encode(data))

    def do_GET(self):
        global last_seen
        if self.headers.get("Host") != HOST or (DESKTOP and self.headers.get("X-Capsule")!=SECRET):
            return self.send_error(403)
        if self.path == "/status":
            last_seen = time.monotonic()
            return self.reply(200, dict(status, models=library.list_models(), generating=bool(active)))
        if self.path in STATIC:
            name, mime = STATIC[self.path]
            return self.reply(200, (ROOT/name).read_bytes(), mime)
        self.send_error(404)

    def do_POST(self):
        global last_seen
        if (self.headers.get("Host") != HOST or self.headers.get("Origin") != URL
                or (DESKTOP and self.headers.get("X-Capsule")!=SECRET)
                or self.headers.get_content_type() != "application/json"):
            return self.send_error(403)
        last_seen = time.monotonic()
        try:
            size = int(self.headers.get("Content-Length","0"))
            if not 0 < size <= 4000000:
                raise ValueError("Empty or oversized request (4 MB maximum)")
            req = json.loads(self.rfile.read(size))
            if not isinstance(req,dict):
                raise ValueError("Invalid request")
            uid = req.get("id")
            if self.path == "/stop":
                with lock:
                    if isinstance(uid,str) and uid in active:
                        active[uid].set()
                return self.reply(200, {})
            with lock:
                if self.path=="/models":
                    key,action=req.get("model"),req.get("action")
                    if not isinstance(key,str) or key not in REGISTRY or action not in ("load","download","import"):
                        raise ValueError("Unknown model operation")
                    if active or status["busy"]:
                        return self.reply(409,{"error":"Finish the current operation first"})
                    if action=="import" and key==status["model"]:
                        raise ValueError("Load a different model before linking this one.")
                    status.pop("error",None)
                    status.update(busy=True,state="Loading",detail=action.title()+" · "+key)
                    threading.Thread(target=manage,args=(action,key,req.get("path")),daemon=True).start()
                    return self.reply(202,{"ok":True})
                if status["state"] != "Ready":
                    return self.reply(503, {"error":"Model not ready"})
                if self.path == "/count" and isinstance(req.get("text"),str):
                    return self.reply(200, {"count":len(engine.encode(req["text"]))})
                if self.path != "/generate":
                    return self.send_error(404)
                if active:
                    return self.reply(409, {"error":"Another generation is running"})
                if req.get("model",status["model"])!=status["model"]:
                    return self.reply(409,{"error":"Model changed in another tab. Refresh to continue."})
                if not isinstance(uid,str) or not 1 <= len(uid) <= 64:
                    raise ValueError("Missing request id")
                if "messages" in req:
                    req["text"] = ""
                validate(req)
                if "messages" in req:
                    if not isinstance(req.get("style"),str):
                        raise ValueError("Missing chat style")
                    prepare(req,engine.encode)
                cancel = active[uid] = threading.Event()
        except ValueError as exc:
            return self.reply(400, {"error":str(exc)})
        try:
            self.reply(200,None,"application/x-ndjson")
            self.connection.settimeout(15)
            for event in engine.stream(req,cancel):
                if event["event"]=="start":
                    event["model"]=status["model"]
                self.wfile.write(encode(event))
        except (ConnectionError, TimeoutError):
            cancel.set()
        except Exception as exc:
            traceback.print_exc()
            self.wfile.write(encode({"event":"error","error":str(exc)[:250]}))
        finally:
            with lock:
                active.pop(uid,None)
                last_seen = time.monotonic()


if __name__ == "__main__":
    try:
        server = ThreadingHTTPServer(("127.0.0.1",PORT),Handler)
    except OSError:
        if DESKTOP:
            raise
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        with opener.open(URL+"/status",timeout=3) as response:
            if json.load(response).get("service") != status["service"]:
                raise RuntimeError("Port 18742 is in use")
        if "--no-browser" not in sys.argv:
            webbrowser.open(URL+"/#chat")
        sys.exit()
    threading.Thread(target=load,daemon=True).start()
    if DESKTOP:
        def parent_watch():
            import ctypes
            from ctypes import wintypes
            kernel=ctypes.WinDLL("kernel32")
            kernel.OpenProcess.restype=wintypes.HANDLE
            handle=kernel.OpenProcess(0x100000,False,os.getppid())
            if handle:
                kernel.WaitForSingleObject(wintypes.HANDLE(handle),0xffffffff)
                kernel.CloseHandle(wintypes.HANDLE(handle))
            server.shutdown()
        threading.Thread(target=parent_watch,daemon=True).start()
    print(URL+"/#chat   |   Ctrl+C to exit",flush=True)
    if not DESKTOP and "--no-browser" not in sys.argv:
        webbrowser.open(URL+"/#chat")
    try:
        # Browsers suspend timers in background tabs. Missing heartbeats
        # cannot distinguish a closed tab from an open conversation.
        server.serve_forever(poll_interval=1)
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
