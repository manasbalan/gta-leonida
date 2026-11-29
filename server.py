import http.server
import socketserver
import webbrowser
import os
import sys

PORT = 8000
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

class ThreadedServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
    request_queue_size = 128

def run():
    os.chdir(DIRECTORY)
    # Find free port if 8000 is taken (use ThreadingHTTPServer so parallel JS/audio loads never reset!)
    for p in range(8000, 8020):
        try:
            with ThreadedServer(("", p), Handler) as httpd:
                url = f"http://localhost:{p}/index.html"
                print("=" * 60)
                print("  GRAND THEFT AUTO VI: LEONIDA (High-Spec Edition)")
                print("=" * 60)
                print(f"  Game running at: {url}")
                print("  Press Ctrl+C to stop the game server.")
                print("=" * 60)
                webbrowser.open(url)
                httpd.serve_forever()
        except OSError:
            continue

if __name__ == "__main__":
    run()
