import { mountGlass, refreshGlass } from "./glass.js?v=onerim";

const login = document.getElementById("login");
const editor = document.getElementById("editor");
const logout = document.getElementById("logout");
const panels = document.getElementById("panels");
const loginStatus = document.getElementById("login-status");
const saveStatus = document.getElementById("save-status");

let site = null;

function field(label, value, onInput, type = "text") {
  const wrap = document.createElement("label");
  wrap.textContent = label;
  const input = document.createElement(type === "textarea" ? "textarea" : "input");
  if (type !== "textarea") input.type = type;
  input.value = value ?? "";
  input.addEventListener("input", () => onInput(input.value));
  wrap.appendChild(input);
  return wrap;
}

function ensureStyle(owner, key) {
  if (!owner.styles) owner.styles = {};
  if (!owner.styles[key]) owner.styles[key] = { size: "", align: "" };
  return owner.styles[key];
}

function styledText(label, owner, key, multiline = true) {
  const wrap = document.createElement("div");
  wrap.className = "styled-text";
  wrap.appendChild(field(label, owner[key], (value) => { owner[key] = value; }, multiline ? "textarea" : "textarea"));
  const style = ensureStyle(owner, key);
  const row = document.createElement("div");
  row.className = "type-row";
  row.append(
    field("Size", style.size, (value) => { style.size = value; }, "number"),
    alignField(style),
  );
  wrap.appendChild(row);
  return wrap;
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
  select.addEventListener("change", () => { style.align = select.value; });
  wrap.appendChild(select);
  return wrap;
}

function styledCopy(label, copy, type, key) {
  if (!type[key]) type[key] = { size: "", align: "" };
  const owner = {
    get text() { return copy[key]; },
    set text(value) { copy[key] = value; },
    styles: { text: type[key] },
  };
  const wrap = styledText(label, owner, "text");
  wrap.querySelector("textarea").addEventListener("input", (event) => { copy[key] = event.target.value; });
  return wrap;
}

function linesField(label, value, onInput) {
  return field(label, (value || []).join("\n"), (text) => onInput(text.split("\n").map((line) => line.trim()).filter(Boolean)), "textarea");
}

function imageField(label, value, onPath) {
  const wrap = document.createElement("div");
  wrap.className = "fields";
  wrap.appendChild(field(label, value, onPath));
  const preview = document.createElement("img");
  preview.className = "preview";
  preview.alt = "";
  preview.hidden = !value;
  if (value) preview.src = value;
  const file = document.createElement("input");
  file.type = "file";
  file.accept = "image/*";
  file.addEventListener("change", async () => {
    const chosen = file.files && file.files[0];
    if (!chosen) return;
    const data = await readFile(chosen);
    const response = await fetch("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Requested-With": "fetch" },
      body: JSON.stringify({ name: chosen.name, data }),
    });
    if (!response.ok) {
      saveStatus.textContent = "Upload failed.";
      return;
    }
    const result = await response.json();
    onPath(result.path);
    preview.src = result.path;
    preview.hidden = false;
    const pathInput = wrap.querySelector("input[type='text'], input:not([type])");
    if (pathInput) pathInput.value = result.path;
  });
  wrap.append(file, preview);
  return wrap;
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function block(title) {
  const section = document.createElement("section");
  section.className = "panel-block glass";
  const heading = document.createElement("h2");
  heading.textContent = title;
  section.appendChild(heading);
  return section;
}

function addButton(label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn glass";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function removeButton(onClick) {
  return addButton("Remove", onClick);
}

