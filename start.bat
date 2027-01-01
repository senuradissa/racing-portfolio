@echo off
rem Runs the site on this PC only. Close this window to stop it.
cd /d "%~dp0"
start "" http://localhost:8124/
rem "no-cache" makes the browser check for changed files, so a normal reload always shows the newest version.
python -c "import http.server as h; H=h.SimpleHTTPRequestHandler; e=H.end_headers; H.end_headers=lambda s: (s.send_header('Cache-Control','no-cache'), e(s)); h.ThreadingHTTPServer(('127.0.0.1',8124),H).serve_forever()"
