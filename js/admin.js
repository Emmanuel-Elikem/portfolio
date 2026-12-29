import { mountGlass, refreshGlass } from "./glass.js?v=onerim";
import {
  isCloudMedia,
  loadSiteWithFallback,
  logOut,
  onAuthChange,
  resolveCloudMedia,
  saveLiveSite,
  signInWithGoogle,
  uploadWebpMedia,
} from "./firebase.js";
import {
  moveItemStep,
  moveSection,
  normalizeSectionOrder,
  sectionDisplayLabel,
  sectionMetaById,
} from "./site-order.js";

const login = document.getElementById("login");
const editor = document.getElementById("editor");
const logout = document.getElementById("logout");
const panels = document.getElementById("panels");
const loginStatus = document.getElementById("login-status");
const saveStatus = document.getElementById("save-status");
const dockStatusText = document.getElementById("dock-status-text");
const dirtyDot = document.getElementById("dirty-dot");
const activeSectionTitle = document.getElementById("active-section-title");
const sidebarNav = document.getElementById("sidebar-nav");
const drawerNav = document.getElementById("drawer-nav");
const drawer = document.getElementById("admin-drawer");
const menuBtn = document.getElementById("admin-menu");
const drawerCloseBtn = document.getElementById("drawer-close");
const mobileSectionTrigger = document.getElementById("mobile-section-trigger");
const headerSaveBtn = document.getElementById("header-save");
const barSaveBtn = document.getElementById("save");
const dockSaveBtn = document.getElementById("dock-save");

let site = null;
let activeTab = "order";
let isDirty = false;
let isSaving = false;
const expandedCards = new Set();
const cardIdentityMap = new WeakMap();
let nextCardUid = 1;

const ADMIN_TABS = [
  { id: "order", label: "Layout & Order", desc: "Arrange which sections appear first on your live portfolio." },
  { id: "profile", label: "Profile & Hero", desc: "Update your name, intro, links, Resume path, and WhatsApp." },
  { id: "headings", label: "Headings", desc: "Customize section titles and optional typography overrides." },
  { id: "work", label: "Selected work", desc: "Manage projects, screenshots, visibility, and card order." },
  { id: "experience", label: "Experience", desc: "Edit roles, timelines, logos, and event photos." },
  { id: "research", label: "Research", desc: "Add papers, research photos (WebP), tags, and publication links." },
  { id: "stack", label: "Stack", desc: "Organize skill groups and individual tools." },
  { id: "certs", label: "Certificates", desc: "Manage certificate images and labels." },
  { id: "tableball", label: "Tableball & Backup", desc: "Edit Tableball text or export/import a JSON backup." },
];

function setStatus(message, { dirty = isDirty } = {}) {
  isDirty = dirty;
  if (saveStatus) saveStatus.textContent = message;
  if (dockStatusText) {
    dockStatusText.textContent = dirty
      ? "Unsaved changes"
      : "Synced to cloud";
  }
  if (dirtyDot) dirtyDot.classList.toggle("dirty", dirty);
  [headerSaveBtn, barSaveBtn, dockSaveBtn].forEach((btn) => {
    if (!btn) return;
    btn.classList.toggle("is-dirty", dirty);
    btn.disabled = isSaving;
  });
}

function markDirty(message = "Unsaved changes. Tap Save to cloud to publish.") {
  setStatus(message, { dirty: true });
}

function tabCount(tabId) {
  if (!site) return "";
  if (tabId === "order") return String(normalizeSectionOrder(site.sectionOrder).length);
  if (tabId === "work") return String((site.work || []).length);
  if (tabId === "experience") return String((site.experience || []).length);
  if (tabId === "research") return String((site.research || []).length);
  if (tabId === "stack") return String((site.stack || []).length);
  if (tabId === "certs") return String((site.certs || []).length);
  return "";
}

