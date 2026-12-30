@echo off
setlocal
cd /d "%~dp0"
if not exist "admin-key.txt" (
  echo Open Start Campus.cmd on this computer first.
  pause
  exit /b 1
)
powershell.exe -NoProfile -NonInteractive -Command "Set-Clipboard -Value ((Get-Content -LiteralPath 'admin-key.txt' -Raw).Trim())"
if errorlevel 1 (
  echo Open admin-key.txt beside this file and copy the key.
  pause
  exit /b 1
)
echo Admin key copied. Paste it into the local Stage admin page with Ctrl+V.
echo Keep it private. Clear the clipboard when you finish.
pause
