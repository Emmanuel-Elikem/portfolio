import { mountGlass, refreshGlass } from "./glass.js?v=onerim";
import { startHeroCode } from "./hero.js?v=grow";
import { startTableball } from "./tableball.js?v=pads";
import { normalizeSectionOrder, sectionDisplayLabel, sectionMetaById } from "./site-order.js";

let hydrateCloudImages = async () => {};
let isCloudMedia = () => false;
let loadSiteWithFallback = async () => {
  const response = await fetch("/api/site");
  return { data: await response.json() };
};

const ICONS = {
  github: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.36 1.09 2.94.83.09-.65.35-1.09.63-1.34-2.22-.25-4.56-1.11-4.56-4.95 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02A9.56 9.56 0 0 1 12 6.8a9.5 9.5 0 0 1 2.5.34c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.6 1.03 2.69 0 3.85-2.34 4.7-4.57 4.95.36.31.68.92.68 1.86v2.76c0 .26.18.58.69.48A10 10 0 0 0 12 2z"/></svg>`,
  mail: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5L4 8V6l8 5 8-5z"/></svg>`,
  linkedin: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M6.94 8.5H3.56V20h3.38V8.5zM5.25 3.5A1.96 1.96 0 1 0 5.26 7.4 1.96 1.96 0 0 0 5.25 3.5zM20.44 20h-3.37v-5.6c0-1.33-.03-3.05-1.86-3.05-1.86 0-2.15 1.45-2.15 2.95V20H9.69V8.5h3.23v1.57h.05c.45-.85 1.55-1.75 3.19-1.75 3.41 0 4.04 2.25 4.04 5.17V20z"/></svg>`,
  link: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M10.6 13.4a1 1 0 0 1 0-1.4l3-3a3 3 0 1 1 4.24 4.24l-1.7 1.7a1 1 0 1 1-1.42-1.42l1.7-1.7a1 1 0 1 0-1.42-1.42l-3 3a1 1 0 0 1-1.4 0zm2.8-2.8a1 1 0 0 1 0 1.4l-3 3a3 3 0 1 1-4.24-4.24l1.7-1.7A1 1 0 1 1 9.28 10l-1.7 1.7a1 1 0 1 0 1.42 1.42l3-3a1 1 0 0 1 1.4 0z"/></svg>`,
};

const marks = {
  voice: `<svg viewBox="0 0 600 200" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="white" stroke-opacity="0.8" stroke-width="1.2">${Array.from({ length: 48 }, (_, i) => {
    const x = 20 + i * 12;
    const h = 20 + Math.abs(Math.sin(i * 0.55) * 70);
    return `<path d="M${x} ${100 - h} V${100 + h}"/>`;
  }).join("")}</g></svg>`,
  care: `<svg viewBox="0 0 600 200" xmlns="http://www.w3.org/2000/svg"><circle cx="300" cy="100" r="46" fill="none" stroke="white" stroke-opacity=".8"/><path d="M300 70 v60 M270 100 h60" stroke="white" stroke-opacity=".8" stroke-width="1.4"/></svg>`,
  campus: `<svg viewBox="0 0 600 200" xmlns="http://www.w3.org/2000/svg"><path d="M80 150 H520 M160 150 V80 H440 V150 M300 80 V48" fill="none" stroke="white" stroke-opacity=".75"/><circle cx="300" cy="40" r="8" fill="white" fill-opacity=".8"/></svg>`,
  grid: `<svg viewBox="0 0 600 200" xmlns="http://www.w3.org/2000/svg">${Array.from({ length: 6 }, (_, y) => Array.from({ length: 14 }, (_, x) => `<rect x="${40 + x * 38}" y="${28 + y * 26}" width="22" height="16" rx="3" fill="white" fill-opacity="${0.15 + ((x * 3 + y) % 5) * 0.12}"/>`).join("")).join("")}</svg>`,
  event: `<svg viewBox="0 0 600 200" xmlns="http://www.w3.org/2000/svg"><rect x="70" y="40" width="150" height="120" rx="18" fill="none" stroke="white" stroke-opacity=".7"/><rect x="230" y="28" width="160" height="144" rx="22" fill="white" fill-opacity=".12" stroke="white" stroke-opacity=".8"/><rect x="400" y="52" width="130" height="100" rx="18" fill="none" stroke="white" stroke-opacity=".55"/></svg>`,
  shop: `<svg viewBox="0 0 600 200" xmlns="http://www.w3.org/2000/svg"><path d="M120 70 H250 L230 140 H140 Z" fill="none" stroke="white" stroke-opacity=".8"/><circle cx="155" cy="152" r="6" fill="white"/><circle cx="215" cy="152" r="6" fill="white"/><path d="M320 90 H470 M320 110 H440 M320 130 H400" stroke="white" stroke-opacity=".6"/></svg>`,
};

