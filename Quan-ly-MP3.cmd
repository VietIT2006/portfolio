@echo off
cd /d "%~dp0"
echo Mo http://127.0.0.1:4186/music de them nhac vao portfolio.
echo Giu cua so nay mo khi quan ly nhac.
node scripts/music-server.cjs
if errorlevel 1 pause
