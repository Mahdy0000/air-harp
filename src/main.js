import { StringWorld } from './strings.js';
import { Harp } from './audio.js';
import { draw } from './render.js';
import { frequencyOf, noteName } from './tuning.js';
import { handFromLandmarks } from './hands.js';

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const video = document.getElementById('cam');
const status = document.getElementById('status');
const noteEl = document.getElementById('note');
const world = new StringWorld();
const harp = new Harp();
const flashes = new Map();
let hands = [];
const params = new URLSearchParams(location.search);
const t0 = performance.now();
let simT = null;
const now = () => simT !== null ? simT : (performance.now() - t0) / 1000;

function resize() { canvas.width = innerWidth; canvas.height = innerHeight; }
addEventListener('resize', resize); resize();

function handleEvents(evs) {
  for (const e of evs) {
    flashes.set(e.string.id, now());
    harp.pluck(frequencyOf(e.midi), e.vel);
    noteEl.textContent = noteName(e.midi);
  }
}

// Mouse fallback: left button = left-hand pinch at the press point, then the cursor
// acts as the second hand's pinch while held; release to commit. Hover to pluck.
let mouse = { x: 0.5, y: 0.5, down: false, anchor: null };
canvas.addEventListener('pointerdown', e => { harp.start(); mouse.down = true; mouse.anchor = { x: e.clientX / innerWidth, y: e.clientY / innerHeight }; });
addEventListener('pointerup', () => { mouse.down = false; });
canvas.addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth; mouse.y = e.clientY / innerHeight; });
function mouseHands() {
  if (mouse.down) return [
    { id: 'm1', tip: mouse.anchor, pinched: true },
    { id: 'm2', tip: { x: mouse.x, y: mouse.y }, pinched: true }];
  return [{ id: 'm2', tip: { x: mouse.x, y: mouse.y }, pinched: false }];
}

// Scripted demo (?demo=1) for headless checks: two hands pinch, stretch, release, then sweep.
function demoHands(t) {
  const T = t % 10;
  if (T < 1) return [];
  if (T < 4) { const k = (T - 1) / 3; return [
    { id: 'd1', tip: { x: 0.45 - 0.3 * k, y: 0.3 + 0.1 * Math.sin(T) }, pinched: true },
    { id: 'd2', tip: { x: 0.55 + 0.3 * k, y: 0.7 }, pinched: true }]; }
  if (T < 4.5) return [];
  const k = (T - 4.5) / 5.5; return [{ id: 'd3', tip: { x: 0.1 + 0.8 * k, y: 0.5 }, pinched: false }];
}

let landmarker = null, lastVideoTime = -1;
async function startCamera() {
  const { FilesetResolver, HandLandmarker } = await import('../vendor/vision_bundle.mjs');
  const fileset = await FilesetResolver.forVisionTasks('./vendor/wasm');
  landmarker = await HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: './vendor/hand_landmarker.task' },
    runningMode: 'VIDEO', numHands: 2 });
  video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { width: 960, height: 540 } });
  await video.play();
  status.textContent = 'Camera on. Pinch both hands, pull apart, release. Swipe a finger across a string.';
}
const pinchState = new Map();
function cameraHands() {
  if (!landmarker || video.readyState < 2 || video.currentTime === lastVideoTime) return hands;
  lastVideoTime = video.currentTime;
  const res = landmarker.detectForVideo(video, performance.now());
  return res.landmarks.map((lm, i) => {
    const h = handFromLandmarks(lm, pinchState.get(i) || false);
    pinchState.set(i, h.pinched); h.id = 'h' + i; return h;
  });
}

document.getElementById('cambtn').addEventListener('click', async () => {
  harp.start();
  try { await startCamera(); } catch (e) { status.textContent = 'Camera unavailable (' + e.message + '). Using mouse.'; landmarker = null; }
});

function frame() {
  const t = now();
  if (simT !== null && params.has('skip')) { hands = demoHands(t); draw(ctx, canvas.width, canvas.height, world, hands, t, flashes); return requestAnimationFrame(frame); }
  hands = params.has('demo') ? demoHands(t) : landmarker ? cameraHands() : mouseHands();
  handleEvents(world.update(hands, t));
  draw(ctx, canvas.width, canvas.height, world, hands, t, flashes);
  requestAnimationFrame(frame);
}
if (params.has('demo') && params.has('skip')) {
  // deterministic fast-forward for headless checks: step 60 fps to ?skip=<seconds>
  const target = parseFloat(params.get('skip'));
  for (simT = 0; simT < target; simT += 1 / 60) { world.update(demoHands(simT), simT); }
  window.__skipped = { t: simT, strings: world.strings.length };
}
status.textContent = 'Mouse mode: hold and drag to stretch a string, release to commit, hover across it to pluck. Or press Use camera.';
requestAnimationFrame(frame);
window.__world = world; window.__now = now;
