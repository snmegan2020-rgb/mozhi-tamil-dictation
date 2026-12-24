# Mozhi — Voice to Tamil Script Converter

Run Mozhi locally on Windows, macOS, or Linux.

## Prerequisites
- **Node.js 20+** (recommended: Node 22 LTS) — https://nodejs.org
- A **Gemini API Key** from Google AI Studio

## Quick Start

1. **Create your `.env` file** in this folder (copy `.env.example`):
   ```bash
   cp .env.example .env
   ```
   Open `.env` and set your key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

2. **Install dependencies and start the app**:
   ```bash
   npm install
   npm run dev
   ```
   Or double-click `start-local.bat` (Windows) / run `./start-local.sh` (macOS & Linux).

3. **Open in your browser**:
   Visit [http://localhost:3000](http://localhost:3000)

   You can also click **Install Desktop App** inside Mozhi (Chrome or Edge) to pin it as a standalone desktop application window.

## Production Build

```bash
npm run build
NODE_ENV=production npm start
```