function renderNav() {
  const currentTab = ADMIN_TABS.find((t) => t.id === activeTab) || ADMIN_TABS[0];
  if (activeSectionTitle) activeSectionTitle.textContent = currentTab.label;

  const buildButtons = (container, closeOnClick) => {
    if (!container) return;
    container.innerHTML = "";
    ADMIN_TABS.forEach((tab) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nav-item" + (tab.id === activeTab ? " active" : "");
      btn.setAttribute("aria-current", tab.id === activeTab ? "page" : "false");
      const name = document.createElement("span");
      name.textContent = tab.label;
      const count = tabCount(tab.id);
      btn.appendChild(name);
      if (count) {
        const badge = document.createElement("span");
        badge.className = "nav-item-count";
        badge.textContent = count;
        btn.appendChild(badge);
      }
      btn.addEventListener("click", () => {
        activeTab = tab.id;
        if (closeOnClick) setDrawerOpen(false);
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      container.appendChild(btn);
    });
  };

  buildButtons(sidebarNav, false);
  buildButtons(drawerNav, true);
}

function setDrawerOpen(open) {
  if (!drawer || !menuBtn) return;
  drawer.hidden = !open;
  menuBtn.setAttribute("aria-expanded", String(open));
  if (mobileSectionTrigger) mobileSectionTrigger.setAttribute("aria-expanded", String(open));
  if (open) refreshGlass(drawer);
}

function field(label, value, onInput, type = "text") {
  const wrap = document.createElement("label");
  wrap.textContent = label;
  const input = document.createElement(type === "textarea" ? "textarea" : "input");
  if (type !== "textarea") input.type = type;
  input.value = value ?? "";
  input.addEventListener("input", () => {
    onInput(input.value);
    markDirty();
  });
  wrap.appendChild(input);
  return wrap;
}

function ensureStyle(owner, key) {
  if (!owner.styles) owner.styles = {};
  if (!owner.styles[key]) owner.styles[key] = { size: "", align: "" };
  return owner.styles[key];
}

function alignField(style) {
  const wrap = document.createElement("label");
  wrap.textContent = "Align";
  const select = document.createElement("select");
  [["", "Default"], ["left", "Left"], ["center", "Center"], ["right", "Right"]].forEach(([value, text]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    if ((style.align || "") === value) option.selected = true;
    select.appendChild(option);
  });
  select.addEventListener("change", () => {
    style.align = select.value;
    markDirty();
  });
  wrap.appendChild(select);
  return wrap;
}

function styledText(label, owner, key, { multiline = false, includeStyle = true } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "styled-text";
  wrap.appendChild(
    field(label, owner[key], (value) => {
      owner[key] = value;
    }, multiline ? "textarea" : "text")
  );
  if (includeStyle) {
    const style = ensureStyle(owner, key);
    const details = document.createElement("details");
    details.className = "type-accordion";
    const summary = document.createElement("summary");
    summary.textContent = "Size & alignment";
    const row = document.createElement("div");
    row.className = "type-row";
    row.append(
      field("Size (px)", style.size, (value) => { style.size = value; }, "number"),
      alignField(style)
    );
    details.append(summary, row);
    wrap.appendChild(details);
  }
  return wrap;
}

function styledCopy(label, copy, type, key) {
  if (!type[key]) type[key] = { size: "", align: "" };
  const owner = {
    get text() { return copy[key]; },
    set text(value) { copy[key] = value; },
    styles: { text: type[key] },
  };
  return styledText(label, owner, "text", { multiline: false, includeStyle: true });
}

function linesField(label, value, onInput) {
  return field(
    label,
    (value || []).join("\n"),
    (text) => onInput(text.split("\n").map((line) => line.trim()).filter(Boolean)),
    "textarea"
  );
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function convertToWebpClient(dataUrl) {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const attempts = [
    { maxDim: 1400, quality: 0.8 },
    { maxDim: 1200, quality: 0.7 },
    { maxDim: 1000, quality: 0.6 },
    { maxDim: 800, quality: 0.5 },
  ];
  for (const { maxDim, quality } of attempts) {
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, width, height);
    const out = canvas.toDataURL("image/webp", quality);
    if (!out.startsWith("data:image/webp;base64,")) return null;
    if (out.length <= 550000) {
      const bytes = Math.round(((out.length - "data:image/webp;base64,".length) * 3) / 4);
      return { dataUrl: out, mimeType: "image/webp", width, height, bytes };
    }
  }
  return null;
}

async function convertToWebp(file) {
  const rawDataUrl = await readFile(file);
  try {
    const response = await fetch("/api/convert-webp", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Requested-With": "fetch" },
      body: JSON.stringify({ data: rawDataUrl }),
    });
    if (response.ok) {
      return await response.json();
    }
  } catch {
    // Fall back to client-side WebP conversion if server route is unavailable
  }
  const clientWebp = await convertToWebpClient(rawDataUrl);
  if (clientWebp) return clientWebp;
  throw new Error("Could not convert image to WebP. Please try a smaller photo.");
}

function hydrateThumb(imgEl, src) {
  const trimmed = String(src || "").trim();
  if (!trimmed) return;
  if (isCloudMedia(trimmed)) {
    resolveCloudMedia(trimmed).then((dataUrl) => {
      if (dataUrl && imgEl.isConnected) imgEl.src = dataUrl;
    }).catch(() => {});
  } else {
    imgEl.src = trimmed;
  }
}

