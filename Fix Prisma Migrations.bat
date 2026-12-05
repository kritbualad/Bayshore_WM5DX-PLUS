@echo off
setlocal EnableExtensions
cd /d "%~dp0"

echo ================================================
echo Bayshore Prisma migration recovery
 echo ================================================
echo.

if not exist "prisma\migrations" (
  echo ERROR: prisma\migrations was not found.
  pause
  exit /b 1
)

set FAILED=20220829092832_wanted_list
if not exist "prisma\migrations\%FAILED%\migration.sql" if exist "prisma\legacy-migrations-upload\%FAILED%\migration.sql" (
  echo Restoring failed migration temporarily so Prisma can resolve its recorded name
  mkdir "prisma\migrations\%FAILED%" >nul 2>&1
  copy /Y "prisma\legacy-migrations-upload\%FAILED%\migration.sql" "prisma\migrations\%FAILED%\migration.sql" >nul
)
if exist "prisma\migrations\%FAILED%\migration.sql" (
  echo Marking failed legacy migration as rolled back: %FAILED%
  call npx prisma migrate resolve --rolled-back %FAILED%
  if errorlevel 1 (
    echo ERROR: Prisma could not mark %FAILED% as rolled back.
    echo Check DATABASE_URL/POSTGRES_URL and database connectivity.
    pause
    exit /b 1
  )
)

set FAILED2=20261204000700_legacy_ghost_expedition_date_2
if exist "prisma\migrations\%FAILED2%\migration.sql" (
  echo Marking failed compatibility migration as rolled back: %FAILED2%
  call npx prisma migrate resolve --rolled-back %FAILED2%
  if errorlevel 1 (
    echo ERROR: Prisma could not mark %FAILED2% as rolled back.
    echo Check DATABASE_URL/POSTGRES_URL and database connectivity.
    pause
    exit /b 1
  )
)

if not exist "prisma\legacy-migrations-upload" mkdir "prisma\legacy-migrations-upload"

for %%D in (
  20220829092832_wanted_list
  20220829100223_wanted_list_2
  20220829101209_wanted_list_3
  20220830091920_wanted_lock
  20220902044708_rg_stamp
  20220910081306_ghost_expedition_date
  20220910081532_ghost_expedition_date_2
  20230113135538_wanted_lock
  20240624124049_rgregions
) do (
  if exist "prisma\migrations\%%D" (
    if exist "prisma\legacy-migrations-upload\%%D" (
      echo Removing temporary/duplicate active copy %%D
      rmdir /S /Q "prisma\migrations\%%D"
    ) else (
      echo Moving old migration %%D out of active order
      move /Y "prisma\migrations\%%D" "prisma\legacy-migrations-upload\%%D" >nul
    )
  )
)

echo.
echo Applying ordered active migrations...
call npx prisma migrate deploy
if errorlevel 1 (
  echo ERROR: migrate deploy failed. No database reset was performed.
  pause
  exit /b 1
)

echo.
echo Generating Prisma Client...
call npx prisma generate
if errorlevel 1 (
  echo WARNING: Prisma Client generation failed. Migration deploy succeeded.
  pause
  exit /b 1
)

echo.
echo Migration recovery completed successfully.
echo Legacy files are preserved in prisma\legacy-migrations-upload.
pause
exit /b 0
