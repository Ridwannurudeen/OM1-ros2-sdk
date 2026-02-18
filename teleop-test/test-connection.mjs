/**
 * Quick connectivity test - verifies that your API credentials work
 * by attempting to connect to all OpenMind WebSocket endpoints.
 *
 * Usage:
 *   node test-connection.mjs
 */

import WebSocket from "ws";
import { loadEnv } from "./env-loader.mjs";

const { apiKey, apiKeyId } = loadEnv();

const endpoints = [
  { name: "API (teleops commands)", url: `wss://api.openmind.org/api/core/teleops/api?api_key=${apiKey}` },
  { name: "Pose (robot position)", url: `wss://api.openmind.org/api/core/teleops/pose?api_key=${apiKey}` },
  { name: "Maps (occupancy grid)", url: `wss://api.openmind.org/api/core/teleops/maps?api_key=${apiKey}` },
];

console.log("=== OpenMind Connection Test ===");
console.log(`API Key ID: ${apiKeyId}`);
console.log(`API Key: ${apiKey.slice(0, 8)}...${apiKey.slice(-4)}\n`);

let completed = 0;
let passed = 0;

for (const endpoint of endpoints) {
  process.stdout.write(`Testing ${endpoint.name}... `);

  const ws = new WebSocket(endpoint.url);
  const timeout = setTimeout(() => {
    ws.close();
    console.log("TIMEOUT (5s)");
    checkDone();
  }, 5000);

  ws.on("open", () => {
    clearTimeout(timeout);
    console.log("OK - Connected");
    passed++;
    ws.close();
    checkDone();
  });

  ws.on("error", (err) => {
    clearTimeout(timeout);
    console.log(`FAILED - ${err.message}`);
    checkDone();
  });
}

function checkDone() {
  completed++;
  if (completed === endpoints.length) {
    console.log(`\n${passed}/${endpoints.length} endpoints connected successfully.`);
    if (passed === endpoints.length) {
      console.log("\nAll connections working. You can now run:");
      console.log("  1. npm run stream    # Start video streaming");
      console.log("  2. npm run control   # Start movement command receiver");
      console.log("  3. Open https://portal.openmind.org/teleops in your browser");
    } else {
      console.log("\nSome connections failed. Check:");
      console.log("  1. Your OM_API_KEY and OM_API_KEY_ID in the .env file");
      console.log("  2. Your internet connection");
      console.log("  3. Firewall settings (WebSocket on port 443 needs to be open)");
    }
    process.exit(passed === endpoints.length ? 0 : 1);
  }
}