function imageField(label, value, onPath) {
  const wrap = document.createElement("div");
  wrap.className = "image-field";

  const preview = document.createElement("img");
  preview.className = "preview";
  preview.alt = label;
  preview.hidden = !value;

  const setPreview = async (nextVal) => {
    const trimmed = String(nextVal || "").trim();
    if (!trimmed) {
      preview.hidden = true;
      preview.removeAttribute("src");
      return;
    }
    if (isCloudMedia(trimmed)) {
      try {
        const dataUrl = await resolveCloudMedia(trimmed);
        if (dataUrl) {
          preview.src = dataUrl;
          preview.hidden = false;
        }
      } catch {
        preview.hidden = true;
      }
    } else {
      preview.src = trimmed;
      preview.hidden = false;
    }
  };
  if (value) setPreview(value);

  const inputWrap = field(label + " (URL, media/... or uploaded)", value, (val) => {
    onPath(val);
    setPreview(val);
  });
  const pathInput = inputWrap.querySelector("input");

  const file = document.createElement("input");
  file.type = "file";
  file.accept = "image/*";
  file.hidden = true;

  const actions = document.createElement("div");
  actions.className = "image-actions";

  const uploadBtn = document.createElement("button");
  uploadBtn.type = "button";
  uploadBtn.className = "btn glass";
  uploadBtn.textContent = "Upload photo (WebP)";
  uploadBtn.addEventListener("click", () => file.click());

  const clearBtn = document.createElement("button");
  clearBtn.type = "button";
  clearBtn.className = "mini-btn danger";
  clearBtn.textContent = "Clear image";
  clearBtn.hidden = !value;
  clearBtn.addEventListener("click", () => {
    onPath("");
    if (pathInput) pathInput.value = "";
    setPreview("");
    clearBtn.hidden = true;
    markDirty();
  });

  if (pathInput) {
    pathInput.addEventListener("input", () => {
      clearBtn.hidden = !pathInput.value.trim();
    });
  }

  file.addEventListener("change", async () => {
    const chosen = file.files && file.files[0];
    if (!chosen) return;
    uploadBtn.disabled = true;
    uploadBtn.textContent = "Converting to WebP…";
    setStatus("Converting photo to WebP…", { dirty: isDirty });
    try {
      const webp = await convertToWebp(chosen);
      uploadBtn.textContent = "Saving to cloud…";
      setStatus("Uploading WebP to cloud…", { dirty: isDirty });
      const cloudRef = await uploadWebpMedia(chosen.name, webp);
      onPath(cloudRef);
      if (pathInput) pathInput.value = cloudRef;
      preview.src = webp.dataUrl;
      preview.hidden = false;
      clearBtn.hidden = false;
      const kb = Math.max(1, Math.round((webp.bytes || 0) / 1024));
      markDirty(`Uploaded as WebP (${kb} KB). Tap Save to cloud to publish.`);
    } catch (error) {
      let message = "Upload failed.";
      try {
        const parsed = JSON.parse(error.message);
        if (parsed && parsed.error) message = "Upload failed: " + parsed.error;
      } catch {
        if (error instanceof Error && error.message) message = error.message;
      }
      setStatus(message, { dirty: isDirty });
    } finally {
      uploadBtn.disabled = false;
      uploadBtn.textContent = "Upload photo (WebP)";
      file.value = "";
    }
  });

  actions.append(uploadBtn, clearBtn);
  wrap.append(preview, actions, file, inputWrap);
  return wrap;
}

function panelBlock(title, description, rightAction = null) {
  const section = document.createElement("section");
  section.className = "panel-block glass";
  const header = document.createElement("div");
  header.className = "panel-header";
  const left = document.createElement("div");
  const heading = document.createElement("h2");
  heading.textContent = title;
  left.appendChild(heading);
  if (description) {
    const desc = document.createElement("p");
    desc.className = "panel-desc";
    desc.textContent = description;
    left.appendChild(desc);
  }
  header.appendChild(left);
  if (rightAction) header.appendChild(rightAction);
  section.appendChild(header);
  return section;
}

function fieldGroup(title, ...children) {
  const group = document.createElement("div");
  group.className = "field-group";
  if (title) {
    const heading = document.createElement("p");
    heading.className = "group-title";
    heading.textContent = title;
    group.appendChild(heading);
  }
  group.append(...children);
  return group;
}

function addButton(label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn glass";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function miniButton(label, ariaLabel, onClick, { disabled = false, danger = false } = {}) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "mini-btn" + (danger ? " danger" : "");
  btn.textContent = label;
  btn.setAttribute("aria-label", ariaLabel);
  btn.disabled = disabled;
  btn.addEventListener("click", onClick);
  return btn;
}

