/* Rim refraction follows the MIT kernel in @liqui-design/glass:
   squircle bezel, displacement in R and B, light from above. */

const FROST = 0.42;
const BLUR = Math.round((2 + FROST * 14) * 10) / 10;
const SATURATION = 1.12;
const REFRACTION = 140;
const BEZEL = 26;
const SPECULAR = 0.85;
const TINT = 0.25 + (1 - 0.25) * FROST;
const LUT_SIZE = 128;
const SVG_NS = "http://www.w3.org/2000/svg";

const imageCache = new Map();
const generations = new WeakMap();
let host;
let chromium = false;
let squircle = false;
let observer;
const luts = { mag: null };

function sat(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function surfaceLUTs() {
  if (luts.mag) return luts.mag;
  const mag = new Float32Array(LUT_SIZE);
  const n = 1.5;
  const T = 0.6;
  const h = (t) => Math.pow(1 - Math.pow(1 - t, 4), 0.25);
  const eps = 1 / 1024;
  let max = 0;
  for (let i = 0; i < LUT_SIZE; i++) {
    const t = Math.max(i / (LUT_SIZE - 1), eps);
    const hi = Math.min(t + eps, 1);
    const lo = Math.max(t - eps, 0);
    const slope = ((h(hi) - h(lo)) / (hi - lo)) * T;
    const theta = Math.atan(Math.abs(slope));
    const delta = theta - Math.asin(Math.sin(theta) / n);
    mag[i] = h(t) * T * Math.tan(delta);
    max = Math.max(max, mag[i]);
  }
  if (max > 0) for (let i = 0; i < LUT_SIZE; i++) mag[i] /= max;
  luts.mag = mag;
  return mag;
}

function surfaceField(px, py, bx, by, r, round, out) {
  const qx = Math.abs(px) - bx;
  const qy = Math.abs(py) - by;
  if (round && qx > 0 && qy > 0) {
    const len = Math.hypot(qx, qy) || 1;
    out.sd = len - r;
    out.nx = Math.sign(px) * qx / len;
    out.ny = Math.sign(py) * qy / len;
  } else if (qx > 0 && qy > 0) {
    const x3 = qx * qx * qx;
    const y3 = qy * qy * qy;
    const q = Math.pow(qx * x3 + qy * y3, 0.25);
    const len = Math.hypot(x3, y3) || 1;
    out.sd = ((q - r) * q * q * q) / len;
    out.nx = Math.sign(px) * x3 / len;
    out.ny = Math.sign(py) * y3 / len;
  } else {
    const ox = Math.max(qx, 0);
    const oy = Math.max(qy, 0);
    out.sd = Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
    if (qx > qy) {
      out.nx = Math.sign(px);
      out.ny = 0;
    } else {
      out.nx = 0;
      out.ny = Math.sign(py);
    }
  }
}

function glassImages(fullW, fullH, radius, round, needMap) {
  const key = fullW + "x" + fullH + "r" + radius + (round ? "o" : "s") + (needMap ? "m" : "n");
  const hit = imageCache.get(key);
  if (hit) {
    imageCache.delete(key);
    imageCache.set(key, hit);
    return hit;
  }

  const scale = fullW * fullH > 32000 ? 0.5 : 1;
  const w = Math.max(2, Math.ceil(fullW * scale));
  const h = Math.max(2, Math.ceil(fullH * scale));
  const mapRadius = radius * scale;
  const bezel = BEZEL * scale;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const image = ctx.createImageData(w, h);
  const data = image.data;
  const lut = surfaceLUTs();
  const field = { sd: 0, nx: 0, ny: 0 };
  const r = Math.min(mapRadius, w / 2, h / 2);
  const bx = w / 2 - r;
  const by = h / 2 - r;

  if (needMap) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        surfaceField(x + 0.5 - w / 2, y + 0.5 - h / 2, bx, by, r, round, field);
        const d = -field.sd / bezel;
        const inRim = d < 1 && d >= 0;
        const idx = inRim ? Math.min(Math.round(d * (LUT_SIZE - 1)), LUT_SIZE - 1) : 0;
        const mag = inRim ? lut[idx] : 0;
        const i = (y * w + x) * 4;
        data[i] = Math.round(128 - field.nx * mag * 127);
        data[i + 1] = 128;
        data[i + 2] = Math.round(128 - field.ny * mag * 127);
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }

  const dpr = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1)));
  const specW = Math.max(2, Math.round(fullW * dpr));
  const specH = Math.max(2, Math.round(fullH * dpr));
  const spec = document.createElement("canvas");
  spec.width = specW;
  spec.height = specH;
  const specCtx = spec.getContext("2d", { willReadFrequently: true });
  const specImage = specCtx.createImageData(specW, specH);
  const specData = specImage.data;
  const specR = Math.min(radius, fullW / 2, fullH / 2);
  const specBx = fullW / 2 - specR;
  const specBy = fullH / 2 - specR;
  const cosLight = Math.cos(1.08);
  const cosDiffuse = Math.cos(1.08 * 0.65);
  const reach = Math.min(4, Math.max(1.5, Math.min(fullW, fullH) * 0.035));
  const half = 0.5 / dpr;
  const device = 1 / dpr;
  const edgeShade = 0.8;
  const darkShade = Math.min(1, edgeShade * 1.25);
  const band = (sd, depth) => Math.max(0, Math.min(sd + half, 0) - Math.max(sd - half, -depth)) / device;

  for (let y = 0; y < specH; y++) {
    for (let x = 0; x < specW; x++) {
      surfaceField((x + 0.5) / dpr - fullW / 2, (y + 0.5) / dpr - fullH / 2, specBx, specBy, specR, round, field);
      const sd = field.sd;
      if (sd > half || sd < -(reach + 2)) continue;
      const highlightBand = band(sd, 1);
      const line = band(sd, Math.max(device, 1.35));
      const inner = -sd - 1;
      const glow = inner <= 0 ? 0 : Math.pow(sat(1 - inner / reach), 1.4);
      const vertical = Math.abs(field.ny);
      const directional = Math.pow(sat((vertical - cosLight) / (1 - cosLight)), 1.25);
      const diffuseDir = Math.pow(sat((vertical - cosDiffuse) / (1 - cosDiffuse)), 1.25);
      const specAmount = directional * highlightBand;
      const diffuse = diffuseDir * 0.6 * glow;
      const rim = sat(line * 0.92);
      const highlight = sat(specAmount * 0.82 + diffuse * 0.55 + rim);
      const shade = sat(line * darkShade) * (1 - highlight);
      const alpha = highlight + shade;
      if (alpha <= 0) continue;
      const value = Math.min((0.82 * highlight) / alpha, 1);
      const i = (y * specW + x) * 4;
      const v = Math.round(value * 255);
      specData[i] = v;
      specData[i + 1] = v;
      specData[i + 2] = v;
      specData[i + 3] = Math.round(Math.min(alpha, 1) * 255);
    }
  }
  specCtx.putImageData(specImage, 0, 0);

  const result = {
    map: needMap ? canvas.toDataURL() : "",
    specular: spec.toDataURL(),
  };
  imageCache.set(key, result);
  if (imageCache.size > 48) imageCache.delete(imageCache.keys().next().value);
  return result;
}

