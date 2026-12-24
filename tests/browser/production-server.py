from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
root=str(Path(__file__).resolve().parents[2]/'dist')
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=root,**kwargs)
 def do_GET(self):
  path=urlsplit(self.path).path
  if path=='/happy-new-year/__verify.html':
   data=Path(__file__).with_name('production-check.html').read_bytes();self.send_response(200);self.send_header('Content-Type','text/html;charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
  if path.startswith('/happy-new-year/'):
   self.path=self.path[len('/happy-new-year'):];return super().do_GET()
  self.send_error(404)
ThreadingHTTPServer(('127.0.0.1',4173),Handler).serve_forever()
