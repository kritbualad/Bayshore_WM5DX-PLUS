@echo off
setlocal
cd /d "%~dp0"
title Bayshore 5DX PLUS

if exist ".env" if exist "node_modules\discord.js\package.json" if exist "node_modules\@prisma\client\package.json" (
  echo [DISCORD] Starting both Discord bots in one hidden launcher ...
  start "" /b node "%~dp0discord-bots-hidden.js"
) else (
  echo [DISCORD] Bots were not started.
  echo         Check .env and run npm install.
)

node dist
endlocal