function ensureHost() {
  if (host && host.isConnected) return host;
  host = document.createElementNS(SVG_NS, "svg");
  host.setAttribute("aria-hidden", "true");
  host.setAttribute("width", "0");
  host.setAttribute("height", "0");
  host.style.position = "absolute";
  host.style.pointerEvents = "none";
  document.body.appendChild(host);
  return host;
}

function ensureFilter(id, w, h) {
  let filter = document.getElementById(id);
  if (filter) return filter;
  filter = document.createElementNS(SVG_NS, "filter");
  filter.setAttribute("id", id);
  filter.setAttribute("filterUnits", "userSpaceOnUse");
  filter.setAttribute("primitiveUnits", "userSpaceOnUse");
  filter.setAttribute("x", "0");
  filter.setAttribute("y", "0");
  filter.setAttribute("width", String(w));
  filter.setAttribute("height", String(h));
  filter.setAttribute("color-interpolation-filters", "sRGB");

  const image = document.createElementNS(SVG_NS, "feImage");
  image.setAttribute("x", "0");
  image.setAttribute("y", "0");
  image.setAttribute("width", String(w));
  image.setAttribute("height", String(h));
  image.setAttribute("preserveAspectRatio", "none");
  image.setAttribute("result", "map");
  filter.appendChild(image);

  const disp = document.createElementNS(SVG_NS, "feDisplacementMap");
  disp.setAttribute("in", "SourceGraphic");
  disp.setAttribute("in2", "map");
  disp.setAttribute("scale", String(REFRACTION));
  disp.setAttribute("xChannelSelector", "R");
  disp.setAttribute("yChannelSelector", "B");
  filter.appendChild(disp);
  ensureHost().appendChild(filter);
  return filter;
}

