#!/usr/bin/env node
// Make a video with HappyWan through HaryAI (Alibaba Model Studio's own
// format, DashScope): submit, poll every 10 s, save the mp4. Node 18 or
// later, no dependencies.
//
//   node happywan.mjs "<prompt>" [options]
//   node happywan.mjs --task <id>            resume a task that was already submitted
//
// Options:
//   --duration <seconds>    default 5; -1 lets the model choose (with --edit, the input's length)
//   --resolution <480p|720p|1080p>   default 720p
//   --ratio <16:9|9:16|1:1|4:3|3:4|21:9|adaptive>   default 16:9 (adaptive with frames or a video)
//   --silent                no sound (sound is on by default, same price)
//   --first <img>           first frame (local file or URL)
//   --last <img>            last frame
//   --ref-image <img>       reference image, repeatable ("image 1", "image 2" in the prompt)
//   --ref-video <file>      reference video, repeatable ("video 1" in the prompt); its seconds are billed too
//   --ref-audio <file>      reference audio, repeatable ("audio 1" in the prompt)
//   --edit                  change the first --ref-video (its length follows the input)
//   --extend                continue the first --ref-video
//   --video-seconds <n>     the input videos' total length, when ffprobe isn't there to read it
//   --out <dir|file.mp4>    default ./out
//   --estimate              print the settings and the estimated price, then stop (nothing is submitted)
//   --yes                   skip the price line's 3 second pause
// Limits (lengths, reference counts) and prices are read from HaryAI's
// catalog at run time. Key: HARYAI_KEY, or else the file ~/.haryai/key.
// API reference: https://haryai.com/docs/video.md#happywan

import { execFileSync } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, extname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const MODEL = "happywan";
const BASE = (process.env.HARYAI_BASE_URL || "https://api.haryai.com").replace(/\/+$/, "");
// Desktop apps don't read shell profiles, so the key may also be in a file.
const key = process.env.HARYAI_KEY || (await readFile(join(homedir(), ".haryai", "key"), "utf8").catch(() => "")).trim();
if (!key) {
  console.error("No HaryAI key: HARYAI_KEY is not set and ~/.haryai/key doesn't exist. Ask the user to copy the agent prompt on https://haryai.com/en/dashboard and send it to you; it stores the key. Don't ask them to paste the key into the chat.");
  process.exit(1);
}

const o = { duration: "5", resolution: "720p", out: "out", image: [], video: [], audio: [] };
const REF = { "--ref-image": "image", "--ref-video": "video", "--ref-audio": "audio" };
const words = [];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (["--silent", "--edit", "--extend", "--yes", "--estimate"].includes(a)) o[a.slice(2)] = true;
  else if (REF[a]) o[REF[a]].push(argv[++i]);
  else if (a.startsWith("--")) o[a.slice(2)] = argv[++i];
  else words.push(a);
}
const prompt = words.join(" ");
const headers = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
const die = (msg) => {
  console.error(msg);
  process.exit(1);
};

// Network hiccups on a GET are retried; the task keeps running on the server.
async function getJSON(url) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, { headers });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      return { res, body: await res.json() };
    } catch (e) {
      if (i >= 30) throw e;
      await sleep(Math.min(5 * (i + 1), 30));
    }
  }
}

// The model's card: limits and this key's own prices from /v1/models, else
// the public catalog.
async function card() {
  const mine = await fetch(`${BASE}/v1/models`, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const own = (mine?.data || []).find((m) => m.id === MODEL && m.price);
  if (own) return own;
  for (let i = 0; i < 3; i++) {
    const cat = await fetch("https://haryai.com/models.json").then((r) => r.json()).catch(() => null);
    if (cat) return (cat.models || []).find((m) => m.id === MODEL) || null;
    await sleep(2);
  }
  return null;
}

const MIME = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".bmp": "image/bmp",
  ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm",
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".aac": "audio/aac",
};
async function media(src, type) {
  const url = /^(https?|data):/.test(src) ? src : `data:${MIME[extname(src).toLowerCase()] || "application/octet-stream"};base64,${(await readFile(src)).toString("base64")}`;
  return { type, url };
}

// A video's length in seconds, from ffprobe; null without it.
function seconds(src) {
  try {
    const out = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const s = Number(out.trim());
    return s > 0 ? s : null;
  } catch {
    return null;
  }
}

