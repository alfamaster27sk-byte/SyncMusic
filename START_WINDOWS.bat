@echo off
chcp 65001 >nul
echo.
echo === SyncMusic: Локальный запуск ===
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo Node.js не установлен. Скачайте его с https://nodejs.org (кнопка LTS) и запустите этот файл снова.
  pause
  exit /b
)
if not exist node_modules (
  echo Устанавливаю пакеты первый раз, подождите 1-2 минуты...
  call npm install
)
start http://localhost:3000
call npm run dev
pause
