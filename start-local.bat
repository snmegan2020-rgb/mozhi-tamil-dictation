@echo off
cd /d "%~dp0"
if not exist ".env" if exist ".env.example" (
  copy ".env.example" ".env" >nul
  echo Created .env from .env.example. Please add your GEMINI_API_KEY inside .env.
)
if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
)
echo Starting Mozhi at http://localhost:3000
start "" http://localhost:3000
call npm run dev
