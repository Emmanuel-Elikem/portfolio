const GLYPHS = {
  A: ["01110", "10001", "11111", "10001", "10001"],
  B: ["11110", "10001", "11110", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "11110", "10000", "11111"],
  F: ["11111", "10000", "11110", "10000", "10000"],
  G: ["01111", "10000", "10011", "10001", "01111"],
  H: ["10001", "10001", "11111", "10001", "10001"],
  I: ["111", "010", "010", "010", "111"],
  J: ["00111", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "11100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001"],
  O: ["01110", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "11110", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10010", "01101"],
  R: ["11110", "10001", "11110", "10010", "10001"],
  S: ["01111", "10000", "01110", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10101", "11011", "10001"],
  X: ["10001", "01010", "00100", "01010", "10001"],
  Y: ["10001", "01010", "00100", "00100", "00100"],
  Z: ["11111", "00010", "00100", "01000", "11111"],
  "0": ["01110", "10001", "10001", "10001", "01110"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["01110", "10001", "00010", "00100", "11111"],
  "3": ["11110", "00001", "01110", "00001", "11110"],
  "4": ["10001", "10001", "11111", "00001", "00001"],
  "5": ["11111", "10000", "11110", "00001", "11110"],
  "6": ["01111", "10000", "11110", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "00100"],
  "8": ["01110", "10001", "01110", "10001", "01110"],
  "9": ["01110", "10001", "01111", "00001", "11110"],
  "-": ["00000", "00000", "11111", "00000", "00000"],
  " ": ["0", "0", "0", "0", "0"],
};

function stamp(text, size) {
  const bricks = [];
  let x = 0;
  String(text || "").toUpperCase().split("").forEach((ch) => {
    const glyph = GLYPHS[ch] || GLYPHS[" "];
    glyph.forEach((row, gy) => {
      row.split("").forEach((bit, gx) => {
        if (bit === "1") bricks.push({ x: x + gx * size, y: gy * size, size, hit: false });
      });
    });
    x += (glyph[0].length + 1) * size;
  });
  return { bricks, width: Math.max(0, x - size) };
}

export function startTableball(canvas, lines) {
  if (!canvas) return { play() {}, stop() {}, setLines() {} };
  const ctx = canvas.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const state = { bricks: [], ball: null, pads: [], line1: "AS I BUILD", line2: "I CREATE", size1: 8, size2: 6 };
  if (lines) {
    state.line1 = lines.line1 || state.line1;
    state.line2 = lines.line2 || state.line2;
    state.size1 = Number(lines.size1) || state.size1;
    state.size2 = Number(lines.size2) || state.size2;
  }
  let raf = 0;
  let running = false;

  function layout() {
    const box = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(box.width * dpr));
    canvas.height = Math.max(1, Math.floor(box.height * dpr));
    canvas.style.width = box.width + "px";
    canvas.style.height = box.height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = box.width;
    const h = box.height;
    const top = stamp(state.line1, state.size1);
    const bot = stamp(state.line2, state.size2);
    const scale = Math.min((w * 0.78) / Math.max(top.width, 1), (w * 0.78) / Math.max(bot.width, 1), 1.35);
    const sizeTop = state.size1 * scale;
    const sizeBot = state.size2 * scale;
    const a = stamp(state.line1, sizeTop);
    const b = stamp(state.line2, sizeBot);
    const gap = sizeTop * 4;
    const totalH = sizeTop * 5 + gap + sizeBot * 5;
    const y0 = (h - totalH) / 2;
    state.bricks = [
      ...a.bricks.map((brick) => ({ ...brick, x: brick.x + (w - a.width) / 2, y: brick.y + y0 })),
      ...b.bricks.map((brick) => ({ ...brick, x: brick.x + (w - b.width) / 2, y: brick.y + y0 + sizeTop * 5 + gap })),
    ];
    const speed = 3.1 * scale;
    state.ball = { x: w * 0.86, y: h * 0.16, dx: -speed, dy: speed, r: sizeTop * 0.48 };
    const padH = sizeTop * 9;
    const padW = sizeTop * 9;
    state.pads = [
      { axis: "y", x: 10, y: h / 2 - padH / 2, w: sizeTop, h: padH },
      { axis: "y", x: w - 10 - sizeTop, y: h / 2 - padH / 2, w: sizeTop, h: padH },
      { axis: "x", x: w / 2 - padW / 2, y: 10, w: padW, h: sizeTop },
      { axis: "x", x: w / 2 - padW / 2, y: h - 10 - sizeTop, w: padW, h: sizeTop },
    ];
  }

  function paint() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.fillRect(0, 0, w, h);
    state.bricks.forEach((brick) => {
      ctx.fillStyle = brick.hit ? "rgba(168,168,172,0.55)" : "rgba(255,255,255,0.92)";
      ctx.fillRect(brick.x, brick.y, brick.size - 1, brick.size - 1);
    });
    state.pads.forEach((pad) => {
      ctx.fillStyle = "#fff";
      ctx.fillRect(pad.x, pad.y, pad.w, pad.h);
    });
    const ball = state.ball;
    if (!ball) return;
    ctx.beginPath();
    ctx.fillStyle = "#fff";
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
  }

  function step() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const ball = state.ball;
    ball.x += ball.dx;
    ball.y += ball.dy;

    state.pads.forEach((pad) => {
      if (pad.axis === "y") {
        const target = Math.max(0, Math.min(h - pad.h, ball.y - pad.h / 2));
        pad.y += (target - pad.y) * 0.18;
      } else {
        const target = Math.max(0, Math.min(w - pad.w, ball.x - pad.w / 2));
        pad.x += (target - pad.x) * 0.18;
      }
      const hit = ball.x + ball.r > pad.x && ball.x - ball.r < pad.x + pad.w && ball.y + ball.r > pad.y && ball.y - ball.r < pad.y + pad.h;
      if (!hit) return;
      if (pad.axis === "y") {
        ball.dx = pad.x < w / 2 ? Math.abs(ball.dx) : -Math.abs(ball.dx);
        ball.x = pad.x < w / 2 ? pad.x + pad.w + ball.r : pad.x - ball.r;
      } else {
        ball.dy = pad.y < h / 2 ? Math.abs(ball.dy) : -Math.abs(ball.dy);
        ball.y = pad.y < h / 2 ? pad.y + pad.h + ball.r : pad.y - ball.r;
      }
    });

    if (ball.y - ball.r < 0) {
      ball.dy = Math.abs(ball.dy);
      ball.y = ball.r;
    } else if (ball.y + ball.r > h) {
      ball.dy = -Math.abs(ball.dy);
      ball.y = h - ball.r;
    }
    if (ball.x - ball.r < 0) {
      ball.dx = Math.abs(ball.dx);
      ball.x = ball.r;
    } else if (ball.x + ball.r > w) {
      ball.dx = -Math.abs(ball.dx);
      ball.x = w - ball.r;
    }

    state.bricks.forEach((brick) => {
      if (brick.hit) return;
      if (ball.x + ball.r > brick.x && ball.x - ball.r < brick.x + brick.size && ball.y + ball.r > brick.y && ball.y - ball.r < brick.y + brick.size) {
        brick.hit = true;
        const cx = brick.x + brick.size / 2;
        const cy = brick.y + brick.size / 2;
        if (Math.abs(ball.x - cx) > Math.abs(ball.y - cy)) ball.dx *= -1;
        else ball.dy *= -1;
      }
    });

    paint();
    if (running && !reduce) raf = requestAnimationFrame(step);
  }

  function play() {
    if (running) return;
    running = true;
    layout();
    paint();
    if (!reduce) raf = requestAnimationFrame(step);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  function setLines(next) {
    state.line1 = next.line1 || state.line1;
    state.line2 = next.line2 || state.line2;
    state.size1 = Number(next.size1) || state.size1;
    state.size2 = Number(next.size2) || state.size2;
    canvas.setAttribute("aria-label", state.line1 + " " + state.line2);
    if (running) {
      layout();
      paint();
    }
  }

  window.addEventListener("resize", () => {
    if (!running) return;
    layout();
    paint();
  });

  canvas.setAttribute("aria-label", state.line1 + " " + state.line2);
  return { play, stop, setLines };
}