function geometry(el) {
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  const declared = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  const half = Math.min(w, h) / 2;
  const capsule = declared >= half - 0.5;
  return {
    w,
    h,
    radius: capsule ? half : Math.round(declared),
    round: capsule || !squircle,
  };
}

function liftContent(el) {
  if (el.querySelector(":scope > .lq-content")) return;
  const kids = [...el.childNodes].filter((node) => !(node.nodeType === 1 && node.classList.contains("lq-layer")));
  const text = kids.some((node) => node.nodeType === 3 && node.textContent.trim());
  if (!text) {
    kids.forEach((node) => {
      if (node.nodeType === 1) node.classList.add("lq-content");
    });
    return;
  }
  const wrap = document.createElement("span");
  wrap.className = "lq-content";
  kids.forEach((node) => wrap.appendChild(node));
  el.appendChild(wrap);
}

function layer(className) {
  const node = document.createElement("span");
  node.className = "lq-layer " + className;
  node.setAttribute("aria-hidden", "true");
  return node;
}

function skip(el) {
  return el.classList.contains("chip") || el.classList.contains("particle");
}

function nested(el) {
  return !!(el.parentElement && el.parentElement.closest(".glass"));
}

async function fit(el) {
  if (skip(el)) return;
  const { w, h, radius, round } = geometry(el);
  if (w < 8 || h < 8) return;
  const sig = w + "x" + h + "x" + radius + (round ? "o" : "s");
  if (el.dataset.lensSig === sig) return;
  el.dataset.lensSig = sig;
  const gen = (generations.get(el) || 0) + 1;
  generations.set(el, gen);

  const inside = nested(el);
  el.classList.toggle("lq-nested", inside);
  el.style.cornerShape = squircle ? "squircle" : "round";
  el.querySelectorAll(":scope > .lq-layer").forEach((layer) => {
    layer.style.cornerShape = el.style.cornerShape;
  });

  const images = glassImages(w, h, radius, round, chromium && !inside);
  if (generations.get(el) !== gen) return;
  const spec = el.querySelector(":scope > .lq-spec");
  const tint = el.querySelector(":scope > .lq-tint");
  if (spec) {
    spec.style.backgroundImage = "url(" + images.specular + ")";
    spec.style.opacity = String(SPECULAR);
  }
  if (tint) tint.style.opacity = String(inside ? 0.9 : TINT);

  if (!chromium || inside || !images.map) {
    el.style.backdropFilter = "";
    el.style.webkitBackdropFilter = "";
    return;
  }

  const decoded = new Image();
  decoded.src = images.map;
  try {
    await decoded.decode();
  } catch (error) {
    return;
  }
  if (generations.get(el) !== gen) return;

  const filter = ensureFilter(el.dataset.lensId, w, h);
  filter.setAttribute("width", String(w));
  filter.setAttribute("height", String(h));
  const image = filter.querySelector("feImage");
  image.setAttribute("width", String(w));
  image.setAttribute("height", String(h));
  image.setAttribute("href", images.map);
  image.setAttributeNS("http://www.w3.org/1999/xlink", "href", images.map);

  const frost = "blur(" + BLUR + "px) saturate(" + SATURATION + ")";
  el.style.backdropFilter = frost + " url(#" + el.dataset.lensId + ")";
  el.style.webkitBackdropFilter = frost;
}

function upgrade(el) {
  if (skip(el)) return;
  if (!el.dataset.lensId) el.dataset.lensId = "lq-" + Math.random().toString(36).slice(2, 8);
  if (!el.querySelector(":scope > .lq-tint")) {
    el.prepend(layer("lq-spec"));
    el.prepend(layer("lq-tint"));
    liftContent(el);
  }
  el.classList.add("lq");
  if (observer && !el._lqObserved) {
    observer.observe(el);
    el._lqObserved = true;
  }
  fit(el);
}

function detectChromium() {
  const brands = navigator.userAgentData && navigator.userAgentData.brands;
  if (brands && brands.some((brand) => /Chromium|Google Chrome|Microsoft Edge/.test(brand.brand))) return true;
  const ua = navigator.userAgent;
  if (/firefox\//i.test(ua)) return false;
  if (/^((?!chrome|chromium|edg|android).)*safari/i.test(ua)) return false;
  return true;
}

export function mountGlass(root) {
  chromium = detectChromium();
  squircle = typeof CSS !== "undefined" && CSS.supports("corner-shape", "squircle");
  ensureHost();
  observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      if (entry.target.classList.contains("glass")) fit(entry.target);
    }
  });
  root.querySelectorAll(".glass").forEach(upgrade);
}

export function refreshGlass(root) {
  root.querySelectorAll(".glass").forEach(upgrade);
}
