const TOTAL = 241;
const LOOK = 22;
const DECODE_AT_ONCE = 8;
const BLOB_WORKERS = 6;
const KEY_STEP = 10;

const bitmaps = new Array(TOTAL).fill(null);
const blobs = new Array(TOTAL).fill(null);
const pending = new Set();
const queue = [];

let target = 0;
let shown = 0;
let decoding = 0;
let windowLo = 0;
let windowHi = LOOK;
let gl, program, texA, texB, buf;
let uploadedA = -1;
let uploadedB = -1;
let lastPainted = -1;
let blobsReady = false;
let openingReady = false;
let paintedOnce = false;
let readyResolve = null;
const readyPromise = new Promise((resolve) => {
  readyResolve = resolve;
});

function openingPainted() {
  if (lastPainted === 0 && bitmaps[0]) return true;
  return blobsReady && paintedOnce && !blobs[0];
}

function markReady() {
  if (!openingReady || !openingPainted() || !readyResolve) return;
  readyResolve();
  readyResolve = null;
}

function src(index) {
  return "frames/ezgif-frame-" + String(index + 1).padStart(3, "0") + ".jpg";
}

function compile(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader));
  }
  return shader;
}

function setup(canvas) {
  gl = canvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: false,
    antialias: false,
  });
  if (!gl) throw new Error("no webgl");

  const vert = compile(gl.VERTEX_SHADER, `
    attribute vec2 a;
    uniform vec2 uFit;
    uniform vec2 uOff;
    varying vec2 vUv;
    void main() {
      vUv = vec2(a.x * 0.5 + 0.5, 0.5 - a.y * 0.5);
      gl_Position = vec4(a.x * uFit.x + uOff.x, a.y * uFit.y + uOff.y, 0.0, 1.0);
    }
  `);
  const frag = compile(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying vec2 vUv;
    uniform sampler2D uA;
    uniform sampler2D uB;
    uniform float uMix;
    void main() {
      vec4 a = texture2D(uA, vUv);
      vec4 b = texture2D(uB, vUv);
      vec4 c = mix(a, b, uMix);
      gl_FragColor = vec4(c.rgb, c.a);
    }
  `);
  program = gl.createProgram();
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.useProgram(program);

  buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  texA = gl.createTexture();
  texB = gl.createTexture();
  for (const tex of [texA, texB]) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  gl.uniform1i(gl.getUniformLocation(program, "uA"), 0);
  gl.uniform1i(gl.getUniformLocation(program, "uB"), 1);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
}

function upload(tex, bitmap) {
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
}

function isKey(index) {
  return index === 0 || index === TOTAL - 1 || index % KEY_STEP === 0;
}

function inWindow(index) {
  return index >= windowLo && index <= windowHi;
}

function keepIndex(index) {
  return inWindow(index) || isKey(index);
}

function requestFrame(index) {
  if (index < 0 || index >= TOTAL || bitmaps[index] || pending.has(index)) return;
  pending.add(index);
  queue.push(index);
  pump();
}

function pump() {
  while (decoding < DECODE_AT_ONCE && queue.length) {
    const focus = Math.round(target);
    queue.sort((a, b) => Math.abs(a - focus) - Math.abs(b - focus));
    const index = queue.shift();
    if (bitmaps[index] || !keepIndex(index)) {
      pending.delete(index);
      continue;
    }
    decoding += 1;
    decodeFrame(index).catch(() => {}).finally(() => {
      decoding -= 1;
      pending.delete(index);
      pump();
    });
  }
}

async function blobFor(index) {
  if (blobs[index]) return blobs[index];
  const response = await fetch(src(index));
  if (!response.ok) return null;
  const blob = await response.blob();
  blobs[index] = blob;
  return blob;
}

async function decodeFrame(index) {
  const blob = await blobFor(index);
  if (!blob || !keepIndex(index) || bitmaps[index]) return;
  const raw = await createImageBitmap(blob);
  if (!keepIndex(index) || bitmaps[index]) {
    raw.close();
    return;
  }
  bitmaps[index] = raw;
}

async function decodeOpening(index) {
  const blob = await blobFor(index);
  if (!blob || bitmaps[index]) return;
  const raw = await createImageBitmap(blob);
  if (bitmaps[index]) {
    raw.close();
    return;
  }
  bitmaps[index] = raw;
}

async function prepareOpening() {
  try {
    await decodeOpening(0);
    await decodeOpening(1);
  } catch (error) {}
  openingReady = !!bitmaps[0] || (blobsReady && !blobs[0]);
  const canvas = document.getElementById("portrait");
  if (canvas && gl) paint(canvas);
  markReady();
}

function schedule() {
  const focus = Math.round(target);
  windowLo = Math.max(0, focus - LOOK);
  windowHi = Math.min(TOTAL - 1, focus + LOOK);
  for (let i = windowLo; i <= windowHi; i++) requestFrame(i);
  for (let i = 0; i < TOTAL; i += KEY_STEP) requestFrame(i);
  requestFrame(TOTAL - 1);
  for (let i = 0; i < TOTAL; i++) {
    if (!bitmaps[i] || keepIndex(i)) continue;
    bitmaps[i].close();
    bitmaps[i] = null;
    if (uploadedA === i) uploadedA = -1;
    if (uploadedB === i) uploadedB = -1;
  }
}

function nearestLoaded(index) {
  const start = Math.max(0, Math.min(TOTAL - 1, Math.round(index)));
  if (bitmaps[start]) return start;
  for (let d = 1; d < TOTAL; d++) {
    const lo = start - d;
    const hi = start + d;
    if (lo >= 0 && bitmaps[lo]) return lo;
    if (hi < TOTAL && bitmaps[hi]) return hi;
  }
  return lastPainted;
}

function drawFit(canvas) {
  const fit = frameFit(canvas.width, canvas.height);
  const fitX = fit.w / canvas.width;
  const fitY = fit.h / canvas.height;
  gl.uniform2f(gl.getUniformLocation(program, "uFit"), fitX, fitY);
  gl.uniform2f(
    gl.getUniformLocation(program, "uOff"),
    (fit.x / canvas.width) * 2 - 1 + fitX,
    1 - (fit.y / canvas.height) * 2 - fitY
  );
}

function paint(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = Math.round(window.innerWidth * dpr);
  const h = Math.round(window.innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program);

  const clamped = Math.min(TOTAL - 1, Math.max(0, shown));
  const baseIndex = Math.min(TOTAL - 2, Math.floor(clamped));
  const mix = clamped >= TOTAL - 1 ? 0 : clamped - baseIndex;
  const aIndex = clamped >= TOTAL - 1 ? TOTAL - 1 : baseIndex;
  const bIndex = Math.min(TOTAL - 1, aIndex + 1);
  let a = bitmaps[aIndex];
  let b = bitmaps[bIndex];
  let drawA = aIndex;
  let drawB = bIndex;
  let drawMix = mix;

  if (!a || !b) {
    const nearest = nearestLoaded(clamped);
    if (nearest < 0 || !bitmaps[nearest]) return;
    a = bitmaps[nearest];
    b = a;
    drawA = nearest;
    drawB = nearest;
    drawMix = 0;
  }

  if (uploadedA !== drawA) {
    upload(texA, a);
    uploadedA = drawA;
  }
  if (uploadedB !== drawB) {
    upload(texB, b);
    uploadedB = drawB;
  }

  drawFit(canvas);
  gl.uniform1f(gl.getUniformLocation(program, "uMix"), drawMix);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texA);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, texB);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  lastPainted = drawA;
  paintedOnce = true;
  markReady();
}

function scrollProgress() {
  const root = document.scrollingElement || document.documentElement;
  const max = root.scrollHeight - root.clientHeight;
  if (max <= 0) return 0;
  return Math.min(1, Math.max(0, root.scrollTop / max));
}

function frame() {
  target = scrollProgress() * (TOTAL - 1);
  shown = target;
  schedule();
  paint(document.getElementById("portrait"));
  requestAnimationFrame(frame);
}

async function warmBlobs() {
  let next = 0;
  async function worker() {
    while (next < TOTAL) {
      const index = next++;
      try {
        await blobFor(index);
      } catch (error) {}
    }
  }
  await Promise.all(Array.from({ length: BLOB_WORKERS }, worker));
}

export function frameFit(viewW, viewH) {
  const portrait = viewH > viewW;
  const contain = Math.min(viewW / 1920, viewH / 1080);
  const cover = Math.max(viewW / 1920, viewH / 1080);
  const scale = portrait ? cover : contain;
  const w = 1920 * scale;
  const h = 1080 * scale;
  let x = (viewW - w) / 2;
  let y = (viewH - h) / 2;
  if (portrait) {
    x = viewW / 2 - 0.48 * w;
    x = Math.min(0, Math.max(viewW - w, x));
    y = Math.min(0, Math.max(viewH - h, y));
  }
  return { x, y, w, h };
}

export function startPortrait() {
  const canvas = document.getElementById("portrait");
  setup(canvas);
  schedule();
  requestAnimationFrame(frame);
  prepareOpening();
  warmBlobs().finally(() => {
    blobsReady = true;
    prepareOpening();
  });
}

export function whenPortraitReady() {
  return readyPromise;
}

export function flushPortrait() {
  const canvas = document.getElementById("portrait");
  if (!canvas || !gl) return false;
  paint(canvas);
  gl.finish();
  return openingPainted();
}

export function portraitProgress() {
  return TOTAL <= 1 ? 0 : shown / (TOTAL - 1);
}
