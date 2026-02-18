import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

export function loadEnv() {
  try {
    const envPath = join(__dirname, ".env");
    const content = readFileSync(envPath, "utf-8");
    for (const line of content.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const value = trimmed.slice(eqIdx + 1).trim();
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
  } catch {
    // .env file not found, rely on environment variables
  }

  const apiKey = process.env.OM_API_KEY;
  const apiKeyId = process.env.OM_API_KEY_ID;

  if (!apiKey || apiKey === "your_api_key_here") {
    console.error("ERROR: OM_API_KEY not set. Edit .env file or set environment variable.");
    process.exit(1);
  }
  if (!apiKeyId || apiKeyId === "your_api_key_id_here") {
    console.error("ERROR: OM_API_KEY_ID not set. Edit .env file or set environment variable.");
    process.exit(1);
  }

  return { apiKey, apiKeyId };
}