function reorderButtons(labelBase, index, total, onMove) {
  return [
    miniButton("Top", `Move ${labelBase} to top`, () => onMove("top"), { disabled: index === 0 }),
    miniButton("↑", `Move ${labelBase} up`, () => onMove("up"), { disabled: index === 0 }),
    miniButton("↓", `Move ${labelBase} down`, () => onMove("down"), { disabled: index >= total - 1 }),
  ];
}

function cardKey(sectionKey, item) {
  if (item && typeof item === "object") {
    let uid = cardIdentityMap.get(item);
    if (!uid) {
      uid = nextCardUid++;
      cardIdentityMap.set(item, uid);
    }
    return `${sectionKey}:${uid}`;
  }
  return `${sectionKey}:${String(item)}`;
}

function collapsibleCard({
  sectionKey,
  item,
  index,
  total,
  title,
  subtitle = "",
  thumbSrc = "",
  thumbFallback = "",
  extraHeaderControls = [],
  onMove,
  onRemove,
  buildBody,
}) {
  const key = cardKey(sectionKey, item);
  const isOpen = expandedCards.has(key);

  const card = document.createElement("article");
  card.className = "item-card";

  const header = document.createElement("div");
  header.className = "item-card-header";

  const summary = document.createElement("div");
  summary.className = "item-summary";

  const thumb = document.createElement("div");
  thumb.className = "item-thumb";
  if (thumbSrc) {
    const img = document.createElement("img");
    img.alt = "";
    hydrateThumb(img, thumbSrc);
    thumb.appendChild(img);
  } else {
    thumb.textContent = thumbFallback || `#${index + 1}`;
  }

  const titleWrap = document.createElement("div");
  titleWrap.className = "item-title-wrap";
  const h3 = document.createElement("h3");
  h3.textContent = title || "Untitled";
  titleWrap.appendChild(h3);
  if (subtitle) {
    const sub = document.createElement("p");
    sub.className = "item-subtitle";
    sub.textContent = subtitle;
    titleWrap.appendChild(sub);
  }
  summary.append(thumb, titleWrap);

  const controls = document.createElement("div");
  controls.className = "item-controls";

  extraHeaderControls.forEach((ctrl) => controls.appendChild(ctrl));

  controls.append(
    ...reorderButtons(title || `item ${index + 1}`, index, total, (dir) => {
      onMove(dir);
    })
  );

  const toggleBtn = miniButton(
    isOpen ? "Done" : "Edit",
    `${isOpen ? "Collapse" : "Expand"} ${title || `item ${index + 1}`}`,
    () => {
      if (expandedCards.has(key)) expandedCards.delete(key);
      else expandedCards.add(key);
      render();
    }
  );
  toggleBtn.setAttribute("aria-expanded", String(isOpen));
  controls.appendChild(toggleBtn);

  if (onRemove) {
    controls.appendChild(
      miniButton("Remove", `Remove ${title || `item ${index + 1}`}`, () => {
        expandedCards.delete(key);
        onRemove();
      }, { danger: true })
    );
  }

  header.append(summary, controls);
  card.appendChild(header);

  if (isOpen) {
    const body = document.createElement("div");
    body.className = "item-body";
    buildBody(body);
    card.appendChild(body);
  }

  return card;
}

function renderOrderPanel() {
  site.sectionOrder = normalizeSectionOrder(site.sectionOrder);
  const resetBtn = miniButton("Reset order", "Reset sections to default order", () => {
    site.sectionOrder = normalizeSectionOrder(null);
    markDirty("Section order reset. Tap Save to cloud to publish.");
    render();
  });

  const block = panelBlock(
    "Layout & Section Order",
    "Arrange how sections appear below your Hero intro. Tap Top on Research (or any section) to move it straight to #1.",
    resetBtn
  );

  const list = document.createElement("div");
  list.className = "order-list";

  site.sectionOrder.forEach((sectionId, index) => {
    const meta = sectionMetaById(sectionId);
    const label = sectionDisplayLabel(sectionId, site.copy);
    const row = document.createElement("div");
    row.className = "order-row";

    const info = document.createElement("div");
    info.className = "order-info";

    const rank = document.createElement("span");
    rank.className = "order-rank";
    rank.textContent = `#${index + 1}`;

    const text = document.createElement("div");
    text.className = "order-meta";
    const strong = document.createElement("strong");
    strong.textContent = label;
    const sub = document.createElement("span");
    const count = tabCount(sectionId);
    sub.textContent = count ? `${count} entries · #${meta ? meta.id : sectionId}` : `#${meta ? meta.id : sectionId}`;
    text.append(strong, sub);
    info.append(rank, text);

    const actions = document.createElement("div");
    actions.className = "item-controls";
    actions.append(
      ...reorderButtons(label, index, site.sectionOrder.length, (dir) => {
        site.sectionOrder = moveSection(site.sectionOrder, sectionId, dir);
        markDirty(`Moved ${label}. Tap Save to cloud to publish.`);
        render();
      }),
      miniButton("Edit", `Open ${label} editor`, () => {
        activeTab = sectionId === "play" ? "tableball" : sectionId;
        render();
      })
    );

    row.append(info, actions);
    list.appendChild(row);
  });

  block.appendChild(list);
  return block;
}

