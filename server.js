import crypto from "crypto";
import express from "express";
import fs from "fs";
import path from "path";
import sharp from "sharp";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
app.set("trust proxy", 1);

const SITE_PATH = path.join(__dirname, "data", "site.json");
const UPLOAD_DIR = path.resolve(__dirname, "media", "uploads");
const COOKIE = "portfolio_admin";
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");

// In-memory first-run admin credential when ADMIN_PASSWORD env var is not yet set.
// A configured process.env.ADMIN_PASSWORD always overrides this.
let claimedAuth = null;

function getEnvPassword() {
  return process.env.ADMIN_PASSWORD || "";
}

const staticOptions = {
  dotfiles: "ignore",
  index: false,
};

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.use(express.json({ limit: "15mb" }));
app.use("/css", express.static(path.join(__dirname, "css"), staticOptions));
app.use("/js", express.static(path.join(__dirname, "js"), staticOptions));
app.use("/frames", express.static(path.join(__dirname, "frames"), { ...staticOptions, maxAge: "1d" }));
app.use(
  "/media/uploads",
  (_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
    next();
  },
  express.static(UPLOAD_DIR, { ...staticOptions, maxAge: "1d" })
);
app.use("/media", express.static(path.join(__dirname, "media"), { ...staticOptions, maxAge: "1d" }));

function sign(value) {
  return crypto.createHmac("sha256", SESSION_SECRET).update(value).digest("hex");
}

function makeToken() {
  const exp = String(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return exp + "." + sign(exp);
}

function readCookie(req, name) {
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const trimmed = part.trim();
    const cut = trimmed.indexOf("=");
    if (cut > 0 && trimmed.slice(0, cut) === name) {
      try {
        return decodeURIComponent(trimmed.slice(cut + 1));
      } catch {
        return "";
      }
    }
  }
  return "";
}

function validToken(token) {
  if (!token || !token.includes(".")) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const expected = sign(payload);
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  if (!crypto.timingSafeEqual(left, right)) return false;
  return Number(payload) > Date.now();
}

function authed(req) {
  return validToken(readCookie(req, COOKIE));
}