function render() {
  panels.innerHTML = "";

  const profile = block("Profile and links");
  const profileFields = document.createElement("div");
  profileFields.className = "fields two";
  [
    ["Email", "email"],
    ["LinkedIn", "linkedin"],
    ["GitHub", "github"],
    ["Site", "site"],
    ["Resume path", "cv"],
    ["WhatsApp", "whatsapp"],
  ].forEach(([label, key]) => {
    profileFields.appendChild(field(label, site.profile[key], (value) => { site.profile[key] = value; }));
  });
  profile.appendChild(styledText("Name", site.profile, "name"));
  profile.appendChild(styledText("Kicker", site.profile, "kicker"));
  profile.appendChild(styledText("Lede", site.profile, "lede"));
  profile.appendChild(profileFields);
  panels.appendChild(profile);

  if (!site.copy) site.copy = {};
  if (!site.type) site.type = {};
  const headings = block("Section headings");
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
    headings.appendChild(styledCopy(label, site.copy, site.type, key));
  });
  panels.appendChild(headings);

  const work = block("Selected work");
  site.work.forEach((project, index) => {
    const item = document.createElement("div");
    item.className = "item-card";
    const head = document.createElement("div");
    head.className = "item-head";
    const title = document.createElement("h3");
    title.textContent = project.title || "Untitled";
    const toggle = document.createElement("label");
    toggle.className = "toggle";
    toggle.innerHTML = "<span>Visible</span>";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = project.visible !== false;
    box.addEventListener("change", () => { project.visible = box.checked; });
    toggle.appendChild(box);
    head.append(title, toggle);
    item.append(
      head,
      styledText("Title", project, "title"),
      styledText("Summary", project, "text"),
      styledText("Body", project, "body"),
      linesField("Chips, one per line", project.chips, (value) => { project.chips = value; }),
      field("Live URL", project.href, (value) => { project.href = value; }),
      field("GitHub URL", project.github, (value) => { project.github = value; }),
      imageField("Screenshot", project.shot, (value) => { project.shot = value; }),
      field("Line drawing key", project.mark, (value) => { project.mark = value; }),
      removeButton(() => { site.work.splice(index, 1); render(); }),
    );
    work.appendChild(item);
  });
  work.appendChild(addButton("Add project", () => {
    site.work.push({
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
    });
    render();
  }));
  panels.appendChild(work);

  panels.appendChild(cardList("Experience", site.experience, "Add role"));
  panels.appendChild(cardList("Research", site.research, "Add research"));

  const stack = block("Stack");
  site.stack.forEach((group, groupIndex) => {
    const item = document.createElement("div");
    item.className = "item-card";
    item.appendChild(styledText("Group", group, "label"));
    group.items.forEach((entry, itemIndex) => {
      const row = document.createElement("div");
      row.className = "fields two";
      row.append(
        styledText("Name", entry, "name", false),
        field("Icon URL", entry.icon, (value) => { entry.icon = value; }),
        removeButton(() => { group.items.splice(itemIndex, 1); render(); }),
      );
      item.appendChild(row);
    });
    item.append(
      addButton("Add tool", () => { group.items.push({ name: "", icon: "" }); render(); }),
      removeButton(() => { site.stack.splice(groupIndex, 1); render(); }),
    );
    stack.appendChild(item);
  });
  stack.appendChild(addButton("Add group", () => {
    site.stack.push({ label: "", items: [] });
    render();
  }));
  panels.appendChild(stack);

  const certs = block("Certificates");
  site.certs.forEach((cert, index) => {
    const item = document.createElement("div");
    item.className = "item-card";
    item.append(
      styledText("Label", cert, "label"),
      imageField("Page image", cert.src, (value) => { cert.src = value; }),
      removeButton(() => { site.certs.splice(index, 1); render(); }),
    );
    certs.appendChild(item);
  });
  certs.appendChild(addButton("Add certificate", () => {
    site.certs.push({ src: "", label: "" });
    render();
  }));
  panels.appendChild(certs);

  const tableball = block("Tableball");
  const tableFields = document.createElement("div");
  tableFields.className = "fields two";
  tableFields.append(
    field("Line 1", site.tableball.line1, (value) => { site.tableball.line1 = value; }, "textarea"),
    field("Line 2", site.tableball.line2, (value) => { site.tableball.line2 = value; }, "textarea"),
    field("Line 1 size", site.tableball.size1, (value) => { site.tableball.size1 = value; }, "number"),
    field("Line 2 size", site.tableball.size2, (value) => { site.tableball.size2 = value; }, "number"),
  );
  tableball.appendChild(tableFields);
  panels.appendChild(tableball);

  refreshGlass(document.body);
}

function cardList(title, rows, addLabel) {
  const section = block(title);
  rows.forEach((item, index) => {
    const card = document.createElement("div");
    card.className = "item-card";
    card.append(
      styledText("Role", item, "role"),
      styledText("Organisation", item, "org"),
      styledText("Dates", item, "dates"),
      styledText("Summary", item, "text"),
      linesField("Chips, one per line", item.chips, (value) => { item.chips = value; }),
      linesField("Bullets, one per line", item.bullets, (value) => { item.bullets = value; }),
      imageField("Logo", item.logo, (value) => { item.logo = value; }),
      field("Mark", item.mark, (value) => { item.mark = value; }),
      field("LinkedIn or post URL", item.href, (value) => { item.href = value; }),
      imageField("Photo", item.image, (value) => { item.image = value; }),
      removeButton(() => { rows.splice(index, 1); render(); }),
    );
    section.appendChild(card);
  });
  section.appendChild(addButton(addLabel, () => {
    rows.push({
      id: title.toLowerCase() + "-" + Date.now(),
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
    });
    render();
  }));
  return section;
}

async function loadEditor() {
  const response = await fetch("/api/site", { cache: "no-store" });
  site = await response.json();
  login.hidden = true;
  editor.hidden = false;
  logout.hidden = false;
  render();
}

let needsSetup = false;

function syncAuthForm(state) {
  needsSetup = Boolean(state.needsSetup);
  const heading = login.querySelector("h1");
  const button = login.querySelector("button[type='submit']");
  const input = document.getElementById("password");
  if (needsSetup) {
    if (heading) heading.textContent = "Set admin password";
    if (button) button.textContent = "Set password";
    if (input) {
      input.minLength = 8;
      input.autocomplete = "new-password";
    }
    loginStatus.textContent = "ADMIN_PASSWORD is not set yet. Choose a temporary password (8+ chars) or set ADMIN_PASSWORD in Google Cloud environment variables.";
  } else {
    if (heading) heading.textContent = "Sign in";
    if (button) button.textContent = "Enter";
    if (input) {
      input.removeAttribute("minlength");
      input.autocomplete = "current-password";
    }
  }
}

document.getElementById("login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  loginStatus.textContent = "";
  const endpoint = needsSetup ? "/api/setup" : "/api/login";
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Requested-With": "fetch" },
    body: JSON.stringify({ password: document.getElementById("password").value }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    loginStatus.textContent = err.error || (needsSetup ? "Could not set password." : "Wrong password.");
    return;
  }
  needsSetup = false;
  await loadEditor();
});

document.getElementById("save").addEventListener("click", async () => {
  saveStatus.textContent = "Saving…";
  const response = await fetch("/api/site", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Requested-With": "fetch" },
    body: JSON.stringify(site),
  });
  saveStatus.textContent = response.ok ? "Saved. Reload the live site to see it." : "Save failed.";
});

logout.addEventListener("click", async () => {
  await fetch("/api/logout", { method: "POST", headers: { "X-Requested-With": "fetch" } });
  location.reload();
});

const session = await fetch("/api/session", { cache: "no-store" });
const state = await session.json();
if (state.ok) await loadEditor();
else syncAuthForm(state);
mountGlass(document.body);