let id = o.task;
if (!id) {
  if (!prompt) die('Usage: node happywan.mjs "<prompt>" [--duration 5] [--resolution 720p] [--ratio 16:9] [--first img] [--last img] [--ref-image img] [--ref-video file] [--ref-audio file] [--edit | --extend] [--silent] [--estimate]');
  const m = await card();
  if (!m) die("Can't read HappyWan's details from HaryAI's catalog (https://haryai.com/models.json); try again.");
  const lim = m.references;
  const frames = o.first || o.last;
  const refs = o.image.length + o.video.length + o.audio.length;
  if (frames && refs) die("Use either --first/--last or --ref-image/--ref-video/--ref-audio, not both in one task.");
  if (o.image.length > lim.image) die(`At most ${lim.image} reference images.`);
  if (o.video.length > lim.video) die(`At most ${lim.video} reference videos.`);
  if (o.audio.length > lim.audio) die(`At most ${lim.audio} reference audio clips.`);
  if ((o.edit || o.extend) && !o.video.length) die("--edit and --extend need the video: add --ref-video <file>.");
  if (o.edit && o.extend) die("Either --edit or --extend.");
  if (o.edit && !argv.includes("--duration")) o.duration = "-1";
  const duration = Number(o.duration);
  if (duration !== -1 && !(duration >= m.seconds.min && duration <= m.seconds.max)) die(`--duration runs from ${m.seconds.min} to ${m.seconds.max} seconds, or -1.`);
  const res = String(o.resolution).toLowerCase();
  const perSecond = m.price.perSecond[res];
  if (!perSecond) die(`Resolutions: ${m.resolutions.join(", ")}.`);

  // The input videos' seconds are billed at the output price.
  let inSeconds = 0;
  let inKnown = true;
  if (o.video.length) {
    if (o["video-seconds"]) inSeconds = Number(o["video-seconds"]);
    else {
      const each = o.video.map(seconds);
      inKnown = each.every((s) => s != null);
      inSeconds = inKnown ? each.reduce((a, b) => a + b, 0) : lim.seconds;
    }
    if (inSeconds > lim.seconds) die(`The reference videos run ${inSeconds.toFixed(1)} s together; at most ${lim.seconds} s.`);
  }
  // -1: the edit is as long as its input; otherwise the model chooses, up to the longest clip.
  const outSeconds = duration !== -1 ? duration : o.edit && inKnown ? inSeconds : m.seconds.max;
  const upTo = (duration === -1 && !(o.edit && inKnown)) || !inKnown;
  const cost = perSecond * (outSeconds + inSeconds);
  const ratio = o.ratio || (frames || o.video.length ? "adaptive" : "16:9");
  const mode = o.edit ? "edit" : o.extend ? "extend" : null;
  console.log(
    `HappyWan, ${duration === -1 ? (o.edit ? "as long as video 1" : "length chosen by the model") : `${duration} s`}, ${res}, ${ratio}${o.silent ? ", no sound" : ", with sound"}` +
      `${mode ? `, ${mode} video 1` : ""}${refs ? `, references: ${[[o.image, "image"], [o.video, "video"], [o.audio, "audio"]].filter(([l]) => l.length).map(([l, k]) => `${l.length} ${k}`).join(", ")}` : ""}` +
      `: ${upTo ? "up to " : "about "}$${(cost + 1e-9).toFixed(2)} ($${perSecond} a second${inSeconds ? `, ${inKnown ? "" : "up to "}${Math.round(inSeconds)} s of input video billed too` : ""}${!inKnown ? "; pass --video-seconds for an exact quote" : ""})`,
  );
  if (o.estimate) process.exit(0);
  if (!o.yes) await sleep(3);

  const list = [];
  if (o.first) list.push(await media(o.first, "first_frame"));
  if (o.last) list.push(await media(o.last, "last_frame"));
  for (const f of o.image) list.push(await media(f, "reference_image"));
  for (const f of o.video) list.push(await media(f, "reference_video"));
  for (const f of o.audio) list.push(await media(f, "reference_audio"));
  // Always send duration: without it the longest clip is held from the balance.
  const parameters = { resolution: res.toUpperCase(), ratio, duration, audio: !o.silent };
  if (mode) parameters.reference_task_type = mode;
  const body = { model: MODEL, input: { prompt, ...(list.length ? { media: list } : {}) }, parameters };
  const r = await fetch(`${BASE}/api/v1/services/aigc/video-generation/video-synthesis`, {
    method: "POST",
    headers: { ...headers, "X-DashScope-Async": "enable" },
    body: JSON.stringify(body),
  });
  const out = await r.json().catch(() => ({}));
  id = out.output?.task_id;
  if (!r.ok || !id) die(`Submit failed (${r.status}): ${JSON.stringify(out)}`);
  console.log(`task ${id} submitted. If this stops, resume with: node happywan.mjs --task ${id}`);
}

let t;
for (;;) {
  const { res, body } = await getJSON(`${BASE}/api/v1/tasks/${id}`);
  if (!res.ok) die(`Query failed (${res.status}): ${JSON.stringify(body)}`);
  t = body.output || {};
  if (["SUCCEEDED", "FAILED", "CANCELED", "UNKNOWN"].includes(t.task_status)) break;
  process.stdout.write(`${(t.task_status || "running").toLowerCase()} `);
  await sleep(10);
}
console.log(t.task_status.toLowerCase());
if (t.task_status !== "SUCCEEDED") {
  // Failed tasks are refunded in full.
  die(`failed: ${t.code || t.task_status} ${t.message || ""}. DataInspectionFailed is moderation, IPInfringementSuspect suspected infringement, InvalidParameter a bad field. Change the prompt or the media and try again.`);
}

// The link needs no key and expires after 24 hours.
// --out is a folder, or a file name ending in .mp4.
const file = o.out.endsWith(".mp4") ? o.out : join(o.out, `${id}.mp4`);
await mkdir(dirname(file), { recursive: true });
for (let i = 0; ; i++) {
  try {
    const video = await fetch(t.video_url);
    if (!video.ok) throw new Error(`HTTP ${video.status}`);
    await pipeline(Readable.fromWeb(video.body), createWriteStream(file));
    break;
  } catch (e) {
    if (i >= 4) die(`Download failed: ${e.message}. The link lasts 24 hours; run: node happywan.mjs --task ${id}`);
    await sleep(5);
  }
}
console.log(`saved ${file}`);
