const LUM_CUT = 24;
const VAR_CUT = 0.35;
const GAP = 4;
const STEP = 4;

function matte(source) {
  const w = source.width;
  const h = source.height;
  const sw = Math.ceil(w / STEP);
  const sh = Math.ceil(h / STEP);
  const small = new OffscreenCanvas(sw, sh);
  const smallCtx = small.getContext("2d", { willReadFrequently: true });
  smallCtx.drawImage(source, 0, 0, sw, sh);
  const img = smallCtx.getImageData(0, 0, sw, sh);
  const d = img.data;
  const n = sw * sh;
  const lum = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const r = d[o];
    const g = d[o + 1];
    const b = d[o + 2];
    lum[i] = r > g ? (r > b ? r : b) : (g > b ? g : b);
  }
  const variance = new Float32Array(n);
  for (let y = 1; y < sh - 1; y++) {
    for (let x = 1; x < sw - 1; x++) {
      let sum = 0;
      let sum2 = 0;
      for (let yy = y - 1; yy <= y + 1; yy++) {
        const row = yy * sw;
        for (let xx = x - 1; xx <= x + 1; xx++) {
          const v = lum[row + xx];
          sum += v;
          sum2 += v * v;
        }
      }
      const mean = sum / 9;
      variance[y * sw + x] = sum2 / 9 - mean * mean;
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
  for (let x = 0; x < sw; x++) {
    push(x);
    push((sh - 1) * sw + x);
  }
  for (let y = 0; y < sh; y++) {
    push(y * sw);
    push(y * sw + sw - 1);
  }
  while (head < tail) {
    const i = queue[head++];
    const x = i % sw;
    if (x > 0) push(i - 1);
    if (x + 1 < sw) push(i + 1);
    if (i >= sw) push(i - sw);
    if (i + sw < n) push(i + sw);
  }
  const solid = new Uint8Array(n);
  for (let i = 0; i < n; i++) solid[i] = outside[i] ? 0 : 1;
  const seen = new Uint8Array(n);
  let bestStart = -1;
  let bestCount = 0;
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
      const x = p % sw;
      if (x > 0 && !seen[p - 1] && solid[p - 1]) {
        seen[p - 1] = 1;
        queue[tail++] = p - 1;
      }
      if (x + 1 < sw && !seen[p + 1] && solid[p + 1]) {
        seen[p + 1] = 1;
        queue[tail++] = p + 1;
      }
      if (p >= sw && !seen[p - sw] && solid[p - sw]) {
        seen[p - sw] = 1;
        queue[tail++] = p - sw;
      }
      if (p + sw < n && !seen[p + sw] && solid[p + sw]) {
        seen[p + sw] = 1;
        queue[tail++] = p + sw;
      }
    }
    if (count > bestCount) {
      bestCount = count;
      bestStart = i;
    }
  }
  const keep = new Uint8Array(n);
  if (bestStart >= 0) {
    seen.fill(0);
    queue[0] = bestStart;
    head = 0;
    tail = 1;
    seen[bestStart] = 1;
    keep[bestStart] = 1;
    while (head < tail) {
      const p = queue[head++];
      const x = p % sw;
      if (x > 0 && !seen[p - 1] && solid[p - 1]) {
        seen[p - 1] = 1;
        keep[p - 1] = 1;
        queue[tail++] = p - 1;
      }
      if (x + 1 < sw && !seen[p + 1] && solid[p + 1]) {
        seen[p + 1] = 1;
        keep[p + 1] = 1;
        queue[tail++] = p + 1;
      }
      if (p >= sw && !seen[p - sw] && solid[p - sw]) {
        seen[p - sw] = 1;
        keep[p - sw] = 1;
        queue[tail++] = p - sw;
      }
      if (p + sw < n && !seen[p + sw] && solid[p + sw]) {
        seen[p + sw] = 1;
        keep[p + sw] = 1;
        queue[tail++] = p + sw;
      }
    }
  }
  for (let y = 0; y < sh; y++) {
    const row = y * sw;
    let last = -1;
    for (let x = 0; x < sw; x++) {
      if (!keep[row + x]) continue;
      if (last >= 0 && x - last - 1 > 0 && x - last - 1 <= GAP) {
        for (let f = last + 1; f < x; f++) keep[row + f] = 1;
      }
      last = x;
    }
  }
  for (let i = 0; i < n; i++) d[i * 4 + 3] = keep[i] ? 255 : 0;
  smallCtx.putImageData(img, 0, 0);
  const full = new OffscreenCanvas(w, h);
  const fullCtx = full.getContext("2d");
  fullCtx.drawImage(source, 0, 0);
  source.close();
  fullCtx.globalCompositeOperation = "destination-in";
  fullCtx.imageSmoothingEnabled = false;
  fullCtx.drawImage(small, 0, 0, w, h);
  const left = new Int16Array(h);
  const right = new Int16Array(h);
  left.fill(-1);
  right.fill(-1);
  for (let y = 0; y < h; y++) {
    const cy = Math.min(sh - 1, (y / STEP) | 0);
    const row = cy * sw;
    let lo = -1;
    let hi = -1;
    for (let x = 0; x < sw; x++) {
      if (!keep[row + x]) continue;
      if (lo < 0) lo = x;
      hi = x;
    }
    if (lo < 0) continue;
    left[y] = lo * STEP;
    right[y] = Math.min(w - 1, hi * STEP + STEP - 1);
  }
  return { canvas: full, left, right, w, h };
}

self.onmessage = async (event) => {
  const { id, bitmap } = event.data;
  try {
    const cut = matte(bitmap);
    const frame = await createImageBitmap(cut.canvas);
    self.postMessage({ id, bitmap: frame, left: cut.left, right: cut.right, w: cut.w, h: cut.h }, [frame]);
  } catch (error) {
    self.postMessage({ id, error: String(error && error.message ? error.message : error) });
  }
};
