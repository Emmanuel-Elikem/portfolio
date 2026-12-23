import crypto from "crypto";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
app.set("trust proxy", 1);
const SITE_PATH = path.join(__dirname, "data", "site.json");
const UPLOAD_DIR = path.join(__dirname, "media", "uploads");
const COOKIE = "portfolio_admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.createHash("sha256").update("portfolio:" + ADMIN_PASSWORD).digest("hex");

const staticOptions = {
  dotfiles: "ignore",
  index: false,
};

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.use(express.json({ limit: "8mb" }));
app.use("/css", express.static(path.join(__dirname, "css"), staticOptions));
app.use("/js", express.static(path.join(__dirname, "js"), staticOptions));
app.use("/frames", express.static(path.join(__dirname, "frames"), { ...staticOptions, maxAge: "1d" }));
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
    if (cut > 0 && trimmed.slice(0, cut) === name) return decodeURIComponent(trimmed.slice(cut + 1));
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

function requireAuth(req, res, next) {
  if (!authed(req)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

function cookieFlags(req) {
  const https = req.secure || req.headers["x-forwarded-proto"] === "https";
  return "HttpOnly; SameSite=Lax; Path=/" + (https ? "; Secure" : "");
}

function passwordsMatch(input) {
  if (!ADMIN_PASSWORD) return false;
  const left = crypto.createHash("sha256").update(String(input)).digest();
  const right = crypto.createHash("sha256").update(ADMIN_PASSWORD).digest();
  return crypto.timingSafeEqual(left, right);
}

function readSite() {
  return JSON.parse(fs.readFileSync(SITE_PATH, "utf8"));
}

function safeName(name) {
  const base = path.basename(String(name || "upload")).toLowerCase().replace(/[^a-z0-9._-]/g, "-");
  return base.replace(/-+/g, "-").replace(/^-|-$/g, "") || "upload";
}

app.get(["/", "/index.html"], (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get(["/admin", "/admin.html"], (_req, res) => {
  res.sendFile(path.join(__dirname, "admin.html"));
});

app.get("/api/site", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(readSite());
});

app.get("/api/session", (req, res) => {
  res.json({ ok: authed(req) });
});

app.post("/api/login", (req, res) => {
  if (!passwordsMatch(req.body && req.body.password)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  res.setHeader("Set-Cookie", COOKIE + "=" + encodeURIComponent(makeToken()) + "; " + cookieFlags(req) + "; Max-Age=604800");
  res.json({ ok: true });
});

app.post("/api/logout", (req, res) => {
  res.setHeader("Set-Cookie", COOKIE + "=; " + cookieFlags(req) + "; Max-Age=0");
  res.json({ ok: true });
});

app.post("/api/site", requireAuth, (req, res) => {
  const site = req.body;
  if (!site || typeof site !== "object" || !site.profile) {
    res.status(400).json({ error: "Invalid site" });
    return;
  }
  fs.writeFileSync(SITE_PATH, JSON.stringify(site, null, 2) + "\n");
  res.json({ ok: true });
});

app.post("/api/upload", requireAuth, (req, res) => {
  const data = req.body && req.body.data;
  const match = typeof data === "string" && data.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    res.status(400).json({ error: "Invalid image" });
    return;
  }
  const ext = match[1] === "image/jpeg" ? "jpg" : match[1] === "image/png" ? "png" : match[1] === "image/webp" ? "webp" : match[1] === "image/gif" ? "gif" : match[1] === "image/svg+xml" ? "svg" : "";
  if (!ext) {
    res.status(400).json({ error: "Unsupported image" });
    return;
  }
  const name = Date.now() + "-" + safeName(req.body.name).replace(/\.[a-z0-9]+$/, "") + "." + ext;
  const dest = path.join(UPLOAD_DIR, name);
  fs.writeFileSync(dest, Buffer.from(match[2], "base64"));
  res.json({ path: "media/uploads/" + name });
});

app.listen(PORT, HOST, () => {
  console.log(`Portfolio server running at http://${HOST}:${PORT}`);
});
