@echo off
cd /d "%~dp0"
start "" /b node "%~dp0streamlabs-connector.js"
powershell.exe -NoProfile -Command "$ProgressPreference='SilentlyContinue'; try { $response = Invoke-WebRequest -Uri 'http://127.0.0.1:8913/api/count' -UseBasicParsing -TimeoutSec 2; if ($response.StatusCode -eq 200) { exit 0 } } catch {}; exit 1"
if not errorlevel 1 (
  echo Share Counter is already running. You can close this window.
  exit /b 0
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0share-counter-server.ps1"
