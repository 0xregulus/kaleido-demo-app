/**
 * Rhine Digital — Institutional Custody Platform Demo
 * =====================================================
 * Zero-dependency Node.js server (no npm install needed).
 *
 * Usage:
 *   node server.js
 *   → open http://localhost:3000
 */

const http = require("http");
const fs = require("fs");
const path = require("path");
const { loadEnv } = require("./src/utils/env");
const { proxyRequest, readBody } = require("./src/utils/proxy");
const { MIME } = require("./src/utils/mime");

loadEnv(path.join(__dirname, ".env"));

const PORT = process.env.PORT || 3000;

// Config object derived from env — served to the frontend as defaults
const ENV_CONFIG = {
  walletUrl: process.env.WALLET_URL || "",
  nodeUrl: process.env.NODE_URL || "",
  appId: process.env.APP_ID || "",
  appPass: process.env.APP_PASSWORD || "",
  recipient: process.env.RECIPIENT_ADDR || "0x1111111111111111111111111111111111111111",
  chainId: process.env.CHAIN_ID || "12345",
};

// ─── Server ─────────────────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  // Config endpoint — frontend fetches this on load to get .env defaults
  if (req.method === "GET" && req.url === "/config") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(ENV_CONFIG));
  }

  // Proxy endpoint
  if (req.method === "POST" && req.url === "/proxy") {
    try {
      const raw = await readBody(req);
      const { url, method, headers, body } = JSON.parse(raw);
      if (!url) {
        res.writeHead(400, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ error: "url is required" }));
      }
      const result = await proxyRequest(url, method || "GET", headers || {}, body);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(result));
    } catch (err) {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // Static file serving
  let filePath = req.url === "/" ? "/index.html" : req.url;
  filePath = path.join(__dirname, "public", filePath);

  const ext = path.extname(filePath);
  const contentType = MIME[ext] || "application/octet-stream";

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not Found");
    } else {
      res.writeHead(200, { "Content-Type": contentType });
      res.end(data);
    }
  });
});

server.listen(PORT, () => {
  console.log("");
  console.log("  ┌─────────────────────────────────────────────┐");
  console.log("  │  Rhine Digital — Custody Platform Demo      │");
  console.log(`  │  http://localhost:${PORT}                      │`);
  console.log("  │                                             │");
  console.log("  │  No dependencies needed — pure Node.js      │");
  console.log("  └─────────────────────────────────────────────┘");
  console.log("");
});