function styleOf(owner, key) {
  return (owner && owner.styles && owner.styles[key]) || {};
}

const ALLOWED_ALIGNS = new Set(["left", "center", "right"]);

const BLANK_IMG = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

function safeUrl(url, allowMailto = false) {
  const value = String(url ?? "").trim();
  if (!value) return "";
  if (/^cloud-media:\/\/[a-zA-Z0-9_-]{1,128}$/.test(value)) return value;
  if (/^(https?:\/\/|\/|media\/|frames\/|css\/|js\/)/i.test(value)) return value;
  if (allowMailto && /^mailto:/i.test(value)) return value;
  return "";
}

function imgTag(rawSrc, alt = "", extraAttrs = "") {
  const src = safeUrl(rawSrc);
  if (!src) return "";
  const attrs = extraAttrs ? " " + extraAttrs : "";
  if (isCloudMedia(src)) {
    return `<img src="${BLANK_IMG}" data-cloud-media="${escapeHtml(src)}" alt="${escapeHtml(alt)}"${attrs}>`;
  }
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"${attrs}>`;
}

function styleAttr(style) {
  const parts = ["white-space:pre-line"];
  if (style && style.size && Number.isFinite(Number(style.size))) parts.push("font-size:" + Number(style.size) + "px");
  if (style && ALLOWED_ALIGNS.has(style.align)) parts.push("text-align:" + style.align);
  return parts.join(";");
}