function verifyOriginOrHeader(req, res, next) {
  if (req.headers["x-requested-with"] === "fetch") {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  if (origin && host) {
    try {
      if (new URL(origin).host === host) {
        next();
        return;
      }
    } catch {
      // Fall through to 403
    }
  }
  res.status(403).json({ error: "Forbidden" });
}

function requireAuth(req, res, next) {
  if (!authed(req)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

function cookieFlags(req) {
  const https = req.secure || req.headers["x-forwarded-proto"] === "https";
  return https
    ? "HttpOnly; Secure; SameSite=None; Partitioned; Path=/"
    : "HttpOnly; SameSite=Lax; Path=/";
}

function passwordsMatch(input) {
  const candidate = String(input || "");
  if (!candidate) return false;

  const envPassword = getEnvPassword();
  if (envPassword) {
    const left = crypto.createHash("sha256").update(candidate).digest();
    const right = crypto.createHash("sha256").update(envPassword).digest();
    return crypto.timingSafeEqual(left, right);
  }

  if (claimedAuth) {
    const derived = crypto.scryptSync(candidate, claimedAuth.salt, 64);
    return crypto.timingSafeEqual(derived, claimedAuth.hash);
  }

  return false;
}

function readSite() {
  return JSON.parse(fs.readFileSync(SITE_PATH, "utf8"));
}

function safeName(name) {
  const base = path.basename(String(name || "upload")).toLowerCase().replace(/[^a-z0-9._-]/g, "-");
  return base.replace(/-+/g, "-").replace(/^-|-$/g, "") || "upload";
}

app.get("/favicon.ico", (_req, res) => {
  res.sendFile(path.join(__dirname, "favicon.ico"));
});

app.get("/firebase-applet-config.json", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.sendFile(path.join(__dirname, "firebase-applet-config.json"));
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

function resolveRequestOrigin(req) {
  const rawProto = String(req.headers["x-forwarded-proto"] || req.protocol || "https").split(",")[0].trim().toLowerCase();
  const proto = rawProto === "http" ? "http" : "https";
  const rawHost = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  const cleanHost = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(rawHost) ? rawHost : "";
  return cleanHost ? `${proto}://${cleanHost}` : "";
}

app.get(["/", "/index.html"], (req, res) => {
  const origin = resolveRequestOrigin(req);
  let html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  if (origin) {
    html = html
      .replace(/content="\/media\/preview\.jpg"/g, `content="${origin}/media/preview.jpg"`)
      .replace("</head>", `  <meta property="og:url" content="${origin}/">\n</head>`);
  }
  res.type("html").send(html);
});

app.get(["/admin", "/admin.html"], (_req, res) => {
  res.sendFile(path.join(__dirname, "admin.html"));
});

app.get("/api/site", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(readSite());
});

app.get("/api/session", (req, res) => {
  const envConfigured = Boolean(getEnvPassword());
  res.set("Cache-Control", "no-store");
  res.json({
    ok: authed(req),
    envConfigured,
    needsSetup: !envConfigured && !claimedAuth,
  });
});

app.post("/api/setup", verifyOriginOrHeader, (req, res) => {
  if (getEnvPassword() || claimedAuth) {
    res.status(403).json({ error: "Admin password is already configured" });
    return;
  }
  const password = String((req.body && req.body.password) || "");
  if (password.length < 8) {
    res.status(400).json({ error: "Password must be at least 8 characters" });
    return;
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64);
  claimedAuth = { salt, hash };
  res.setHeader("Set-Cookie", COOKIE + "=" + encodeURIComponent(makeToken()) + "; " + cookieFlags(req) + "; Max-Age=604800");
  res.json({ ok: true });
});

app.post("/api/login", verifyOriginOrHeader, (req, res) => {
  if (!passwordsMatch(req.body && req.body.password)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  res.setHeader("Set-Cookie", COOKIE + "=" + encodeURIComponent(makeToken()) + "; " + cookieFlags(req) + "; Max-Age=604800");
  res.json({ ok: true });
});

app.post("/api/logout", verifyOriginOrHeader, (req, res) => {
  res.setHeader("Set-Cookie", COOKIE + "=; " + cookieFlags(req) + "; Max-Age=0");
  res.json({ ok: true });
});

app.post("/api/site", verifyOriginOrHeader, requireAuth, (req, res) => {
  const site = req.body;
  if (!site || typeof site !== "object" || !site.profile) {
    res.status(400).json({ error: "Invalid site" });
    return;
  }
  fs.writeFileSync(SITE_PATH, JSON.stringify(site, null, 2) + "\n");
  res.json({ ok: true });
});

app.post("/api/upload", verifyOriginOrHeader, requireAuth, (req, res) => {
  const data = req.body && req.body.data;
  const match = typeof data === "string" && data.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    res.status(400).json({ error: "Invalid image" });
    return;
  }
  const ext =
    match[1] === "image/jpeg"
      ? "jpg"
      : match[1] === "image/png"
        ? "png"
        : match[1] === "image/webp"
          ? "webp"
          : match[1] === "image/gif"
            ? "gif"
            : match[1] === "image/svg+xml"
              ? "svg"
              : "";
  if (!ext) {
    res.status(400).json({ error: "Unsupported image" });
    return;
  }
  const name = Date.now() + "-" + safeName(req.body.name).replace(/\.[a-z0-9]+$/, "") + "." + ext;
  const dest = path.resolve(UPLOAD_DIR, name);
  if (!dest.startsWith(UPLOAD_DIR + path.sep)) {
    res.status(400).json({ error: "Invalid filename" });
    return;
  }
  fs.writeFileSync(dest, Buffer.from(match[2], "base64"));
  res.json({ path: "media/uploads/" + name });
});

app.post("/api/convert-webp", verifyOriginOrHeader, async (req, res) => {
  const data = req.body && req.body.data;
  const match = typeof data === "string" && data.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    res.status(400).json({ error: "Invalid image" });
    return;
  }
  const inputBuffer = Buffer.from(match[2], "base64");
  if (!inputBuffer.length || inputBuffer.length > 12 * 1024 * 1024) {
    res.status(400).json({ error: "Image is empty or too large (max 12MB)" });
    return;
  }

  try {
    const attempts = [
      { maxDim: 1400, quality: 80 },
      { maxDim: 1200, quality: 70 },
      { maxDim: 1000, quality: 60 },
      { maxDim: 800, quality: 50 },
    ];
    let best = null;
    for (const { maxDim, quality } of attempts) {
      const { data: outBuf, info } = await sharp(inputBuffer, { limitInputPixels: 40_000_000 })
        .rotate()
        .resize({ width: maxDim, height: maxDim, fit: "inside", withoutEnlargement: true })
        .webp({ quality })
        .toBuffer({ resolveWithObject: true });

      const dataUrl = "data:image/webp;base64," + outBuf.toString("base64");
      best = {
        dataUrl,
        mimeType: "image/webp",
        width: Math.max(1, Math.round(info.width || 1)),
        height: Math.max(1, Math.round(info.height || 1)),
        bytes: outBuf.length,
      };
      if (dataUrl.length <= 550000) break;
    }

    if (!best || best.dataUrl.length > 580000) {
      res.status(413).json({ error: "Image could not be compressed small enough for cloud storage" });
      return;
    }

    res.json(best);
  } catch (error) {
    console.error("WebP conversion failed:", error);
    res.status(400).json({ error: "Unsupported or corrupted image file" });
  }
});

app.listen(PORT, HOST, () => {
  console.log(`Portfolio server running at http://${HOST}:${PORT}`);
});
