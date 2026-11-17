@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion

set "MYSQLDUMP=C:\wamp64\bin\mysql\mysql8.4.7\bin\mysqldump.exe"
set "BACKUP_DIR=%~dp0..\database\backups"
set "DB_NAME=restaurante_palma_sola"
set "DB_PORT=3306"
set "DB_USER=root"
set "DB_PASS="

REM Configuracion opcional generada por install.bat (una linea KEY=VALUE por archivo)
if exist "%~dp0backup-config.txt" (
    for /f "usebackq tokens=1,* delims==" %%a in ("%~dp0backup-config.txt") do set "%%a=%%b"
)

if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%"

for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd_HHmmss"') do set "TS=%%i"
set "OUT=%BACKUP_DIR%\mysql_full_%TS%.sql"

if defined DB_PASS (
    "%MYSQLDUMP%" -u %DB_USER% -P %DB_PORT% -p%DB_PASS% --single-transaction --routines --triggers --databases %DB_NAME% > "%OUT%" 2>>"%BACKUP_DIR%\backup_error.log"
) else (
    "%MYSQLDUMP%" -u %DB_USER% -P %DB_PORT% --single-transaction --routines --triggers --databases %DB_NAME% > "%OUT%" 2>>"%BACKUP_DIR%\backup_error.log"
)
set "RC=!ERRORLEVEL!"

if "!RC!"=="0" (
    echo [%date% %time%] Respaldo OK: %OUT% >> "%BACKUP_DIR%\backup_log.txt"
) else (
    echo [%date% %time%] ERROR rc=!RC! en respaldo ^(ver backup_error.log^) >> "%BACKUP_DIR%\backup_log.txt"
    del "%OUT%" 2>nul
)

REM Borrar todos los respaldos mysql_full_*.sql excepto el mas reciente
powershell -NoProfile -Command "Get-ChildItem '%BACKUP_DIR%\mysql_full_*.sql' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -Skip 1 | Remove-Item -Force"
endlocal
