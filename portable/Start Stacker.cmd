@echo off
setlocal DisableDelayedExpansion
set "NODE_OPTIONS="
set "NODE_PATH="
set "NODE_COMPILE_CACHE="
if not exist "%~dp0runtime\node.exe" goto missing
if not exist "%~dp0server\server.mjs" goto missing
if not exist "%~dp0VERSION.json" goto missing
if not exist "%~dp0app\index.html" goto missing
if not exist "%~dp0checksums\MANIFEST.json" goto missing
"%~dp0runtime\node.exe" "%~dp0server\server.mjs" start
if errorlevel 1 goto failed
exit /b 0
:missing
echo Stacker files are missing. Extract the entire ZIP to a new folder first.
echo Do not run inside the ZIP. Extract all files, then double-click Start Stacker.cmd.
for /f "tokens=2 delims=:" %%C in ('chcp') do set "OLD_CP=%%C"
chcp 65001 >nul
echo 请勿在压缩包内运行。请先将整个 ZIP 解压到新文件夹，保留所有文件，然后双击 Start Stacker.cmd。
if defined OLD_CP chcp %OLD_CP% >nul
:failed
if not defined STACKER_TEST pause
exit /b 1
