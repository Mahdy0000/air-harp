import { StringWorld } from './strings.js';
import { Harp } from './audio.js';
import { draw, Sparks } from './render.js';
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
const sparks = new Sparks();
let lastT = 0;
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
    sparks.burst(e.string.a, e.string.b, 18 + Math.round(24 * e.vel), e.vel);
    harp.pluck(frequencyOf(e.midi), e.vel);
    noteEl.textContent = noteName(e.midi); window.__plucks = (window.__plucks||0) + 1;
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

// The background is the exact frame that was sent to the hand model (snapshot), so skeleton and image never drift apart.
const snap = document.createElement('canvas'); let snapOk = false;
const bgVideo = () => snapOk ? snap : null;
// Map mirrored video-normalized coords to screen-normalized coords, with the same object-fit: cover math as render.js.
function coverMap(vw, vh) {
  const W = canvas.width, H = canvas.height, k = Math.max(W / vw, H / vh), dw = vw * k, dh = vh * k, ox = (W - dw) / 2, oy = (H - dh) / 2;
  return p => ({ x: (p.x * dw + ox) / W, y: (p.y * dh + oy) / H });
}
let landmarker = null, lastVideoTime = -1;

// Visible diagnostics: every stage and failure is shown on screen, never swallowed.
const diag = { stage: 'idle', delegate: '-', error: '', frames: 0, detects: 0, handsSeen: 0, lastHands: 0, camSince: 0, detectMs: 0 };
window.__diag = diag;
const errText = e => (e && (e.message || e.name)) ? (e.name && e.name !== 'Error' ? e.name + ': ' : '') + (e.message || '') : String(e);
function setStage(stage, msg, isErr = false) { diag.stage = stage; if (isErr) diag.error = msg; status.textContent = msg; status.style.color = isErr ? '#ff8a8a' : '#cfd8ff'; }
function hud() {
  if (!landmarker && diag.stage !== 'failed' && diag.stage !== 'loading-model') return;
  const secs = diag.camSince ? (performance.now() - diag.camSince) / 1000 : 0;
  let line = 'model: ' + diag.delegate + ' | frames: ' + diag.detects + ' | hands now: ' + diag.lastHands;
  if (diag.error) line += ' | ERROR: ' + diag.error;
  else if (diag.stage === 'running' && diag.handsSeen === 0 && diag.detects > 0 && secs > 4) line += ' | camera is on but NO HANDS seen yet: show an open hand, good light, 40-80 cm away';
  hudEl.textContent = line;
}
const hudEl = document.createElement('div');
hudEl.style.cssText = 'position:fixed;left:12px;bottom:12px;max-width:70vw;font:12px ui-monospace,monospace;color:#9fb0e8;background:rgba(0,0,0,.55);padding:6px 8px;border-radius:6px;pointer-events:none';
document.body.appendChild(hudEl);

