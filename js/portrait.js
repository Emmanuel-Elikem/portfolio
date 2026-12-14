const TOTAL = 241;
const LOOK_BEHIND = 4;
const LOOK_AHEAD = 22;
const DECODE_AT_ONCE = 4;

const bitmaps = new Array(TOTAL).fill(null);
const pending = new Set();
const queue = [];

let target = 0;
let shown = 0;
let vel = 0;
let lastTick = 0;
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
    const focus = Math.abs(target - shown) > 36 ? target : shown;
    queue.sort((a, b) => Math.abs(a - focus) - Math.abs(b - focus));
    const index = queue.shift();
    if (bitmaps[index] || !inWindow(index)) {
      pending.delete(index);
      continue;
    }
    decoding += 1;
    decodeFrame(index).finally(() => {
      decoding -= 1;
      pending.delete(index);
      pump();
    });
  }
}

const LUM_CUT = 24;
const VAR_CUT = 0.35;
const GAP = 16;

const edges = new Array(TOTAL);

async function matte(source) {
  const w = source.width;
  const h = source.height;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(source, 0, 0);
  source.close();
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const n = w * h;
  const lum = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const r = d[o];
    const g = d[o + 1];
    const b = d[o + 2];
    lum[i] = r > g ? (r > b ? r : b) : (g > b ? g : b);
  }
  const variance = new Float32Array(n);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      let sum = 0;
      let sum2 = 0;
      for (let yy = y - 1; yy <= y + 1; yy++) {
        const row = yy * w;
        for (let xx = x - 1; xx <= x + 1; xx++) {
          const v = lum[row + xx];
          sum += v;
          sum2 += v * v;
        }
      }
      const mean = sum / 9;
      variance[y * w + x] = sum2 / 9 - mean * mean;
    }
  }
  const outside = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  const push = (i) => {
    if (i < 0 || i >= n || outside[i]) return;
    if (lum[i] >= LUM_CUT || variance[i] >= VAR_CUT) return;
    outside[i] = 1;
    queue[tail++] = i;
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (head < tail) {
    const i = queue[head++];
    const x = i % w;
    if (x > 0) push(i - 1);
    if (x + 1 < w) push(i + 1);
    if (i >= w) push(i - w);
    if (i + w < n) push(i + w);
  }
  const solid = new Uint8Array(n);
  for (let i = 0; i < n; i++) solid[i] = outside[i] ? 0 : 1;
  const seen = new Uint8Array(n);
  let bestStart = 0;
  let bestCount = 0;
  head = 0;
  tail = 0;
  for (let i = 0; i < n; i++) {
    if (seen[i] || !solid[i]) continue;
    seen[i] = 1;
    queue[0] = i;
    head = 0;
    tail = 1;
    let count = 0;
    while (head < tail) {
      const p = queue[head++];
      count++;
      const x = p % w;
      const y = (p - x) / w;
      if (x > 0 && !seen[p - 1] && solid[p - 1]) {
        seen[p - 1] = 1;
        queue[tail++] = p - 1;
      }
      if (x + 1 < w && !seen[p + 1] && solid[p + 1]) {
        seen[p + 1] = 1;
        queue[tail++] = p + 1;
      }
      if (y > 0 && !seen[p - w] && solid[p - w]) {
        seen[p - w] = 1;
        queue[tail++] = p - w;
      }
      if (y + 1 < h && !seen[p + w] && solid[p + w]) {
        seen[p + w] = 1;
        queue[tail++] = p + w;
      }
    }
    if (count > bestCount) {
      bestCount = count;
      bestStart = i;
    }
  }
  const keep = new Uint8Array(n);
  seen.fill(0);
  queue[0] = bestStart;
  head = 0;
  tail = 1;
  seen[bestStart] = 1;
  keep[bestStart] = 1;
  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0 && !seen[p - 1] && solid[p - 1]) {
      seen[p - 1] = 1;
      keep[p - 1] = 1;
      queue[tail++] = p - 1;
    }
    if (x + 1 < w && !seen[p + 1] && solid[p + 1]) {
      seen[p + 1] = 1;
      keep[p + 1] = 1;
      queue[tail++] = p + 1;
    }
    if (y > 0 && !seen[p - w] && solid[p - w]) {
      seen[p - w] = 1;
      keep[p - w] = 1;
      queue[tail++] = p - w;
    }
    if (y + 1 < h && !seen[p + w] && solid[p + w]) {
      seen[p + w] = 1;
      keep[p + w] = 1;
      queue[tail++] = p + w;
    }
  }
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let last = -1;
    for (let x = 0; x < w; x++) {
      if (!keep[row + x]) continue;
      if (last >= 0 && x - last - 1 > 0 && x - last - 1 <= GAP) {
        for (let f = last + 1; f < x; f++) keep[row + f] = 1;
      }
      last = x;
    }
  }
  for (let step = 0; step < 24; step++) {
    let dropped = 0;
    const drop = [];
    for (let i = 0; i < n; i++) {
      if (!keep[i] || lum[i] >= 14) continue;
      const x = i % w;
      let neighbors = 0;
      if (x > 0 && keep[i - 1]) neighbors++;
      if (x + 1 < w && keep[i + 1]) neighbors++;
      if (i >= w && keep[i - w]) neighbors++;
      if (i + w < n && keep[i + w]) neighbors++;
      if (neighbors <= 2) drop.push(i);
    }
    for (let k = 0; k < drop.length; k++) {
      keep[drop[k]] = 0;
      dropped++;
    }
    if (dropped < 40) break;
  }
  const grown = new Uint8Array(n);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (!keep[row + x]) continue;
      const y0 = y > 0 ? y - 1 : 0;
      const y1 = y + 1 < h ? y + 1 : h - 1;
      const x0 = x > 0 ? x - 1 : 0;
      const x1 = x + 1 < w ? x + 1 : w - 1;
      for (let yy = y0; yy <= y1; yy++) {
        const r = yy * w;
        for (let xx = x0; xx <= x1; xx++) grown[r + xx] = 1;
      }
    }
  }
  const left = new Int16Array(h);
  const right = new Int16Array(h);
  left.fill(-1);
  right.fill(-1);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const i = row + x;
      d[i * 4 + 3] = grown[i] ? 255 : 0;
      if (!grown[i]) continue;
      if (left[y] < 0) left[y] = x;
      right[y] = x;
    }
  }
  const smoothR = new Int16Array(h);
  for (let y = 0; y < h; y++) {
    const vals = [];
    const y0 = Math.max(0, y - 14);
    const y1 = Math.min(h - 1, y + 14);
    for (let k = y0; k <= y1; k++) {
      if (right[k] >= 0) vals.push(right[k]);
    }
    if (!vals.length) continue;
    vals.sort((a, b) => a - b);
    smoothR[y] = vals[vals.length >> 1];
  }
  for (let y = 0; y < h; y++) {
    if (right[y] < 0 || smoothR[y] <= 0) continue;
    const cap = smoothR[y] + 8;
    if (right[y] <= cap) continue;
    const row = y * w;
    for (let x = cap + 1; x <= right[y]; x++) {
      if (lum[row + x] < 22) d[(row + x) * 4 + 3] = 0;
    }
    let hi = -1;
    for (let x = left[y]; x < w; x++) {
      if (d[(row + x) * 4 + 3]) hi = x;
    }
    right[y] = hi;
  }
  ctx.putImageData(img, 0, 0);
  const bitmap = await createImageBitmap(canvas);
  return { bitmap, left, right, w, h };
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
  const gap = Math.abs(target - shown);
  if (gap > 36) {
    windowLo = Math.max(0, Math.floor(target) - 2);
    windowHi = Math.min(TOTAL - 1, Math.ceil(target) + 10);
  } else {
    const forward = target >= shown;
    windowLo = Math.max(0, Math.floor(shown) - (forward ? LOOK_BEHIND : LOOK_AHEAD));
    windowHi = Math.min(TOTAL - 1, Math.ceil(shown) + (forward ? LOOK_AHEAD : LOOK_BEHIND));
  }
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

function canShow(value) {
  const clamped = Math.min(TOTAL - 1, Math.max(0, value));
  return !!(bitmaps[Math.floor(clamped)] && bitmaps[Math.ceil(clamped)]);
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

function frame(now) {
  const dt = lastTick ? Math.min(0.05, (now - lastTick) / 1000) : 0.016;
  lastTick = now;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const progress = max > 0 ? window.scrollY / max : 0;
  target = progress * (TOTAL - 1);
  const gap = Math.abs(target - shown);
  if (gap > 36 && canShow(target)) {
    shown = target;
    vel = 0;
  } else {
    const k = 70;
    const damp = 2 * Math.sqrt(k);
    vel += (target - shown) * k * dt;
    vel *= Math.exp(-damp * dt);
    let desired = shown + vel * dt;
    if (Math.abs(target - desired) < 0.0015 && Math.abs(vel) < 0.04) {
      desired = target;
      vel = 0;
    }
    const next = gate(shown, desired);
    if (next === shown && Math.abs(desired - shown) > 0.02) vel *= 0.4;
    shown = next;
  }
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