function applyStyle(el, style) {
  if (!el) return;
  el.style.whiteSpace = "pre-line";
  if (style && style.size) el.style.fontSize = Number(style.size) + "px";
  else el.style.fontSize = "";
  if (style && style.align) {
    el.style.textAlign = style.align;
    if (el.classList.contains("kicker") || el.classList.contains("hero-actions")) {
      el.style.justifyContent = style.align === "right" ? "flex-end" : style.align === "left" ? "flex-start" : "center";
    }
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

function socials(root, profile) {
  const links = [
    ["GitHub", profile.github, ICONS.github],
    ["Email", "mailto:" + profile.email, ICONS.mail],
    ["LinkedIn", profile.linkedin, ICONS.linkedin],
  ];
  if (profile.whatsapp) links.push(["WhatsApp", "https://wa.me/" + profile.whatsapp, ICONS.link]);
  root.innerHTML = "";
  links.forEach(([label, rawHref, icon]) => {
    const href = safeUrl(rawHref, true);
    if (!href) return;
    const a = document.createElement("a");
    a.className = "icon-btn glass";
    a.href = href;
    a.setAttribute("aria-label", label);
    a.innerHTML = icon;
    if (href.startsWith("http")) {
      a.target = "_blank";
      a.rel = "noreferrer";
    }
    root.appendChild(a);
  });
}

function plate(project) {
  const img = imgTag(project.shot, project.title);
  if (img) return img;
  return marks[project.mark] || marks.grid;
}

function fillWork(projects) {
  const root = document.getElementById("work-grid");
  root.innerHTML = "";
  projects.filter((project) => project.visible !== false).forEach((project) => {
    const card = document.createElement("article");
    card.className = "work-card glass reveal";
    const liveHref = safeUrl(project.href);
    const gitHref = safeUrl(project.github);
    const live = liveHref ? `<a class="icon-btn" href="${escapeHtml(liveHref)}" target="_blank" rel="noreferrer" aria-label="${escapeHtml(project.title)} link">${ICONS.link}</a>` : "";
    const git = gitHref && gitHref !== liveHref ? `<a class="icon-btn" href="${escapeHtml(gitHref)}" target="_blank" rel="noreferrer" aria-label="${escapeHtml(project.title)} GitHub">${ICONS.github}</a>` : "";
    card.innerHTML = `
      <div class="work-top">
        <h3 style="${styleAttr(styleOf(project, "title"))}">${escapeHtml(project.title)}</h3>
        <div class="work-links">${live}${git}</div>
      </div>
      <button class="shot" type="button">${plate(project)}</button>
      <p style="${styleAttr(styleOf(project, "text"))}">${escapeHtml(project.text)}</p>
    `;
    card.querySelector(".shot").addEventListener("click", () => openSheet(card, "expand", projectSheet(project)));
    card.querySelector("h3").addEventListener("click", () => openSheet(card, "expand", projectSheet(project)));
    root.appendChild(card);
  });
}

function projectSheet(project) {
  const href = safeUrl(project.href);
  const link = href ? `<a class="btn glass" href="${escapeHtml(href)}" target="_blank" rel="noreferrer">Open</a>` : "";
  return `
    <div class="row"><span class="mono">${escapeHtml((project.chips && project.chips[0]) || "Project")}</span><button class="close glass" type="button" data-close>Close</button></div>
    <h3 style="${styleAttr(styleOf(project, "title"))}">${escapeHtml(project.title)}</h3>
    <div class="sheet-shot">${plate(project)}</div>
    <p class="copy" style="${styleAttr(styleOf(project, "body"))}">${escapeHtml(project.body)}</p>
    <div class="chips">${(project.chips || []).map((chip) => `<span class="chip">${escapeHtml(chip)}</span>`).join("")}</div>
    <div class="hero-actions" style="margin-top:18px">${link}</div>
  `;
}

function logoBlock(item, preferMarkOverPhoto = false) {
  const src = preferMarkOverPhoto ? item.logo : (item.image || item.logo);
  const img = imgTag(src, "");
  if (img) return `<span class="logo">${img}</span>`;
  return `<span class="logo mark">${escapeHtml(item.mark || "•")}</span>`;
}

function fillCards(id, rows, mode) {
  const root = document.getElementById(id);
  root.innerHTML = "";
  rows.forEach((item) => {
    const hasPhoto = Boolean(safeUrl(item.image));
    const button = document.createElement("button");
    button.type = "button";
    button.className = hasPhoto ? "exp-card has-media glass reveal" : "exp-card glass reveal";
    const chipsHtml = (item.chips || []).map((chip) => `<span class="chip">${escapeHtml(chip)}</span>`).join("");
    const blurbHtml = `<span class="blurb" style="${styleAttr(styleOf(item, "text"))}">${escapeHtml(item.text)}</span>`;

    if (hasPhoto) {
      const photoHtml = imgTag(item.image, item.role || item.org || "");
      button.innerHTML = `
        <span class="exp-head">
          ${logoBlock(item, true)}
          <span class="exp-copy">
            <strong style="${styleAttr(styleOf(item, "role"))}">${escapeHtml(item.role)}</strong>
            <em style="${styleAttr(styleOf(item, "org"))}">${escapeHtml(item.org)}</em>
            <span class="mono" style="${styleAttr(styleOf(item, "dates"))}">${escapeHtml(item.dates)}</span>
          </span>
        </span>
        <span class="card-photo">${photoHtml}</span>
        ${blurbHtml}
        <span class="chips">${chipsHtml}</span>
      `;
    } else {
      button.innerHTML = `
        ${logoBlock(item)}
        <span class="exp-copy">
          <strong style="${styleAttr(styleOf(item, "role"))}">${escapeHtml(item.role)}</strong>
          <em style="${styleAttr(styleOf(item, "org"))}">${escapeHtml(item.org)}</em>
          <span class="mono" style="${styleAttr(styleOf(item, "dates"))}">${escapeHtml(item.dates)}</span>
          ${blurbHtml}
          <span class="chips">${chipsHtml}</span>
        </span>
      `;
    }
    button.addEventListener("click", () => openSheet(button, mode, detailSheet(item)));
    root.appendChild(button);
  });
}

function detailSheet(item) {
  const photo = imgTag(item.image, "", 'class="sheet-photo"');
  const href = safeUrl(item.href);
  const link = href ? `<a class="btn glass" href="${escapeHtml(href)}" target="_blank" rel="noreferrer">Open</a>` : "";
  return `
    <div class="row"><span class="mono">${escapeHtml(item.org)}</span><button class="close glass" type="button" data-close>Close</button></div>
    <div class="detail-head">${logoBlock(item)}<div><h3 style="${styleAttr(styleOf(item, "role"))}">${escapeHtml(item.role)}</h3><p class="mono" style="${styleAttr(styleOf(item, "dates"))}">${escapeHtml(item.dates)}</p></div></div>
    ${photo}
    <p class="copy" style="${styleAttr(styleOf(item, "text"))}">${escapeHtml(item.text)}</p>
    <ul class="bullets">${(item.bullets || []).map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>
    <div class="chips">${(item.chips || []).map((chip) => `<span class="chip">${escapeHtml(chip)}</span>`).join("")}</div>
    <div class="hero-actions" style="margin-top:18px">${link}</div>
  `;
}

function fillStack(stack) {
  const root = document.getElementById("stack-list");
  root.innerHTML = "";
  stack.forEach((group) => {
    const row = document.createElement("div");
    row.className = "stack-row glass reveal";
    row.innerHTML = `<h3 style="${styleAttr(styleOf(group, "label"))}">${escapeHtml(group.label)}</h3><ul>${(group.items || []).map((item) => {
      const iconImg = imgTag(item.icon, "");
      return `<li><span class="chip">${iconImg}${escapeHtml(item.name)}</span></li>`;
    }).join("")}</ul>`;
    root.appendChild(row);
  });
}

function fillCerts(certs) {
  const root = document.getElementById("cert-flow");
  root.innerHTML = "";
  certs.forEach((cert) => {
    const thumb = imgTag(cert.src, cert.label);
    if (!thumb) return;
    const full = imgTag(cert.src, cert.label, 'style="width:100%;border-radius:28px;margin-top:14px"');
    const button = document.createElement("button");
    button.type = "button";
    button.className = "cert glass";
    button.innerHTML = thumb + `<span style="${styleAttr(styleOf(cert, "label"))}">${escapeHtml(cert.label)}</span>`;
    button.addEventListener("click", () => openSheet(button, "iris", `
      <div class="row"><span class="mono">${escapeHtml(cert.label)}</span><button class="close glass" type="button" data-close>Close</button></div>
      ${full}
    `));
    root.appendChild(button);
  });
  let drag = null;
  root.addEventListener("pointerdown", (event) => {
    drag = { x: event.clientX, left: root.scrollLeft };
  });
  root.addEventListener("pointermove", (event) => {
    if (!drag) return;
    root.scrollLeft = drag.left - (event.clientX - drag.x);
  });
  window.addEventListener("pointerup", () => { drag = null; });
}

const sheet = document.getElementById("sheet");

function openSheet(from, mode, html) {
  const rect = from.getBoundingClientRect();
  const ox = rect.left + rect.width / 2;
  const oy = rect.top + rect.height / 2;
  const portrait = document.getElementById("portrait");
  portrait.style.transformOrigin = ox + "px " + oy + "px";
  document.body.classList.add("locked", "zoomed");
  sheet.className = "open " + mode;
  sheet.setAttribute("aria-hidden", "false");
  sheet.innerHTML = `<div class="panel glass">${html}</div>`;
  const panel = sheet.querySelector(".panel");
  const dest = panel.getBoundingClientRect();
  const dx = ox - (dest.left + dest.width / 2);
  const dy = oy - (dest.top + dest.height / 2);
  const sx = Math.max(0.18, Math.min(0.85, rect.width / dest.width));
  const sy = Math.max(0.18, Math.min(0.85, rect.height / dest.height));
  panel.animate(
    [
      { transform: "translate(" + dx + "px, " + dy + "px) scale(" + sx + ", " + sy + ")", opacity: 0.55 },
      { transform: "none", opacity: 1 },
    ],
    { duration: 820, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" }
  );
  sheet.querySelector("[data-close]").addEventListener("click", closeSheet);
  sheet.addEventListener("click", onBackdrop);
  hydrateCloudImages(sheet);
  refreshGlass(sheet);
}

function onBackdrop(event) {
  if (event.target === sheet) closeSheet();
}

function closeSheet() {
  sheet.className = "";
  sheet.setAttribute("aria-hidden", "true");
  sheet.innerHTML = "";
  document.body.classList.remove("locked", "zoomed");
  sheet.removeEventListener("click", onBackdrop);
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeSheet();
});

function setupNav() {
  const menu = document.getElementById("menu");
  const panel = document.getElementById("mobile-nav");
  menu.addEventListener("click", () => {
    const open = panel.hasAttribute("hidden");
    panel.toggleAttribute("hidden", !open);
    menu.setAttribute("aria-expanded", String(open));
    if (open) refreshGlass(panel);
  });
  panel.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      panel.setAttribute("hidden", "");
      menu.setAttribute("aria-expanded", "false");
    });
  });
}

