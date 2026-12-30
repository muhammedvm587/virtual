@echo off
setlocal
cd /d "%~dp0"
title Darul Falah Campus - Private Network
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22 or newer on this PC and try again.
  pause
  exit /b 1
)
node.exe server\lan.mjs
if errorlevel 1 pause
