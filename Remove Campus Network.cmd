@echo off
setlocal
cd /d "%~dp0"
echo Restore the previous Windows Firewall settings for the campus game.
powershell.exe -NoProfile -File "server\network-access.ps1" -Mode Remove
pause