function renderProfilePanel() {
  const block = panelBlock(
    "Profile & Hero",
    "This appears at the top of your portfolio, in the header, and in the footer links."
  );

  const linksGrid = document.createElement("div");
  linksGrid.className = "fields two";
  [
    ["Email", "email"],
    ["LinkedIn", "linkedin"],
    ["GitHub", "github"],
    ["Site", "site"],
    ["Resume path", "cv"],
    ["WhatsApp (international digits)", "whatsapp"],
  ].forEach(([label, key]) => {
    linksGrid.appendChild(field(label, site.profile[key], (value) => { site.profile[key] = value; }));
  });

  block.append(
    fieldGroup(
      "Hero copy",
      styledText("Name", site.profile, "name", { multiline: false }),
      styledText("Kicker", site.profile, "kicker", { multiline: false }),
      styledText("Lede", site.profile, "lede", { multiline: true })
    ),
    fieldGroup("Contact & links", linksGrid)
  );
  return block;
}

function renderHeadingsPanel() {
  if (!site.copy) site.copy = {};
  if (!site.type) site.type = {};
  const block = panelBlock(
    "Section headings",
    "Customize the headings shown above each section on your portfolio."
  );
  const grid = document.createElement("div");
  grid.className = "fields two";
  [
    ["Work kicker", "workKicker"],
    ["Work", "work"],
    ["Experience", "experience"],
    ["Stack", "stack"],
    ["Research", "research"],
    ["Certificates", "certs"],
    ["Tableball", "play"],
  ].forEach(([label, key]) => {
    if (site.copy[key] == null) site.copy[key] = "";
    grid.appendChild(styledCopy(label, site.copy, site.type, key));
  });
  block.appendChild(grid);
  return block;
}

function renderWorkPanel() {
  const addBtn = addButton("+ Add project", () => {
    const item = {
      id: "work-" + Date.now(),
      visible: true,
      title: "",
      text: "",
      body: "",
      chips: [],
      href: "",
      github: "",
      shot: "",
      mark: "grid",
    };
    site.work.unshift(item);
    expandedCards.add(cardKey("work", item));
    markDirty();
    render();
  });

  const block = panelBlock(
    "Selected work",
    "Reorder projects, toggle visibility, or upload screenshots (auto-converted to WebP).",
    addBtn
  );

  const stack = document.createElement("div");
  stack.className = "card-stack";

  site.work.forEach((project, index) => {
    const toggle = document.createElement("label");
    toggle.className = "toggle";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = project.visible !== false;
    box.addEventListener("change", () => {
      project.visible = box.checked;
      markDirty();
    });
    const span = document.createElement("span");
    span.textContent = "Visible";
    toggle.append(box, span);

    stack.appendChild(
      collapsibleCard({
        sectionKey: "work",
        item: project,
        index,
        total: site.work.length,
        title: project.title || "Untitled project",
        subtitle: project.visible === false ? "Hidden · " + (project.chips || []).join(", ") : (project.chips || []).join(", "),
        thumbSrc: project.shot,
        thumbFallback: project.mark || `#${index + 1}`,
        extraHeaderControls: [toggle],
        onMove: (dir) => {
          site.work = moveItemStep(site.work, index, dir);
          markDirty();
          render();
        },
        onRemove: () => {
          site.work.splice(index, 1);
          markDirty();
          render();
        },
        buildBody: (body) => {
          const links = document.createElement("div");
          links.className = "fields two";
          links.append(
            field("Live URL", project.href, (value) => { project.href = value; }),
            field("GitHub URL", project.github, (value) => { project.github = value; })
          );
          body.append(
            fieldGroup(
              "Project details",
              styledText("Title", project, "title", { multiline: false }),
              styledText("Summary", project, "text", { multiline: true }),
              styledText("Full story", project, "body", { multiline: true })
            ),
            fieldGroup(
              "Screenshot (WebP)",
              imageField("Screenshot", project.shot, (value) => { project.shot = value; })
            ),
            fieldGroup(
              "Links & tags",
              linesField("Chips, one per line", project.chips, (value) => { project.chips = value; }),
              links,
              field("Fallback line drawing key", project.mark, (value) => { project.mark = value; })
            )
          );
        },
      })
    );
  });

  block.appendChild(stack);
  return block;
}

