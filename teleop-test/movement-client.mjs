/**
 * WebSocket client that connects to OpenMind's cloud API to receive
 * movement commands from the teleops portal.
 *
 * This simulates what the orchestrator does on the robot - it connects
 * to the cloud WebSocket, receives commands, and displays them.
 *
 * Usage:
 *   node movement-client.mjs
 */

import WebSocket from "ws";
import { loadEnv } from "./env-loader.mjs";

const { apiKey, apiKeyId } = loadEnv();

const API_WS_URL = `wss://api.openmind.org/api/core/teleops/api?api_key=${apiKey}`;
const POSE_WS_URL = `wss://api.openmind.org/api/core/teleops/pose?api_key=${apiKey}`;
const MAPS_WS_URL = `wss://api.openmind.org/api/core/teleops/maps?api_key=${apiKey}`;

let reconnectDelay = 2000;
const MAX_RECONNECT_DELAY = 30000;

// Track movement state
let lastVx = 0, lastVy = 0, lastVyaw = 0;
let commandCount = 0;

function formatTimestamp() {
  return new Date().toISOString().slice(11, 23);
}

function connectApiWs() {
  console.log(`[${formatTimestamp()}] Connecting to cloud API WebSocket...`);

  const ws = new WebSocket(API_WS_URL);

  ws.on("open", () => {
    console.log(`[${formatTimestamp()}] Connected to cloud API WebSocket`);
    console.log(`[${formatTimestamp()}] Waiting for commands from portal.openmind.org/teleops...\n`);
    reconnectDelay = 2000;
  });

  ws.on("message", (data) => {
    try {
      const msg = JSON.parse(data.toString());
      commandCount++;

      const action = msg.action || "unknown";
      const requestId = msg.request_id || "N/A";

      if (action === "remote_control") {
        const params = typeof msg.parameters === "string"
          ? JSON.parse(msg.parameters)
          : msg.parameters || {};

        const vx = params.vx || 0;
        const vy = params.vy || 0;
        const vyaw = params.vyaw || 0;

        // Only log if values changed
        if (vx !== lastVx || vy !== lastVy || vyaw !== lastVyaw) {
          const direction = [];
          if (vx > 0) direction.push("FORWARD");
          if (vx < 0) direction.push("BACKWARD");
          if (vy > 0) direction.push("LEFT");
          if (vy < 0) direction.push("RIGHT");
          if (vyaw > 0) direction.push("TURN-LEFT");
          if (vyaw < 0) direction.push("TURN-RIGHT");
          if (direction.length === 0) direction.push("STOP");

          console.log(
            `[${formatTimestamp()}] #${commandCount} MOVE: ` +
            `vx=${vx.toFixed(3)} vy=${vy.toFixed(3)} vyaw=${vyaw.toFixed(3)} ` +
            `[${direction.join(" + ")}]`
          );

          lastVx = vx;
          lastVy = vy;
          lastVyaw = vyaw;
        }

        // Send acknowledgment back
        const response = {
          time: Date.now() / 1000,
          request_id: requestId,
          code: 200,
          status: "success",
          message: `Remote control command received: vx=${vx}, vy=${vy}, vyaw=${vyaw}`,
        };
        ws.send(JSON.stringify(response));
      } else {
        console.log(
          `[${formatTimestamp()}] #${commandCount} ACTION: ${action} | params: ${JSON.stringify(msg.parameters || {})}`
        );
      }
    } catch (err) {
      console.log(`[${formatTimestamp()}] Raw message: ${data.toString().slice(0, 200)}`);
    }
  });

  ws.on("close", (code, reason) => {
    console.log(`[${formatTimestamp()}] API WebSocket closed (code: ${code}). Reconnecting in ${reconnectDelay / 1000}s...`);
    setTimeout(connectApiWs, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 1.5, MAX_RECONNECT_DELAY);
  });

  ws.on("error", (err) => {
    console.error(`[${formatTimestamp()}] API WebSocket error: ${err.message}`);
  });

  return ws;
}

// Also send fake pose data to appear on the portal map
function connectPoseWs() {
  console.log(`[${formatTimestamp()}] Connecting to pose WebSocket...`);

  const ws = new WebSocket(POSE_WS_URL);

  ws.on("open", () => {
    console.log(`[${formatTimestamp()}] Connected to pose WebSocket`);

    // Send a periodic fake pose to show robot on the portal map
    const poseInterval = setInterval(() => {
      if (ws.readyState !== WebSocket.OPEN) {
        clearInterval(poseInterval);
        return;
      }

      const poseData = {
        time: Date.now() / 1000,
        position: { x: 0.0, y: 0.0, z: 0.0 },
        orientation: { x: 0.0, y: 0.0, z: 0.0, w: 1.0 },
      };
      ws.send(JSON.stringify(poseData));
    }, 1000);
  });

  ws.on("close", () => {
    console.log(`[${formatTimestamp()}] Pose WebSocket closed. Reconnecting...`);
    setTimeout(connectPoseWs, reconnectDelay);
  });

  ws.on("error", (err) => {
    console.error(`[${formatTimestamp()}] Pose WebSocket error: ${err.message}`);
  });

  return ws;
}

// Connect to Maps WebSocket and send periodic empty map data
function connectMapsWs() {
  console.log(`[${formatTimestamp()}] Connecting to maps WebSocket...`);

  const ws = new WebSocket(MAPS_WS_URL);

  ws.on("open", () => {
    console.log(`[${formatTimestamp()}] Connected to maps WebSocket`);

    // Send periodic empty map data
    const mapInterval = setInterval(() => {
      if (ws.readyState !== WebSocket.OPEN) {
        clearInterval(mapInterval);
        return;
      }

      const mapData = {
        time: Date.now() / 1000,
        width: 100,
        height: 100,
        resolution: 0.05,
        origin: { x: -2.5, y: -2.5, z: 0.0 },
        data: [],
      };
      ws.send(JSON.stringify(mapData));
    }, 5000);
  });

  ws.on("close", () => {
    console.log(`[${formatTimestamp()}] Maps WebSocket closed. Reconnecting...`);
    setTimeout(connectMapsWs, reconnectDelay);
  });

  ws.on("error", (err) => {
    console.error(`[${formatTimestamp()}] Maps WebSocket error: ${err.message}`);
  });

  return ws;
}

console.log("=== OpenMind Teleop Movement Command Receiver ===");
console.log(`API Key ID: ${apiKeyId}`);
console.log(`API endpoint: wss://api.openmind.org/api/core/teleops/api`);
console.log(`Pose endpoint: wss://api.openmind.org/api/core/teleops/pose`);
console.log(`Maps endpoint: wss://api.openmind.org/api/core/teleops/maps`);
console.log("---");
console.log("Open https://portal.openmind.org/teleops in your browser");
console.log("Use the joystick/WASD controls to send movement commands");
console.log("Press Ctrl+C to stop.\n");

connectApiWs();
connectPoseWs();
connectMapsWs();
