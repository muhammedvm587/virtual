@echo off
setlocal
cd /d "%~dp0"
echo Allow visitors from the private 192.168.18.x network on TCP port 8061.
powershell.exe -NoProfile -File "server\network-access.ps1" -Mode Allow
pause
