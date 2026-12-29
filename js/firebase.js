import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js";
import { normalizeSectionOrder } from "./site-order.js";

export const OperationType = Object.freeze({
  CREATE: "create",
  UPDATE: "update",
  DELETE: "delete",
  LIST: "list",
  GET: "get",
  WRITE: "write",
});

const cfgResponse = await fetch("/firebase-applet-config.json", { cache: "no-store" });
if (!cfgResponse.ok) {
  throw new Error("Could not load /firebase-applet-config.json");
}
const firebaseConfig = await cfgResponse.json();

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

if (typeof window !== "undefined") {
  testConnection();
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function logOut() {
  return signOut(auth);
}

export function onAuthChange(callback) {
  return onAuthStateChanged(auth, callback);
}

function clampString(value, maxLen) {
  return String(value ?? "").slice(0, maxLen);
}

function sanitizeMap(value, maxKeys = 20) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out = {};
  for (const key of Object.keys(value).slice(0, maxKeys)) {
    out[key] = value[key];
  }
  return out;
}

function sanitizeMapList(value, maxLen) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => item && typeof item === "object" && !Array.isArray(item)).slice(0, maxLen);
}

function buildSitePayload(site, uid) {
  const p = (site && site.profile && typeof site.profile === "object") ? site.profile : {};
  const tb = (site && site.tableball && typeof site.tableball === "object") ? site.tableball : {};

  const profile = {
    name: clampString(p.name, 200),
    kicker: clampString(p.kicker, 300),
    lede: clampString(p.lede, 1500),
    email: clampString(p.email, 254),
    linkedin: clampString(p.linkedin, 500),
    github: clampString(p.github, 500),
    site: clampString(p.site, 500),
    cv: clampString(p.cv, 500),
    whatsapp: clampString(p.whatsapp, 100),
    styles: sanitizeMap(p.styles, 20),
  };

  const tableball = {
    line1: clampString(tb.line1, 200),
    line2: clampString(tb.line2, 200),
    size1: typeof tb.size1 === "number" ? tb.size1 : clampString(tb.size1, 20),
    size2: typeof tb.size2 === "number" ? tb.size2 : clampString(tb.size2, 20),
  };

  return {
    profile,
    copy: sanitizeMap(site && site.copy, 20),
    type: sanitizeMap(site && site.type, 20),
    proof: sanitizeMapList(site && site.proof, 20),
    work: sanitizeMapList(site && site.work, 50),
    experience: sanitizeMapList(site && site.experience, 50),
    research: sanitizeMapList(site && site.research, 50),
    stack: sanitizeMapList(site && site.stack, 30),
    certs: sanitizeMapList(site && site.certs, 50),
    tableball,
    sectionOrder: normalizeSectionOrder(site && site.sectionOrder),
    updatedAt: serverTimestamp(),
    updatedBy: clampString(uid, 128),
  };
}

export async function loadLiveSiteFromFirestore() {
  const path = "site/live";
  try {
    const snap = await getDoc(doc(db, "site", "live"));
    if (!snap.exists()) return null;
    return snap.data();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function loadSiteWithFallback() {
  try {
    const cloudSite = await loadLiveSiteFromFirestore();
    if (cloudSite && cloudSite.profile) {
      return { source: "firestore", data: cloudSite };
    }
  } catch (error) {
    console.warn("Falling back to static site data:", error);
  }
  const response = await fetch("/api/site", { cache: "no-store" });
  const staticSite = await response.json();
  return { source: "static", data: staticSite };
}

export async function saveLiveSite(site) {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sign in with your admin Google account before saving.");
  }
  const ref = doc(db, "site", "live");
  const path = "site/live";
  const payload = buildSitePayload(site, user.uid);

  let existingSnap = null;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (existingSnap && existingSnap.exists()) {
    try {
      await updateDoc(ref, payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export const CLOUD_MEDIA_PREFIX = "cloud-media://";
const mediaCache = new Map();
const mediaInFlight = new Map();

export function isCloudMedia(value) {
  return typeof value === "string" && value.startsWith(CLOUD_MEDIA_PREFIX);
}

export function cloudMediaId(value) {
  if (!isCloudMedia(value)) return "";
  const id = value.slice(CLOUD_MEDIA_PREFIX.length);
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id) ? id : "";
}

export async function uploadWebpMedia(originalName, webp) {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sign in with your admin Google account before uploading.");
  }
  const cleanBase = String(originalName || "image")
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "image";
  const rand = Math.random().toString(36).slice(2, 8);
  const mediaId = `img-${Date.now()}-${rand}`;
  const path = `media/${mediaId}`;

  const payload = {
    name: `${cleanBase}.webp`.slice(0, 200),
    mimeType: "image/webp",
    dataUrl: String(webp.dataUrl || ""),
    width: Math.max(1, Math.min(4096, Math.round(Number(webp.width) || 1))),
    height: Math.max(1, Math.min(4096, Math.round(Number(webp.height) || 1))),
    createdAt: serverTimestamp(),
    createdBy: clampString(user.uid, 128),
  };

  try {
    await setDoc(doc(db, "media", mediaId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  mediaCache.set(mediaId, payload.dataUrl);
  return CLOUD_MEDIA_PREFIX + mediaId;
}

export async function resolveCloudMedia(value) {
  const id = cloudMediaId(value);
  if (!id) return "";
  if (mediaCache.has(id)) return mediaCache.get(id);
  if (mediaInFlight.has(id)) return mediaInFlight.get(id);

  const path = `media/${id}`;
  const promise = (async () => {
    try {
      const snap = await getDoc(doc(db, "media", id));
      const dataUrl = snap.exists() ? snap.data().dataUrl || "" : "";
      if (dataUrl) mediaCache.set(id, dataUrl);
      return dataUrl;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    } finally {
      mediaInFlight.delete(id);
    }
  })();

  mediaInFlight.set(id, promise);
  return promise;
}

export async function hydrateCloudImages(root = document) {
  if (!root || typeof root.querySelectorAll !== "function") return;
  const imgs = [...root.querySelectorAll("img[data-cloud-media]")];
  await Promise.all(
    imgs.map(async (img) => {
      const ref = img.getAttribute("data-cloud-media");
      if (!ref) return;
      try {
        const dataUrl = await resolveCloudMedia(ref);
        if (dataUrl && img.isConnected) {
          img.src = dataUrl;
        }
      } catch (error) {
        console.warn("Could not load cloud image:", ref, error);
      }
    })
  );
}

