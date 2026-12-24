import "dotenv/config";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import JSZip from "jszip";
import { WebSocketServer, WebSocket } from "ws";
import {
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  ThinkingLevel,
  Type,
} from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

function getApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY?.trim() || undefined;
}

const ai = new GoogleGenAI({
  apiKey: getApiKey(),
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: getApiKey(),
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: getApiKey(),
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("API_KEY_INVALID") || raw.includes("403") || raw.includes("PERMISSION_DENIED")) {
    return {
      status: 403,
      message: "Invalid or missing Gemini API key. Please verify GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Rate limit reached. Please wait a moment and try again.",
    };
  }
  return {
    status: 500,
    message: raw || "Unexpected server error while processing Gemini request.",
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "30mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, hasKey: Boolean(getApiKey()) });
  });

  // Download complete runnable local source bundle (.zip)
  app.get("/api/download-source", async (_req, res) => {
    try {
      const zip = new JSZip();
      const rootFolder = zip.folder("mozhi-tamil-dictation");
      if (!rootFolder) {
        res.status(500).json({ error: "Failed to create archive." });
        return;
      }

      const rootFiles = [
        "package.json",
        "tsconfig.json",
        "vite.config.ts",
        "server.ts",
        "index.html",
        "metadata.json",
        ".env.example",
        ".gitignore",
        "README.md",
      ];

      for (const fileName of rootFiles) {
        const fullPath = path.resolve(__dirname, fileName);
        if (fs.existsSync(fullPath)) {
          rootFolder.file(fileName, fs.readFileSync(fullPath));
        }
      }

      const addDirRecursively = (dirName: string) => {
        const baseDir = path.resolve(__dirname, dirName);
        if (!fs.existsSync(baseDir)) return;
        const walk = (currentDir: string, relPrefix: string) => {
          const entries = fs.readdirSync(currentDir, { withFileTypes: true });
          for (const entry of entries) {
            if (entry.name.startsWith(".")) continue;
            const full = path.join(currentDir, entry.name);
            const rel = path.posix.join(relPrefix, entry.name);
            if (entry.isDirectory()) {
              walk(full, rel);
            } else {
              rootFolder.file(rel, fs.readFileSync(full));
            }
          }
        };
        walk(baseDir, dirName);
      };

      addDirRecursively("src");
      addDirRecursively("public");

      // Convenience local launcher scripts
      rootFolder.file(
        "start-local.sh",
        `#!/usr/bin/env bash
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
`,
        { unixPermissions: "755" }
      );

      rootFolder.file(
        "start-local.bat",
        `@echo off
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
`
      );

      const zipBuffer = await zip.generateAsync({
        type: "nodebuffer",
        compression: "DEFLATE",
        compressionOptions: { level: 6 },
      });

      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="mozhi-tamil-dictation-local.zip"'
      );
      res.send(zipBuffer);
    } catch (err) {
      console.error("Failed to package local source ZIP:", err);
      res.status(500).json({ error: "Unable to generate local app bundle." });
    }
  });

  // 1. Pre-recorded audio transcription -> Tamil script
  app.post("/api/transcribe-audio", async (req, res) => {
    if (!getApiKey()) {
      res.status(403).json({ error: "GEMINI_API_KEY is not configured in Settings > Secrets." });
      return;
    }

    const { audioBase64, mimeType, sourceMode = "tamil", register = "natural" } = req.body ?? {};
    if (!audioBase64 || typeof audioBase64 !== "string") {
      res.status(400).json({ error: "Missing audioBase64 payload." });
      return;
    }

    const safeMime = typeof mimeType === "string" && mimeType.startsWith("audio/") ? mimeType : "audio/webm";

    try {
      const promptText =
        sourceMode === "english_to_tamil"
          ? "Transcribe this audio accurately verbatim in its original spoken language."
          : "Transcribe this Tamil or mixed Tamil-English audio accurately. Write all Tamil words strictly in proper Tamil Unicode script (தமிழ் எழுத்துகள்) with accurate punctuation.";

      const transcribeRes = await ai.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: audioBase64,
              },
            },
            { text: promptText },
          ],
        },
      });

      const rawTranscript = (transcribeRes.text ?? "").trim();
      if (!rawTranscript) {
        res.json({
          rawTranscript: "",
          tamilText: "",
          romanization: "",
          englishMeaning: "",
          segments: [],
        });
        return;
      }

      // Convert / normalize into clean Tamil script + Romanization + English gloss + logical segments
      const registerInstruction =
        register === "formal"
          ? "Use formal literary/written Tamil (எழுத்து வழக்கு) with proper grammar and sandhi."
          : "Preserve natural spoken Tamil (பேச்சு வழக்கு) fidelity while fixing obvious punctuation.";

      const refineRes = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Process the following transcribed speech (${sourceMode === "english_to_tamil" ? "translate into natural Tamil script" : "convert/normalize any Romanized or spoken fragments into clean Tamil Unicode script"}).\n${registerInstruction}\n\nTranscript:\n${rawTranscript}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              tamilText: {
                type: Type.STRING,
                description: "The complete output in clean Tamil Unicode script.",
              },
              romanization: {
                type: Type.STRING,
                description: "Readable phonetic Latin transliteration of the Tamil script.",
              },
              englishMeaning: {
                type: Type.STRING,
                description: "Accurate English translation of the passage.",
              },
              segments: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    tamil: { type: Type.STRING },
                    phonetic: { type: Type.STRING },
                    english: { type: Type.STRING },
                  },
                },
              },
            },
            required: ["tamilText", "romanization", "englishMeaning", "segments"],
          },
        },
      });

      const parsed = JSON.parse((refineRes.text ?? "{}").trim());
      res.json({
        rawTranscript,
        tamilText: parsed.tamilText ?? rawTranscript,
        romanization: parsed.romanization ?? "",
        englishMeaning: parsed.englishMeaning ?? "",
        segments: Array.isArray(parsed.segments) ? parsed.segments : [],
      });
    } catch (err) {
      console.error("Audio transcription error:", err);
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Tanglish / English -> Tamil Script Converter & Tamil Grammar Polisher
  app.post("/api/tamil/convert", async (req, res) => {
    if (!getApiKey()) {
      res.status(403).json({ error: "GEMINI_API_KEY is not configured in Settings > Secrets." });
      return;
    }

    const { text, action = "transliterate" } = req.body ?? {};
    if (!text || typeof text !== "string" || !text.trim()) {
      res.status(400).json({ error: "Please provide text to convert." });
      return;
    }

    let instruction = "";
    switch (action) {
      case "polish_formal":
        instruction =
          "Convert and polish the following Tamil (or Tanglish/mixed) text into clean, grammatically accurate formal written Tamil (எழுத்து வழக்கு / செந்தமிழ்) with proper sandhi (புணர்ச்சி) and punctuation. Do not omit meaning.";
        break;
      case "polish_spoken":
        instruction =
          "Refine the following Tamil (or Tanglish/mixed) text into natural, warm, everyday conversational Tamil script (பேச்சுத் தமிழ்) with clean punctuation.";
        break;
      case "translate_en_to_ta":
        instruction =
          "Translate the following English text into natural, idiomatic Tamil Unicode script. Provide phonetic Romanization and preserve the original meaning.";
        break;
      case "romanize_gloss":
        instruction =
          "Keep the Tamil text faithful (only fix minor Unicode spacing/typo errors if obvious), and produce an accurate readable phonetic Latin Romanization, English translation, and brief grammar/vocabulary notes.";
        break;
      case "transliterate":
      default:
        instruction =
          "Convert the following Romanized Tamil (Tanglish) or mixed Tamil-English input into accurate Tamil Unicode script (தமிழ் எழுத்துகள்). If parts are English loanwords commonly kept in Tamil or transliterated, convert phonetically into natural Tamil script unless a pure Tamil equivalent is standard.";
        break;
    }

    try {
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `${instruction}\n\nInput:\n${text.trim()}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              tamilText: { type: Type.STRING },
              romanization: { type: Type.STRING },
              englishMeaning: { type: Type.STRING },
              notes: { type: Type.STRING },
            },
            required: ["tamilText", "romanization", "englishMeaning", "notes"],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json({
        tamilText: parsed.tamilText ?? "",
        romanization: parsed.romanization ?? "",
        englishMeaning: parsed.englishMeaning ?? "",
        notes: parsed.notes ?? "",
      });
    } catch (err) {
      console.error("Tamil convert error:", err);
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Tamil Text-to-Speech Playback (WAV)
  app.post("/api/tamil/tts", async (req, res) => {
    if (!getApiKey()) {
      res.status(403).json({ error: "GEMINI_API_KEY is not configured in Settings > Secrets." });
      return;
    }

    const { text, voiceName = "Kore" } = req.body ?? {};
    if (!text || typeof text !== "string" || !text.trim()) {
      res.status(400).json({ error: "Please provide Tamil text to read aloud." });
      return;
    }

    try {
      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: text.trim().slice(0, 2000),
                speechMetadata: {
                  style: "Clear, natural, articulate Tamil pronunciation at a steady pace",
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: String(voiceName || "Kore") },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: "No audio returned by TTS model." });
        return;
      }

      res.json({ audioBase64: base64Audio, mimeType: "audio/wav" });
    } catch (err) {
      console.error("Tamil TTS error:", err);
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  const server = http.createServer(app);

  // WebSocket server for Real-Time Dictation (Gemini Live API)
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
    if (url.pathname === "/api/live") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    }
  });

  wss.on("connection", async (clientWs: WebSocket, request) => {
    const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
    const mode = url.searchParams.get("mode") || "tamil"; // "tamil" | "auto" | "en_to_ta"

    if (!getApiKey()) {
      clientWs.send(
        JSON.stringify({
          type: "error",
          message: "GEMINI_API_KEY is not configured in Settings > Secrets.",
        })
      );
      clientWs.close();
      return;
    }

    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosing = false;

    const safeSend = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      if (mode === "en_to_ta") {
        liveSession = await liveAi.live.connect({
          model: "gemini-4-live-translate",
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            translationConfig: {
              targetLanguageCode: "ta",
              echoTargetLanguage: false,
            },
          },
          callbacks: {
            onopen: () => {
              safeSend({ type: "ready", mode });
            },
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                safeSend({
                  type: "source_interim",
                  text: content.inputTranscription.text,
                });
              }
              if (content?.outputTranscription?.text) {
                safeSend({
                  type: "final",
                  text: content.outputTranscription.text,
                });
              }
              if (content?.turnComplete) {
                safeSend({ type: "turn_complete" });
              }
            },
            onerror: (err: unknown) => {
              console.error("Gemini Live Translate error:", err);
              safeSend({
                type: "error",
                message: err instanceof Error ? err.message : "Live translation connection error.",
              });
            },
            onclose: () => {
              if (!isClosing) {
                safeSend({ type: "closed" });
              }
            },
          },
        });
      } else {
        liveSession = await liveAi.live.connect({
          model: "gemini-3.5-transcribe-live",
          config: {
            responseModalities: [Modality.TEXT],
            inputAudioTranscription: {
              languageCodes: mode === "tamil" ? ["ta-IN"] : [],
            },
          },
          callbacks: {
            onopen: () => {
              safeSend({ type: "ready", mode });
            },
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.interimInputTranscription?.text) {
                safeSend({
                  type: "interim",
                  text: content.interimInputTranscription.text,
                });
              }
              if (content?.inputTranscription?.text) {
                safeSend({
                  type: "final",
                  text: content.inputTranscription.text,
                });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.text) {
                  safeSend({
                    type: "final",
                    text: part.text,
                  });
                }
              }
              if (content?.turnComplete) {
                safeSend({ type: "turn_complete" });
              }
            },
            onerror: (err: unknown) => {
              console.error("Gemini Live Transcribe error:", err);
              safeSend({
                type: "error",
                message: err instanceof Error ? err.message : "Live transcription connection error.",
              });
            },
            onclose: () => {
              if (!isClosing) {
                safeSend({ type: "closed" });
              }
            },
          },
        });
      }
    } catch (err) {
      console.error("Failed to open Gemini Live session:", err);
      const { message } = formatApiError(err);
      safeSend({ type: "error", message });
      clientWs.close();
      return;
    }

    clientWs.on("message", (raw) => {
      if (!liveSession || isClosing) return;
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "audio" && typeof msg.data === "string") {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: "audio/pcm;rate=16000",
            },
          });
        }
      } catch (err) {
        console.error("Error forwarding audio chunk:", err);
      }
    });

    clientWs.on("close", () => {
      isClosing = true;
      try {
        liveSession?.close();
      } catch {
        // Ignore close errors
      }
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Mozhi server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