function renderCardListPanel({ key, title, description, addLabel, imageLabel, rows }) {
  const addBtn = addButton("+ " + addLabel, () => {
    const item = {
      id: key + "-" + Date.now(),
      role: "",
      org: "",
      dates: "",
      text: "",
      chips: [],
      logo: "",
      mark: "",
      href: "",
      image: "",
      bullets: [],
    };
    rows.unshift(item);
    expandedCards.add(cardKey(key, item));
    markDirty();
    render();
  });

  const block = panelBlock(title, description, addBtn);
  const stack = document.createElement("div");
  stack.className = "card-stack";

  rows.forEach((item, index) => {
    stack.appendChild(
      collapsibleCard({
        sectionKey: key,
        item,
        index,
        total: rows.length,
        title: item.role || `Untitled ${title.toLowerCase()}`,
        subtitle: [item.org, item.dates].filter(Boolean).join(" · "),
        thumbSrc: item.image || item.logo,
        thumbFallback: item.mark || `#${index + 1}`,
        onMove: (dir) => {
          site[key] = moveItemStep(rows, index, dir);
          markDirty();
          render();
        },
        onRemove: () => {
          rows.splice(index, 1);
          markDirty();
          render();
        },
        buildBody: (body) => {
          const basicGrid = document.createElement("div");
          basicGrid.className = "fields two";
          basicGrid.append(
            styledText("Organisation / Forum", item, "org", { multiline: false }),
            styledText("Dates / Paper ID", item, "dates", { multiline: false })
          );

          const mediaGrid = document.createElement("div");
          mediaGrid.className = "fields two";
          mediaGrid.append(
            imageField(imageLabel, item.image, (value) => { item.image = value; }),
            imageField("Organisation logo (optional)", item.logo, (value) => { item.logo = value; })
          );

          const extraGrid = document.createElement("div");
          extraGrid.className = "fields two";
          extraGrid.append(
            field("Post / paper URL", item.href, (value) => { item.href = value; }),
            field("Short badge text (if no logo)", item.mark, (value) => { item.mark = value; })
          );

          body.append(
            fieldGroup(
              imageLabel,
              mediaGrid
            ),
            fieldGroup(
              "Details",
              styledText("Title / Role", item, "role", { multiline: false }),
              basicGrid,
              styledText("Summary", item, "text", { multiline: true }),
              linesField("Bullets, one per line", item.bullets, (value) => { item.bullets = value; })
            ),
            fieldGroup(
              "Tags & links",
              linesField("Chips, one per line", item.chips, (value) => { item.chips = value; }),
              extraGrid
            )
          );
        },
      })
    );
  });

  block.appendChild(stack);
  return block;
}

function renderStackPanel() {
  const addBtn = addButton("+ Add group", () => {
    const group = { id: "stack-" + Date.now(), label: "", items: [] };
    site.stack.push(group);
    expandedCards.add(cardKey("stack", group));
    markDirty();
    render();
  });

  const block = panelBlock(
    "Stack",
    "Reorder technology groups or individual tools inside each group.",
    addBtn
  );

  const stack = document.createElement("div");
  stack.className = "card-stack";

  site.stack.forEach((group, groupIndex) => {
    stack.appendChild(
      collapsibleCard({
        sectionKey: "stack",
        item: group,
        index: groupIndex,
        total: site.stack.length,
        title: group.label || "Untitled group",
        subtitle: `${(group.items || []).length} tools`,
        thumbFallback: `${(group.items || []).length}`,
        onMove: (dir) => {
          site.stack = moveItemStep(site.stack, groupIndex, dir);
          markDirty();
          render();
        },
        onRemove: () => {
          site.stack.splice(groupIndex, 1);
          markDirty();
          render();
        },
        buildBody: (body) => {
          body.appendChild(
            fieldGroup(
              "Group label",
              styledText("Group", group, "label", { multiline: false })
            )
          );

          const toolsGroup = fieldGroup("Tools");
          (group.items || []).forEach((entry, itemIndex) => {
            const row = document.createElement("div");
            row.className = "tool-row";

            const head = document.createElement("div");
            head.className = "tool-head";
            const label = document.createElement("span");
            label.className = "mono";
            label.textContent = entry.name || `Tool ${itemIndex + 1}`;
            const ctrls = document.createElement("div");
            ctrls.className = "item-controls";
            ctrls.append(
              ...reorderButtons(entry.name || `tool ${itemIndex + 1}`, itemIndex, group.items.length, (dir) => {
                group.items = moveItemStep(group.items, itemIndex, dir);
                markDirty();
                render();
              }),
              miniButton("Remove", `Remove ${entry.name || "tool"}`, () => {
                group.items.splice(itemIndex, 1);
                markDirty();
                render();
              }, { danger: true })
            );
            head.append(label, ctrls);

            const fields = document.createElement("div");
            fields.className = "fields two";
            fields.append(
              styledText("Tool name", entry, "name", { multiline: false }),
              field("Icon URL", entry.icon, (value) => { entry.icon = value; })
            );

            row.append(head, fields);
            toolsGroup.appendChild(row);
          });

          toolsGroup.appendChild(
            addButton("+ Add tool", () => {
              if (!Array.isArray(group.items)) group.items = [];
              group.items.push({ name: "", icon: "" });
              markDirty();
              render();
            })
          );
          body.appendChild(toolsGroup);
        },
      })
    );
  });

  block.appendChild(stack);
  return block;
}

