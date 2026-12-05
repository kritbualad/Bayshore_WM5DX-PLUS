@echo off
setlocal
cd /d "%~dp0"
set FAILED=20261204000700_legacy_ghost_expedition_date_2

echo Resolving failed migration: %FAILED%
call npx prisma migrate resolve --rolled-back %FAILED%
if errorlevel 1 (
  echo.
  echo Could not resolve the failed migration.
  echo Check that POSTGRES_URL in .env is correct and the database is online.
  pause
  exit /b 1
)

echo.
echo Deploying migrations again...
call npx prisma migrate deploy
if errorlevel 1 (
  echo Migration deploy failed. No database reset was performed.
  pause
  exit /b 1
)

echo.
echo Generating Prisma Client...
call npx prisma generate
if errorlevel 1 (
  echo Migration deploy succeeded, but Prisma Client generation failed.
  pause
  exit /b 1
)

echo.
echo P3009 recovery completed.
pause
exit /b 0
