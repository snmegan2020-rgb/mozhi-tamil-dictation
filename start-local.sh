#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
  echo "Created .env from .env.example. Please add your GEMINI_API_KEY inside .env before dictating."
fi
if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  npm install
fi
echo "Starting Mozhi at http://localhost:3000"
npm run dev