function renderCertsPanel() {
  const addBtn = addButton("+ Add certificate", () => {
    const cert = { id: "cert-" + Date.now(), src: "", label: "" };
    site.certs.unshift(cert);
    expandedCards.add(cardKey("certs", cert));
    markDirty();
    render();
  });

  const block = panelBlock(
    "Certificates",
    "Reorder certificates or upload new certificate scans from your device (converted to WebP).",
    addBtn
  );

  const stack = document.createElement("div");
  stack.className = "card-stack";

  site.certs.forEach((cert, index) => {
    stack.appendChild(
      collapsibleCard({
        sectionKey: "certs",
        item: cert,
        index,
        total: site.certs.length,
        title: cert.label || `Certificate ${index + 1}`,
        subtitle: cert.src ? "Image attached" : "No image yet",
        thumbSrc: cert.src,
        thumbFallback: `#${index + 1}`,
        onMove: (dir) => {
          site.certs = moveItemStep(site.certs, index, dir);
          markDirty();
          render();
        },
        onRemove: () => {
          site.certs.splice(index, 1);
          markDirty();
          render();
        },
        buildBody: (body) => {
          body.append(
            fieldGroup(
              "Certificate details",
              styledText("Label", cert, "label", { multiline: false })
            ),
            fieldGroup(
              "Certificate image (WebP)",
              imageField("Certificate image", cert.src, (value) => { cert.src = value; })
            )
          );
        },
      })
    );
  });

  block.appendChild(stack);
  return block;
}

