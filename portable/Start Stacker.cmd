@echo off
setlocal DisableDelayedExpansion
set "NODE_OPTIONS="
set "NODE_PATH="
set "NODE_COMPILE_CACHE="
if not exist "%~dp0runtime\node.exe" goto missing
if not exist "%~dp0server\server.mjs" goto missing
"%~dp0runtime\node.exe" "%~dp0server\server.mjs" start
if errorlevel 1 goto failed
exit /b 0
:missing
echo Stacker files are missing. Extract the entire ZIP to a new folder first.
:failed
if not defined STACKER_TEST pause
exit /b 1
