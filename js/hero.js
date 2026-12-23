const NODES = [
  { id: "listen", x: 0.22, y: 0.34, color: "#38bdf8" },
  { id: "see", x: 0.46, y: 0.22, color: "#a78bfa" },
  { id: "act", x: 0.72, y: 0.34, color: "#34d399" },
  { id: "reply", x: 0.34, y: 0.62, color: "#fbbf24" },
  { id: "ship", x: 0.64, y: 0.60, color: "#fb7185" },
];

const EDGES = [[0, 1], [1, 2], [0, 3], [3, 4], [2, 4], [1, 4]];

const LINES = [
  { at: 0.08, text: "$ kasa.listen --live" },
  { at: 0.32, text: "hear     voice" },
  { at: 0.54, text: "read     screen" },
  { at: 0.76, text: "act      phone" },
];

const LINE_H = 16;
const TEXT_TOP = 18;
const TEXT_BOTTOM = 18;

export function startHeroCode(canvas) {
  if (!canvas) return;
  const body = canvas.parentElement;
  const ctx = canvas.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phoneQuery = window.matchMedia("(max-width: 767px)");
  let frame = 0;
  let raf = 0;
  let grown = reduce ? LINES.length : 0;
  let lastW = 0;
  let lastH = 0;

  function phone() {
    return phoneQuery.matches;
  }

  function graphHeight(width) {
    return Math.round(Math.min(210, Math.max(188, width * 0.54)));
  }

  function textBlock(lines) {
    if (!lines) return 10;
    return TEXT_TOP + lines * LINE_H + TEXT_BOTTOM;
  }

  function linesStarted(t) {
    if (reduce) return LINES.length;
    let count = 0;
    for (const line of LINES) {
      if (t >= line.at) count += 1;
    }
    return count;
  }

  function applyPhoneHeight() {
    if (!body) return;
    if (!phone()) {
      body.style.height = "";
      return;
    }
    const width = body.clientWidth || canvas.clientWidth || 320;
    const next = graphHeight(width) + textBlock(grown) + "px";
    if (body.style.height !== next) body.style.height = next;
  }

  function size() {
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(box.width * dpr));
    canvas.height = Math.max(1, Math.floor(box.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lastW = canvas.clientWidth;
    lastH = canvas.clientHeight;
  }

  function draw() {
    const t = reduce ? 1 : (frame % 240) / 240;
    grown = Math.max(grown, linesStarted(t));
    applyPhoneHeight();
    if (canvas.clientWidth !== lastW || canvas.clientHeight !== lastH) size();

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(5, 5, 8, 0.22)";
    ctx.fillRect(0, 0, w, h);

    const stageH = phone() ? graphHeight(w) : h;
    const pts = NODES.map((node) => ({
      ...node,
      px: node.x * w,
      py: node.y * stageH * (phone() ? 0.92 : 0.78) + (phone() ? 12 : 8),
    }));

    EDGES.forEach(([a, b], i) => {
      const appear = reduce ? 1 : Math.min(1, Math.max(0, (t - 0.04 * i) / 0.18));
      ctx.strokeStyle = "rgba(125, 211, 252," + (0.22 + appear * 0.5) + ")";
      ctx.beginPath();
      ctx.moveTo(pts[a].px, pts[a].py);
      ctx.lineTo(
        pts[a].px + (pts[b].px - pts[a].px) * appear,
        pts[a].py + (pts[b].py - pts[a].py) * appear
      );
      ctx.stroke();
    });

    const edge = EDGES[Math.floor((frame / 22) % EDGES.length)];
    const u = (frame % 22) / 22;
    const ax = pts[edge[0]].px;
    const ay = pts[edge[0]].py;
    const bx = pts[edge[1]].px;
    const by = pts[edge[1]].py;
    ctx.fillStyle = "#f472b6";
    ctx.beginPath();
    ctx.arc(ax + (bx - ax) * u, ay + (by - ay) * u, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = "11px 'Geist Mono', ui-monospace, monospace";
    ctx.textAlign = "center";
    pts.forEach((node) => {
      ctx.fillStyle = "#111";
      ctx.strokeStyle = node.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(node.px, node.py, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = node.color;
      ctx.fillText(node.id, node.px, node.py + 26);
    });

    ctx.textAlign = "left";
    ctx.font = "12px 'Geist Mono', ui-monospace, monospace";
    const textY = phone() ? stageH + TEXT_TOP : h - 78;
    LINES.forEach((line, i) => {
      if (t < line.at && !reduce) return;
      const local = reduce ? 1 : Math.min(1, (t - line.at) / 0.16);
      const shown = line.text.slice(0, Math.ceil(line.text.length * local));
      ctx.fillStyle = i === 0 ? "#7dd3fc" : "rgba(196, 181, 253, 0.9)";
      ctx.fillText(shown + (local < 1 ? "▍" : ""), 18, textY + i * LINE_H);
    });

    frame += 1;
    if (!reduce) raf = requestAnimationFrame(draw);
  }

  applyPhoneHeight();
  size();
  draw();
  window.addEventListener("resize", () => {
    applyPhoneHeight();
    size();
    if (reduce) draw();
  });
  return () => cancelAnimationFrame(raf);
}