async function makeLandmarker(fileset, delegate) {
  const lm = await HandLandmarkerCtor.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: './vendor/hand_landmarker.task', delegate },
    runningMode: 'VIDEO', numHands: 2 });
  return lm;
}
let HandLandmarkerCtor = null, filesetCache = null;
async function loadModel(preferred) {
  setStage('loading-model', 'Loading hand model (about 8 MB)...');
  hudEl.textContent = 'loading hand model...';
  let mod;
  try { mod = await import('../vendor/vision_bundle.mjs'); } catch (e) { throw new Error('could not load vision_bundle.mjs: ' + errText(e)); }
  HandLandmarkerCtor = mod.HandLandmarker;
  try { filesetCache = await mod.FilesetResolver.forVisionTasks('./vendor/wasm'); } catch (e) { throw new Error('could not load MediaPipe wasm: ' + errText(e)); }
  const order = preferred === 'GPU' ? ['GPU', 'CPU'] : ['CPU', 'GPU'];
  const errs = [];
  for (const d of order) {
    try { landmarker = await makeLandmarker(filesetCache, d); diag.delegate = d; return; }
    catch (e) { errs.push(d + ' delegate failed: ' + errText(e)); }
  }
  throw new Error(errs.join(' / '));
}
// Prove the model actually runs before declaring success; fall back to the other delegate if not.
async function selfTest() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  landmarker.detectForVideo(c, performance.now());
}
let modelP = null;
function ensureModel() { if (landmarker) return Promise.resolve(); if (!modelP) modelP = ensureModelInner().finally(() => { modelP = null; }); return modelP; }
async function ensureModelInner() {
  if (landmarker) return;
  await loadModel(params.get('delegate') === 'gpu' ? 'GPU' : 'CPU');
  try { await selfTest(); }
  catch (e) {
    const other = diag.delegate === 'CPU' ? 'GPU' : 'CPU';
    try { landmarker.close(); } catch {}
    landmarker = null;
    try { landmarker = await makeLandmarker(filesetCache, other); diag.delegate = other; await selfTest(); }
    catch (e2) { landmarker = null; throw new Error('model loaded but cannot run: ' + errText(e) + ' / ' + errText(e2)); }
  }
}
// Single-flight start: a second click (or any re-entry) joins the start in progress instead of
// reassigning srcObject, which is what aborted play() with "interrupted by a new load request".
let starting = null;
function startCamera() {
  if (diag.stage === 'running' && video.srcObject) return Promise.resolve();
  if (!starting) starting = doStartCamera().finally(() => { starting = null; });
  return starting;
}
async function playWithRetry() {
  for (let i = 0; i < 4; i++) {
    try { await video.play(); return; }
    catch (e) {
      if (e && e.name === 'AbortError' && i < 3) { await new Promise(r => setTimeout(r, 150)); if (!video.paused) return; continue; }
      throw e;
    }
  }
}
async function doStartCamera() {
  try { await ensureModel(); }
  catch (e) { setStage('failed', 'Hand model failed: ' + errText(e) + '. Using mouse.', true); landmarker = null; return; }
  setStage('camera', 'Model ready (' + diag.delegate + '). Starting camera...');
  try {
    if (video.srcObject) video.srcObject.getTracks().forEach(t => t.stop());
    video.muted = true;
    video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { width: 960, height: 540 } });
    await playWithRetry();
  } catch (e) { setStage('failed', 'Camera unavailable: ' + errText(e) + '. Using mouse. Press Use camera to retry.', true); return; }
  diag.camSince = performance.now(); diag.error = '';
  setStage('running', 'Camera on. Pinch both hands, pull apart, release. Swipe a finger across a string. Close your fist over strings (or press C) to erase.');
}
const pinchState = new Map();
let detectFails = 0;
function cameraHands() {
  if (!landmarker || video.readyState < 2 || video.currentTime === lastVideoTime) return hands;
  lastVideoTime = video.currentTime;
  let res;
  try {
    const t0 = performance.now();
    if (snap.width !== video.videoWidth || snap.height !== video.videoHeight) { snap.width = video.videoWidth; snap.height = video.videoHeight; }
    snap.getContext('2d').drawImage(video, 0, 0); snapOk = true;
    res = landmarker.detectForVideo(snap, t0);
    diag.detectMs = performance.now() - t0; diag.detects++; detectFails = 0;
  } catch (e) {
    detectFails++; diag.error = 'detect failed: ' + errText(e);
    if (detectFails >= 5) { setStage('failed', 'Hand tracking stopped: ' + errText(e) + '. Using mouse.', true); landmarker = null; }
    return hands;
  }
  diag.lastHands = res.landmarks.length; diag.handsSeen += res.landmarks.length;
  return res.landmarks.map((lm, i) => {
    const h = handFromLandmarks(lm, pinchState.get(i) || false);
    const f = coverMap(snap.width, snap.height);
    h.tip = f(h.tip); h.pinchPt = f(h.pinchPt); h.palm = f(h.palm); h.landmarks = h.landmarks.map(f);
    pinchState.set(i, h.pinched); h.id = 'h' + i; return h;
  });
}

if (params.get('src')) { // test mode: use a video file instead of the camera (hand tracking runs on it)
  video.src = params.get('src'); video.muted = true; video.style.display = 'none'; video.loop = true;
  video.currentTime = parseFloat(params.get('t') || '0');
  (async () => {
    try { await ensureModel(); await video.play(); diag.camSince = performance.now(); setStage('running', 'Test video running.'); window.__ready = true; }
    catch (e) { setStage('failed', 'Hand model failed: ' + errText(e), true); }
  })();
}
document.getElementById('cambtn').addEventListener('click', async () => {
  harp.start();
  await startCamera();
});
// Preload the model on page open so the click only has to open the camera, and a load failure is visible immediately.
if (!params.has('demo') && !params.get('src')) ensureModel().then(() => { if (diag.stage === 'loading-model') setStage('idle', 'Hand model ready. Press Use camera, or play with the mouse.'); }, e => setStage('failed', 'Hand model failed to load: ' + errText(e) + '. Mouse mode only.', true));

function frame() { try { frameInner(); } catch (e) { diag.error = 'frame error: ' + errText(e); console.error(e); } hud(); requestAnimationFrame(frame); }
function frameInner() {
  const t = now(); sparks.step(Math.max(0, t - lastT)); lastT = t;
  if (simT !== null && params.has('skip')) { hands = demoHands(t); draw(ctx, canvas.width, canvas.height, world, hands, t, flashes, sparks, bgVideo()); return; }
  hands = params.has('demo') ? demoHands(t) : (landmarker && diag.stage === 'running') ? cameraHands() : mouseHands();
  handleEvents(world.update(hands, t));
  for (const hd of hands) if (hd.fist && world.erase(hd.palm, 0.12, canvas.width / canvas.height)) { noteEl.textContent = ''; }
  draw(ctx, canvas.width, canvas.height, world, hands, t, flashes, sparks, bgVideo());
}
if (params.has('demo') && params.has('skip')) {
  // deterministic fast-forward for headless checks: step 60 fps to ?skip=<seconds>
  const target = parseFloat(params.get('skip'));
  for (simT = 0; simT < target; simT += 1 / 60) { world.update(demoHands(simT), simT); }
  window.__skipped = { t: simT, strings: world.strings.length };
}
if (!status.textContent) status.textContent = 'Mouse mode: hold and drag to stretch a string, release to commit, hover across it to pluck. Or press Use camera.';
requestAnimationFrame(frame);
addEventListener('keydown', e => { if (['c', 'C', 'Delete', 'Backspace', 'Escape'].includes(e.key)) { world.clear(); noteEl.textContent = ''; } });
window.__world = world; window.__plucks = 0; window.__now = now;
