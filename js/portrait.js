const TOTAL = 241;
const LOOK_BEHIND = 4;
const LOOK_AHEAD = 36;
const DECODE_AT_ONCE = 4;

const bitmaps = new Array(TOTAL).fill(null);
const pending = new Set();
const queue = [];

let target = 0;
let shown = 0;
let decoding = 0;
let windowLo = 0;
let windowHi = LOOK_AHEAD;
let gl, program, texA, texB, buf;
let uploadedA = -1;
let uploadedB = -1;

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

function inWindow(index) {
  return index >= windowLo && index <= windowHi;
}

function requestFrame(index) {
  if (index < 0 || index >= TOTAL || bitmaps[index] || pending.has(index)) return;
  pending.add(index);
  queue.push(index);
  pump();
}

function pump() {
  while (decoding < DECODE_AT_ONCE && queue.length) {
    const focus = target >= shown ? Math.ceil(shown) : Math.floor(shown);
    queue.sort((a, b) => Math.abs(a - focus) - Math.abs(b - focus));
    const index = queue.shift();
    if (bitmaps[index] || !inWindow(index)) {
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

const edges = new Array(TOTAL);

const matteJobs = new Map();
let matteSeq = 0;
const matteWorkers = Array.from({ length: DECODE_AT_ONCE }, () => {
  const worker = new Worker(new URL("./matte-worker.js?v=2", import.meta.url), { type: "module" });
  const slot = { worker, busy: false };
  worker.onmessage = (event) => {
    const job = matteJobs.get(event.data.id);
    if (!job) return;
    matteJobs.delete(event.data.id);
    slot.busy = false;
    slot.jobId = 0;
    if (event.data.error) job.reject(new Error(event.data.error));
    else job.resolve(event.data);
    pump();
  };
  worker.onerror = () => {
    slot.busy = false;
    const job = matteJobs.get(slot.jobId);
    if (job) {
      matteJobs.delete(slot.jobId);
      job.reject(new Error("matte worker"));
    }
    slot.jobId = 0;
    pump();
  };
  return slot;
});

function matte(bitmap) {
  const slot = matteWorkers.find((item) => !item.busy);
  if (!slot) return Promise.reject(new Error("no matte worker"));
  slot.busy = true;
  const id = ++matteSeq;
  slot.jobId = id;
  return new Promise((resolve, reject) => {
    matteJobs.set(id, { resolve, reject });
    try {
      slot.worker.postMessage({ id, bitmap }, [bitmap]);
    } catch (error) {
      matteJobs.delete(id);
      slot.busy = false;
      slot.jobId = 0;
      reject(error);
    }
  });
}

async function decodeFrame(index) {
  const response = await fetch(src(index));
  if (!response.ok || !inWindow(index)) return;
  const blob = await response.blob();
  if (!inWindow(index) || bitmaps[index]) return;
  const raw = await createImageBitmap(blob);
  if (!inWindow(index) || bitmaps[index]) {
    raw.close();
    return;
  }
  const cut = await matte(raw);
  if (!inWindow(index) || bitmaps[index]) {
    cut.bitmap.close();
    return;
  }
  bitmaps[index] = cut.bitmap;
  edges[index] = cut;
}

function schedule() {
  const forward = target >= shown;
  windowLo = Math.max(0, Math.floor(shown) - (forward ? LOOK_BEHIND : LOOK_AHEAD));
  windowHi = Math.min(TOTAL - 1, Math.ceil(shown) + (forward ? LOOK_AHEAD : LOOK_BEHIND));
  for (let i = windowLo; i <= windowHi; i++) requestFrame(i);
  const keepLo = Math.floor(shown) - 3;
  const keepHi = Math.ceil(shown) + 3;
  for (let i = 0; i < TOTAL; i++) {
    if (!bitmaps[i]) continue;
    const keep = (i >= keepLo && i <= keepHi) || (i >= windowLo && i <= windowHi);
    if (!keep) {
      bitmaps[i].close();
      bitmaps[i] = null;
      edges[i] = null;
      if (uploadedA === i) uploadedA = -1;
      if (uploadedB === i) uploadedB = -1;
    }
  }
}

function gate(from, to) {
  if (to >= from) {
    const last = Math.ceil(Math.min(TOTAL - 1, to));
    for (let k = Math.floor(from); k <= last; k++) {
      if (!bitmaps[k]) return Math.max(from, k - 1);
    }
  } else {
    const last = Math.floor(Math.max(0, to));
    for (let k = Math.ceil(from); k >= last; k--) {
      if (!bitmaps[k]) return Math.min(from, k + 1);
    }
  }
  return to;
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
  const a = bitmaps[aIndex];
  const b = bitmaps[bIndex];
  if (!a && !b) return;

  if (a && uploadedA !== aIndex) {
    upload(texA, a);
    uploadedA = aIndex;
  }
  if (b && uploadedB !== bIndex) {
    upload(texB, b);
    uploadedB = bIndex;
  }

  const fit = frameFit(canvas.width, canvas.height);
  const fitX = fit.w / canvas.width;
  const fitY = fit.h / canvas.height;
  gl.uniform2f(gl.getUniformLocation(program, "uFit"), fitX, fitY);
  gl.uniform2f(
    gl.getUniformLocation(program, "uOff"),
    (fit.x / canvas.width) * 2 - 1 + fitX,
    1 - (fit.y / canvas.height) * 2 - fitY
  );
  gl.uniform1f(gl.getUniformLocation(program, "uMix"), a && b ? mix : 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, a ? texA : texB);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, b ? texB : texA);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

function frame() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const progress = max > 0 ? window.scrollY / max : 0;
  target = progress * (TOTAL - 1);
  shown = gate(shown, target);
  schedule();
  paint(document.getElementById("portrait"));
  occludeType();
  requestAnimationFrame(frame);
}

function occludeType() {
  const edge = edges[Math.round(shown)];
  const megas = document.querySelectorAll(".mega");
  if (!edge) return;
  const fit = frameFit(window.innerWidth, window.innerHeight);
  megas.forEach((mega) => {
    const spans = mega.querySelectorAll("span");
    spans.forEach((span, index) => {
      const rect = span.getBoundingClientRect();
      if (rect.width < 8) {
        span.style.clipPath = "";
        return;
      }
      const mid = rect.top + rect.height * 0.5;
      const fy = ((mid - fit.y) / fit.h) * edge.h;
      const y0 = Math.max(0, Math.floor(fy) - 24);
      const y1 = Math.min(edge.h - 1, Math.ceil(fy) + 24);
      let minL = 99999;
      let maxR = -1;
      for (let y = y0; y <= y1; y++) {
        if (edge.left[y] < 0) continue;
        if (edge.left[y] < minL) minL = edge.left[y];
        if (edge.right[y] > maxR) maxR = edge.right[y];
      }
      if (maxR < 0) {
        span.style.clipPath = "";
        return;
      }
      const screenL = fit.x + (minL / edge.w) * fit.w;
      const screenR = fit.x + (maxR / edge.w) * fit.w;
      if (index === 0) {
        const inset = rect.right - screenL;
        span.style.clipPath = inset > 1 ? "inset(0 " + inset + "px 0 0)" : "";
      } else {
        const inset = screenR - rect.left;
        span.style.clipPath = inset > 1 ? "inset(0 0 0 " + inset + "px)" : "";
      }
    });
  });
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
}

export function portraitProgress() {
  return TOTAL <= 1 ? 0 : shown / (TOTAL - 1);
}
