@echo off
setlocal
pushd "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js before opening Emostudio.
  pause
  exit /b 1
)
if not exist "node_modules\.bin\vite.cmd" (
  call npm install --ignore-scripts
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
echo Open the localhost address below in Chrome or Edge.
call npm run dev
popd
