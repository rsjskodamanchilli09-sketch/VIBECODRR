@echo off
setlocal
pushd "%~dp0" || exit /b 1
if not exist "runtime\start.cjs" (
  echo Please use Extract All on the full ZIP first.
  pause
  exit /b 1
)
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 22.13 or newer in the 22 series, or 24+.
  pause
  exit /b 1
)
node.exe "runtime\start.cjs" --open
if errorlevel 1 pause
popd
endlocal
