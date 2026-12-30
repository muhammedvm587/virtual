@echo off
setlocal
cd /d "%~dp0"
title Darul Falah Campus
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 22 or newer, then open Start Campus.cmd again.
  pause
  exit /b 1
)
node.exe server\local.mjs --open
if errorlevel 1 pause