function renderTableballPanel() {
  const block = panelBlock(
    "Tableball & Backup",
    "Customize the two display lines in the interactive Tableball widget, or export/import a JSON backup."
  );

  const tableFields = document.createElement("div");
  tableFields.className = "fields two";
  tableFields.append(
    field("Line 1", site.tableball.line1, (value) => { site.tableball.line1 = value; }, "textarea"),
    field("Line 2", site.tableball.line2, (value) => { site.tableball.line2 = value; }, "textarea"),
    field("Line 1 size", site.tableball.size1, (value) => { site.tableball.size1 = value; }, "number"),
    field("Line 2 size", site.tableball.size2, (value) => { site.tableball.size2 = value; }, "number")
  );

  const backupActions = document.createElement("div");
  backupActions.className = "backup-actions";

  const exportBtn = addButton("Export JSON", () => {
    if (!site) return;
    const blob = new Blob([JSON.stringify(site, null, 2) + "\n"], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "portfolio-site-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  const importInput = document.createElement("input");
  importInput.type = "file";
  importInput.accept = "application/json";
  importInput.hidden = true;

  const importBtn = addButton("Import JSON", () => importInput.click());

  importInput.addEventListener("change", async () => {
    const file = importInput.files && importInput.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== "object" || !parsed.profile) {
        setStatus("Invalid site JSON file.", { dirty: isDirty });
        return;
      }
      normalizeSiteData(parsed);
      site = parsed;
      expandedCards.clear();
      markDirty("Imported JSON into editor. Tap Save to cloud to publish it.");
      render();
    } catch {
      setStatus("Could not parse JSON file.", { dirty: isDirty });
    } finally {
      importInput.value = "";
    }
  });

  backupActions.append(exportBtn, importBtn, importInput);

  block.append(
    fieldGroup("Tableball text", tableFields),
    fieldGroup("Backup & restore", backupActions)
  );
  return block;
}

function normalizeSiteData(data) {
  if (!data.profile) data.profile = {};
  if (!data.copy) data.copy = {};
  if (!data.type) data.type = {};
  if (!Array.isArray(data.proof)) data.proof = [];
  if (!Array.isArray(data.work)) data.work = [];
  if (!Array.isArray(data.experience)) data.experience = [];
  if (!Array.isArray(data.research)) data.research = [];
  if (!Array.isArray(data.stack)) data.stack = [];
  if (!Array.isArray(data.certs)) data.certs = [];
  if (!data.tableball) data.tableball = { line1: "AS I BUILD", line2: "I CREATE", size1: 8, size2: 6 };
  data.sectionOrder = normalizeSectionOrder(data.sectionOrder);
}

function render() {
  if (!site) return;
  renderNav();
  panels.innerHTML = "";

  let activePanel = null;
  if (activeTab === "order") activePanel = renderOrderPanel();
  else if (activeTab === "profile") activePanel = renderProfilePanel();
  else if (activeTab === "headings") activePanel = renderHeadingsPanel();
  else if (activeTab === "work") activePanel = renderWorkPanel();
  else if (activeTab === "experience") {
    activePanel = renderCardListPanel({
      key: "experience",
      title: "Experience",
      description: "Reorder roles and upload organisation logos or meetup/hackathon photos (auto-converted to WebP).",
      addLabel: "Add role",
      imageLabel: "Event or role photo (WebP)",
      rows: site.experience,
    });
  } else if (activeTab === "research") {
    activePanel = renderCardListPanel({
      key: "research",
      title: "Research",
      description: "Manage papers, upload Research images from your gallery or desktop (auto-converted to WebP), and reorder items.",
      addLabel: "Add research",
      imageLabel: "Research image (WebP)",
      rows: site.research,
    });
  } else if (activeTab === "stack") activePanel = renderStackPanel();
  else if (activeTab === "certs") activePanel = renderCertsPanel();
  else if (activeTab === "tableball") activePanel = renderTableballPanel();

  if (activePanel) panels.appendChild(activePanel);
  refreshGlass(document.body);
}

async function handleSave() {
  if (!site || isSaving) return;
  isSaving = true;
  setStatus("Saving to cloud…", { dirty: isDirty });
  try {
    await saveLiveSite(site);
    setStatus("Saved to cloud. Live site updated and protected from future deploys.", { dirty: false });
  } catch (error) {
    let message = "Save failed. Make sure you are signed in with the admin Google account.";
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.error) message = "Save failed: " + parsed.error;
    } catch {
      if (error instanceof Error && error.message) message = "Save failed: " + error.message;
    }
    setStatus(message, { dirty: isDirty });
  } finally {
    isSaving = false;
    setStatus(saveStatus.textContent, { dirty: isDirty });
  }
}

async function loadEditor() {
  setStatus("Loading live site data…", { dirty: false });
  const { source, data } = await loadSiteWithFallback();
  normalizeSiteData(data);
  site = data;
  expandedCards.clear();
  if (site.research.length > 0) expandedCards.add(cardKey("research", site.research[0]));
  if (site.work.length > 0) expandedCards.add(cardKey("work", site.work[0]));

  login.hidden = true;
  editor.hidden = false;
  logout.hidden = false;
  if (menuBtn) menuBtn.hidden = false;
  if (headerSaveBtn) headerSaveBtn.hidden = false;

  setStatus(
    source === "firestore"
      ? "Loaded from cloud database (overrides static deploys)."
      : "Loaded from static seed. Tap Save to cloud so future deploys never overwrite your edits.",
    { dirty: false }
  );
  render();
}

document.getElementById("google-signin").addEventListener("click", async () => {
  loginStatus.textContent = "Signing in…";
  try {
    await signInWithGoogle();
  } catch (error) {
    loginStatus.textContent = error instanceof Error ? error.message : "Sign-in failed.";
  }
});

[headerSaveBtn, barSaveBtn, dockSaveBtn].forEach((btn) => {
  if (btn) btn.addEventListener("click", handleSave);
});

if (menuBtn) {
  menuBtn.addEventListener("click", () => {
    setDrawerOpen(drawer.hidden);
  });
}

if (mobileSectionTrigger) {
  mobileSectionTrigger.addEventListener("click", () => {
    if (window.matchMedia("(max-width: 899px)").matches) {
      setDrawerOpen(drawer.hidden);
    }
  });
}

if (drawerCloseBtn) {
  drawerCloseBtn.addEventListener("click", () => setDrawerOpen(false));
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && drawer && !drawer.hidden) {
    setDrawerOpen(false);
  }
});

logout.addEventListener("click", async () => {
  await logOut();
  location.reload();
});

onAuthChange(async (user) => {
  if (user) {
    loginStatus.textContent = "";
    await loadEditor();
  } else {
    login.hidden = false;
    editor.hidden = true;
    logout.hidden = true;
    if (menuBtn) menuBtn.hidden = true;
    if (headerSaveBtn) headerSaveBtn.hidden = true;
    setDrawerOpen(false);
  }
});

mountGlass(document.body);
