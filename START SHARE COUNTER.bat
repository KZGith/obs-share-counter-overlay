@echo off
cd /d "%~dp0"
start "" /b node "%~dp0streamlabs-connector.js"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0share-counter-server.ps1"
