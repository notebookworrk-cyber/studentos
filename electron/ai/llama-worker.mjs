/**
 * Standalone Node.js process that loads the GGUF model via node-llama-cpp
 * and exposes an HTTP API. Electron's main process spawns this and
 * communicates via localhost HTTP — avoids Electron ABI mismatch.
 */
import { createServer } from "node:http";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";

const MODEL_PATH = process.env.MODEL_PATH;
const WORKER_TOKEN = process.env.WORKER_TOKEN;
const PORT = 0; // OS picks a free port

let _llama = null;
let _LlamaChatSession = null;
let _model = null;
let _context = null;
let _sequence = null;
let _chatSession = null;
let _ready = false;

const SYSTEM_PROMPT = "You are StudentOS AI, a helpful educational assistant. You help students with their studies, homework, and learning. Be concise, clear, and encouraging.";

function log(msg) {
  process.stdout.write(`[worker] ${msg}\n`);
}

// ponytail: single stateful session — /reset clears it; per-request transcripts if quality demands
function newSession() {
  try { _chatSession?.dispose?.(); } catch {}
  _chatSession = new _LlamaChatSession({
    contextSequence: _sequence,
    systemPrompt: SYSTEM_PROMPT,
  });
}

async function initModel() {
  log("PROGRESS:importing");
  log("Loading node-llama-cpp...");
  const llamaCpp = await import("node-llama-cpp");
  const { LlamaChatSession } = await import("node-llama-cpp");
  _LlamaChatSession = LlamaChatSession;
  log("PROGRESS:init");
  log("Calling getLlama()...");
  _llama = await llamaCpp.getLlama({ gpu: "vulkan" });
  log("PROGRESS:loading");
  log("getLlama() done. Loading model from: " + MODEL_PATH);

  _model = await _llama.loadModel({ modelPath: MODEL_PATH });
  log("PROGRESS:context");
  log("Model loaded. Creating context...");
  _context = await _model.createContext({ contextSize: 2048 });
  log("PROGRESS:ready");
  log("Context created.");
  _sequence = _context.getSequence();
  log("Sequence obtained. Creating chat session...");

  newSession();

  _ready = true;
  log("Model ready!");
}

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (c) => {
      total += c.length;
      if (total > MAX_BODY_BYTES) {
        req.destroy();
        reject(new Error("Request body too large"));
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString()));
    req.on("error", reject);
  });
}

function json(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(body);
}

function authorized(req) {
  return WORKER_TOKEN && req.headers.authorization === `Bearer ${WORKER_TOKEN}`;
}

const server = createServer(async (req, res) => {
  try {
    if (!authorized(req)) {
      res.writeHead(401);
      return res.end();
    }

    if (req.method === "GET" && req.url === "/health") {
      return json(res, 200, { ready: _ready });
    }

    if (req.method === "POST" && req.url === "/generate") {
      if (!_ready) return json(res, 503, { error: "Model not loaded" });
      const { prompt, temperature = 0.7, maxTokens: rawMax = 512 } = JSON.parse(await readBody(req));
      const maxTokens = Math.max(1, Math.min(4096, Math.floor(rawMax)));
      log(`Generate: ${prompt.slice(0, 80)}...`);
      const startTime = Date.now();
      const text = await _chatSession.prompt(prompt, { temperature, maxTokens });
      log(`Generated in ${Date.now() - startTime}ms: ${text.slice(0, 100)}...`);
      return json(res, 200, { text });
    }

    if (req.method === "POST" && req.url === "/reset") {
      if (!_ready) return json(res, 503, { error: "Model not loaded" });
      newSession();
      log("Chat session reset");
      return json(res, 200, { ok: true });
    }

    if (req.method === "POST" && req.url === "/generate-stream") {
      if (!_ready) return json(res, 503, { error: "Model not loaded" });
      const { prompt, temperature = 0.7, maxTokens: rawMax = 512 } = JSON.parse(await readBody(req));
      const maxTokens = Math.max(1, Math.min(4096, Math.floor(rawMax)));
      log(`Stream: ${prompt.slice(0, 80)}...`);
      // Client disconnect aborts generation
      const controller = new AbortController();
      req.on("close", () => controller.abort());
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });
      const startTime = Date.now();
      let fullText = "";
      try {
        await _chatSession.prompt(prompt, {
          temperature,
          maxTokens,
          stopSignal: controller.signal,
          onTextChunk(chunk) {
            fullText += chunk;
            res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
          },
        });
        log(`Streamed in ${Date.now() - startTime}ms: ${fullText.slice(0, 100)}...`);
        res.write(`data: ${JSON.stringify({ done: true, text: fullText })}\n\n`);
      } catch (err) {
        log("Stream error: " + err.message);
        res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      }
      res.end();
      return;
    }

    if (req.method === "POST" && req.url === "/test") {
      if (!_ready) return json(res, 503, { error: "Model not loaded" });
      log("Running test...");
      const text = await _chatSession.prompt(
        "Reply with the single word READY.",
        { temperature: 0.1, maxTokens: 10 }
      );
      log("Test result: " + text);
      return json(res, 200, { text });
    }

    json(res, 404, { error: "Not found" });
  } catch (err) {
    log("Error: " + String(err.message));
    json(res, 500, { error: String(err.message || err) });
  }
});

server.listen(0, "127.0.0.1", async () => {
  const port = server.address().port;
  // Write port to stdout so the parent process can read it
  log(`PORT:${port}`);

  try {
    await initModel();
  } catch (err) {
    log("FAILED: " + String(err.message || err));
    process.exit(1);
  }
});

// Graceful shutdown
process.on("SIGTERM", () => {
  log("Shutting down...");
  try { if (_chatSession) _chatSession.dispose(); } catch {}
  try { if (_sequence) _sequence.dispose?.(); } catch {}
  try { if (_context) _context.dispose(); } catch {}
  try { if (_model) _model.dispose(); } catch {}
  server.close();
  process.exit(0);
});

process.on("SIGINT", () => process.emit("SIGTERM"));