function setupHeroWindow() {
  startHeroCode(document.getElementById("hero-code"));
}

function setupPlay(tableball) {
  const frame = document.getElementById("play-frame");
  const toggle = document.getElementById("play-toggle");
  const game = startTableball(document.getElementById("tableball"), tableball);
  const desktop = window.matchMedia("(min-width: 768px)");
  const sync = () => {
    if (desktop.matches) {
      frame.classList.add("on");
      game.play();
    } else if (!frame.classList.contains("on")) {
      game.stop();
    }
  };
  toggle.addEventListener("click", () => {
    const open = !frame.classList.contains("on");
    frame.classList.toggle("on", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Hide" : "Play";
    if (open) game.play();
    else game.stop();
  });
  desktop.addEventListener("change", sync);
  sync();
}

function applyCopy(site) {
  const copy = site.copy || {};
  const type = site.type || {};
  const set = (id, text, style) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = text;
    applyStyle(el, style);
  };
  set("work-kicker", copy.workKicker || "Personal", type.workKicker);
  set("work-heading", copy.work || "Selected work", type.work);
  set("experience-heading", copy.experience || "Experience", type.experience);
  set("stack-heading", copy.stack || "Stack", type.stack);
  set("research-heading", copy.research || "Research", type.research);
  set("certs-heading", copy.certs || "Certificates", type.certs);
  set("play-heading", copy.play || "Tableball", type.play);
}

