/**
 * Stream a test video pattern (or webcam) to OpenMind's video ingest via FFmpeg.
 *
 * Usage:
 *   node stream-video.mjs              # Stream a test color bar pattern
 *   node stream-video.mjs --webcam     # Stream from your webcam (device index 0)
 *   node stream-video.mjs --webcam 1   # Stream from webcam device index 1
 */

import { spawn } from "child_process";
import { existsSync } from "fs";
import { loadEnv } from "./env-loader.mjs";

// Find ffmpeg - check PATH first, then winget install location
const WINGET_FFMPEG = "C:/Users/HP/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.0.1-full_build/bin/ffmpeg.exe";
const ffmpegBin = existsSync(WINGET_FFMPEG) ? WINGET_FFMPEG : "ffmpeg";

const { apiKey, apiKeyId } = loadEnv();

const rtspUrl = `rtsp://api-video-ingest.openmind.org:8554/front_camera/${apiKeyId}?api_key=${apiKey}`;

// Parse arguments
const args = process.argv.slice(2);
const useWebcam = args.includes("--webcam");
const webcamIndex = (() => {
  const idx = args.indexOf("--webcam");
  if (idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith("--")) {
    return args[idx + 1];
  }
  return "0";
})();

let ffmpegArgs;

if (useWebcam) {
  // Windows webcam via DirectShow
  console.log(`Streaming webcam (device index ${webcamIndex}) to OpenMind portal...`);
  ffmpegArgs = [
    "-f", "dshow",
    "-video_size", "640x480",
    "-framerate", "15",
    "-i", `video=@device_pnp_${webcamIndex}`,
    // If the above doesn't work, try listing devices first with:
    //   ffmpeg -list_devices true -f dshow -i dummy
    // Then use the exact device name like:
    //   "-i", "video=Integrated Camera",
    "-c:v", "libx264",
    "-preset", "ultrafast",
    "-tune", "zerolatency",
    "-b:v", "500k",
    "-g", "30",
    "-keyint_min", "15",
    "-f", "rtsp",
    "-rtsp_transport", "tcp",
    rtspUrl,
  ];
} else {
  // Generate test pattern (color bars with timestamp)
  console.log("Streaming test pattern to OpenMind portal...");
  ffmpegArgs = [
    "-re",
    "-f", "lavfi",
    "-i", "testsrc=duration=3600:size=640x480:rate=15,drawtext=text='OpenMind Teleop Test - %{localtime}':fontsize=24:fontcolor=white:x=(w-text_w)/2:y=h-50:box=1:boxcolor=black@0.5",
    "-c:v", "libx264",
    "-preset", "ultrafast",
    "-tune", "zerolatency",
    "-b:v", "500k",
    "-g", "30",
    "-keyint_min", "15",
    "-f", "rtsp",
    "-rtsp_transport", "tcp",
    rtspUrl,
  ];
}

console.log(`RTSP target: rtsp://api-video-ingest.openmind.org:8554/front_camera/${apiKeyId}`);
console.log("Press Ctrl+C to stop.\n");

console.log(`Using FFmpeg: ${ffmpegBin}`);
const ffmpeg = spawn(ffmpegBin, ffmpegArgs, { stdio: ["ignore", "pipe", "pipe"] });

ffmpeg.stdout.on("data", (data) => {
  process.stdout.write(data);
});

ffmpeg.stderr.on("data", (data) => {
  // Show all FFmpeg output for debugging
  process.stderr.write(data);
});

ffmpeg.on("close", (code) => {
  console.log(`\nFFmpeg exited with code ${code}`);
  if (code !== 0) {
    console.log("\nTroubleshooting:");
    console.log("  1. Make sure FFmpeg is installed: winget install Gyan.FFmpeg");
    console.log("  2. Restart your terminal after installing FFmpeg");
    console.log("  3. Check that your OM_API_KEY and OM_API_KEY_ID are correct in .env");
    if (useWebcam) {
      console.log("  4. List webcam devices: ffmpeg -list_devices true -f dshow -i dummy");
      console.log("     Then update the device name in this script.");
    }
  }
});

ffmpeg.on("error", (err) => {
  if (err.code === "ENOENT") {
    console.error("FFmpeg not found! Install it with: winget install Gyan.FFmpeg");
    console.error("Then restart your terminal.");
  } else {
    console.error("Failed to start FFmpeg:", err.message);
  }
});

process.on("SIGINT", () => {
  console.log("\nStopping stream...");
  ffmpeg.kill("SIGINT");
});
