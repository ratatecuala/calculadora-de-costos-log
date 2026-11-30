"""Aprovisionamiento Maven. Solo rutas de artefactos y repositorios definidos por el auditor."""
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from hashlib import sha256, sha512
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from socketserver import UnixStreamServer, ThreadingMixIn
from threading import Lock
from urllib.error import HTTPError
from urllib.request import Request, urlopen
import os
import re
import sys
import time

origins = {
    'google': ('https://dl.google.com/dl/android/maven2/', 'https://maven.aliyun.com/repository/google/', 'https://repo.huaweicloud.com/repository/maven/'),
    'central': ('https://repo.maven.apache.org/maven2/', 'https://maven-central.storage-download.googleapis.com/maven2/', 'https://repo.huaweicloud.com/repository/maven/'),
}
cache = Path(sys.argv[2])
locks = [Lock() for _ in range(251)]

def download(url):
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={'User-Agent':'A1-build-verifier/1.0'}), timeout=25) as response:
                return response.read()
        except HTTPError as e:
            if e.code in (404, 410): return None
            if attempt == 2: raise
        except OSError:
            if attempt == 2: raise
        time.sleep(1 + attempt)

def independent(data, path, mirrors):
    for mirror in mirrors:
        try:
            # Una copia independiente debe coincidir en todos los bytes.
            copy = download(mirror + path)
            if copy is not None and sha256(copy).digest() == sha256(data).digest():
                return True
        except OSError:
            pass
    return False

def retrieve(prefix, path):
    dest = cache / prefix / path
    absent = dest.with_name(dest.name + '.ausente')
    with locks[hash(str(dest)) % len(locks)]:
        if dest.is_file(): return dest
        if absent.exists(): return None
        origin, *mirrors = origins[prefix]
        data = download(origin + path)
        dest.parent.mkdir(parents=True, exist_ok=True)
        if data is None:
            absent.touch()
            return None
        # Un checksum solicitado por Gradle es metadato auxiliar. Todos los bytes de
        # cada POM, módulo, JAR, AAR, BOM y XML se verifican antes de ofrecérselos.
        if not path.endswith(('.sha1','.md5','.sha256','.sha512')):
            if not independent(data, path, mirrors):
                print('FALLO cotejo independiente', prefix, path, flush=True)
                raise ValueError('Sin corroboración independiente')
        dest.write_bytes(data)
        return dest

class Requests(BaseHTTPRequestHandler):
    def log_message(self, *args): pass
    def do_GET(self): self.serve(True)
    def do_HEAD(self): self.serve(False)
    def serve(self, body):
        match = re.fullmatch(r'/(google|central)/([a-zA-Z0-9._+/\-]+)', self.path)
        if not match or any(p in ('', '.', '..') for p in match[2].split('/')):
            self.send_error(403)
            return
        prefix, path = match.groups()
        try:
            target = retrieve(prefix, path)
            if not target:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header('Content-Length', str(target.stat().st_size))
            self.end_headers()
            if body: self.wfile.write(target.read_bytes())
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as error:
            print('FALLO repositorio', prefix, path, type(error).__name__, flush=True)
            self.send_error(502)

class Server(ThreadingMixIn, UnixStreamServer):
    daemon_threads = True
    request_queue_size = 64

with Server(sys.argv[1], Requests) as server:
    os.chmod(sys.argv[1], 0o666)
    server.serve_forever()