function applyProfile(profile) {
  document.title = profile.name;
  document.querySelectorAll(".brand").forEach((el) => {
    el.textContent = profile.name;
    applyStyle(el, styleOf(profile, "name"));
  });
  document.getElementById("hero-kicker").textContent = profile.kicker;
  applyStyle(document.getElementById("hero-kicker"), styleOf(profile, "kicker"));
  applyStyle(document.querySelector(".kicker"), styleOf(profile, "kicker"));
  document.getElementById("hero-name").textContent = profile.name;
  applyStyle(document.getElementById("hero-name"), styleOf(profile, "name"));
  document.getElementById("hero-lede").textContent = profile.lede;
  applyStyle(document.getElementById("hero-lede"), styleOf(profile, "lede"));
  const cvHref = safeUrl(profile.cv) || "media/cv.pdf";
  document.getElementById("hero-cv").href = cvHref;
  document.querySelector(".top .cv").href = cvHref;
  document.querySelector('#mobile-nav a[download]').href = cvHref;
  const mail = document.querySelector(".foot a");
  mail.href = "mailto:" + profile.email;
  mail.textContent = profile.email;
  const copy = document.querySelector(".copyr");
  if (copy) copy.textContent = "© 2026 · " + (profile.site || "").replace(/^https?:\/\//, "");
}

function applySectionOrder(site) {
  const main = document.querySelector("main");
  const footer = main ? main.querySelector("footer.foot") : null;
  const order = normalizeSectionOrder(site && site.sectionOrder);
  if (main) {
    order.forEach((id) => {
      const section = document.getElementById(id);
      if (section && section.parentElement === main) {
        if (footer) main.insertBefore(section, footer);
        else main.appendChild(section);
      }
    });
  }

  const desktopNav = document.querySelector(".nav-links");
  if (desktopNav) {
    desktopNav.innerHTML = "";
    order.slice(0, 3).forEach((id) => {
      const meta = sectionMetaById(id);
      if (!meta) return;
      const a = document.createElement("a");
      a.href = meta.navHref;
      a.textContent = meta.shortLabel || sectionDisplayLabel(id, site && site.copy);
      desktopNav.appendChild(a);
    });
  }

  const mobileNav = document.getElementById("mobile-nav");
  if (mobileNav) {
    const cvLink = mobileNav.querySelector("a[download]");
    mobileNav.querySelectorAll("a:not([download])").forEach((el) => el.remove());
    order.forEach((id) => {
      const meta = sectionMetaById(id);
      if (!meta) return;
      const a = document.createElement("a");
      a.href = meta.navHref;
      a.textContent = sectionDisplayLabel(id, site && site.copy);
      if (cvLink) mobileNav.insertBefore(a, cvLink);
      else mobileNav.appendChild(a);
    });
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function dismissLoader(game) {
  const loader = document.getElementById("loader");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.body.classList.remove("loading");
  if (reduce) {
    document.body.classList.add("entered");
    if (loader) {
      loader.setAttribute("aria-busy", "false");
      loader.remove();
    }
  } else {
    document.body.classList.add("revealing");
    if (loader) {
      loader.setAttribute("aria-busy", "false");
      loader.classList.add("out");
    }
    await wait(1100);
    document.body.classList.remove("revealing");
    document.body.classList.add("entered");
    await wait(900);
    if (loader) loader.remove();
  }
  if (game) game.stop();
  refreshGlass(document.body);
}

async function boot() {
  const bootState = window.__portfolioBoot || {};
  const loaderGame = bootState.game;
  const portraitReady = bootState.whenReady ? bootState.whenReady() : Promise.resolve();
  mountGlass(document.body);

  try {
    const firebase = await import("./firebase.js");
    hydrateCloudImages = firebase.hydrateCloudImages;
    isCloudMedia = firebase.isCloudMedia;
    loadSiteWithFallback = firebase.loadSiteWithFallback;
  } catch (error) {}

  const { data: site } = await loadSiteWithFallback();
  applySectionOrder(site);
  applyProfile(site.profile);
  applyCopy(site);
  const loaderName = document.getElementById("loader-name");
  if (loaderName && site.profile && site.profile.name) loaderName.textContent = site.profile.name;
  socials(document.getElementById("hero-socials"), site.profile);
  socials(document.getElementById("foot-socials"), site.profile);
  fillWork(site.work || []);
  fillCards("exp-grid", site.experience || [], "rise");
  fillCards("research-list", site.research || [], "expand");
  fillStack(site.stack || []);
  fillCerts(site.certs || []);
  hydrateCloudImages(document.body);
  setupNav();
  setupHeroWindow();
  const tableball = site.tableball || { line1: "AS I BUILD", line2: "I CREATE" };
  if (loaderGame) loaderGame.setLines(tableball);
  setupPlay(tableball);
  refreshGlass(document.body);

  await Promise.race([portraitReady, wait(20000)]);
  await dismissLoader(loaderGame);
}

boot();
