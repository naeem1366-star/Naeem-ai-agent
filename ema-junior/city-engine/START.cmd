@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Please install Node.js 22.13 or later. & pause & exit /b 1)
set PORT=5180
set HOST=127.0.0.1
set IMA_MODE=demo
echo Open http://127.0.0.1:5180/ in a browser. Leave this window open.
node server/main.mjs
pause
