import { startPortrait, portraitProgress, frameFit } from "./portrait.js?v=smooth4";
import { mountGlass, refreshGlass } from "./glass.js?v=hug2";

const WHATSAPP = "";

const projects = [
  {
    n: "01",
    title: "Kasa AI",
    meta: "First runner-up · 2026",
    text: "A hands-free Android voice overlay so blind and low-vision Ghanaians can use a phone by voice. Kasa is Twi for speak.",
    chips: ["Kotlin", "Jetpack Compose", "Gemini Live"],
    body: "Built with Hilt, an AccessibilityService, MediaProjection for screen understanding, and CameraX. Voice tools cover calling, opening apps including MoMo, WhatsApp actions, and describing what is on screen. Designed with disability co-design. Twi, Ga, and Ewe are on the roadmap.",
    mark: "voice",
  },
  {
    n: "02",
    title: "MediQ",
    meta: "Team lead · 2026",
    text: "An AI healthcare app for finding and booking specialist doctors in Ghana, including where connectivity is thin.",
    chips: ["Mobile", "SMS agent", "Offline-first"],
    body: "Specialist discovery, appointment booking, local languages (Twi, Ga, Hausa, Ewe), a one-tap SOS button, and a symptom checker for low-connectivity use. Qura, the health agent, answers over SMS through Africa's Talking so people without a smartphone still get guidance.",
    href: "https://vimeo.com/1171532252",
    link: "Watch the film",
    mark: "care",
  },
  {
    n: "03",
    title: "UCC SRC App",
    meta: "Official student app · 2026",
    text: "The university’s student app. It reached number one in Education on the Ghana App Store within 48 hours.",
    chips: ["iOS", "Android", "NK AI"],
    body: "Social feed, GPA planning, class reminders, hostel finder, SRC announcements, a concerns board, bookstore, timetables, library access, and NK AI, a campus assistant.",
    href: "https://uccsrcapp.com",
    link: "uccsrcapp.com",
    mark: "campus",
  },
  {
    n: "04",
    title: "Oyo Afrique",
    meta: "Hackathon winner · 2025",
    text: "An AI-assisted inventory system with demand forecasting, alerts, and spreadsheet import.",
    chips: ["React", "Tailwind", "PHP"],
    body: "SMS and email alerts, CSV import and export, and forecasting so a shop can see demand before the shelf is empty.",
    href: "https://github.com/Sector-Zero/oyo-hackathon-project",
    link: "Repository",
    mark: "grid",
  },
  {
    n: "05",
    title: "Memoarr",
    meta: "Event platform · 2025",
    text: "Scheduling, agendas, ticketing, and attendee insight for events.",
    chips: ["Next.js", "TypeScript", "MUI"],
    body: "An event platform with AI scheduling, agenda generation, attendee insights, ticketing, and SEO.",
    href: "https://memoarr.com",
    link: "memoarr.com",
    mark: "event",
  },
  {
    n: "06",
    title: "Sellzan",
    meta: "Social commerce · 2026",
    text: "Discover, share, and buy inside a social feed.",
    chips: ["Product", "Play Store"],
    body: "A social commerce app where products live in the feed rather than a separate catalogue.",
    href: "https://sellzan.site",
    link: "sellzan.site",
    mark: "shop",
  },
];

const path = [
  ["Lead Organizer, GDG UCC", "Sep 2026 — present", "Leading the chapter with six leads and a co-organizer. Planning the year’s programmes and building the team in the open."],
  ["Technical Lead, GDG UCC", "Aug 2025 — Aug 2026", "Hands-on workshops, mentoring in software engineering and AI, and hackathons with the other community leads."],
  ["Full-stack developer, TST IT Agency", "Jul 2025 — Feb 2026", "React, Next.js, and PHP products. REST APIs between the interface and the server."],
  ["Network engineer intern, Ghana Revenue Authority", "Mar 2025 — Apr 2025", "Routers, switches, and firewalls, with documentation for new deployments and a hand in keeping internal services up."],
  ["Software engineer intern, Headstarter Ghana", "Jan 2025 — Mar 2025", "A portfolio in React and Next.js, and a Node chatbot on OpenAI for live guidance."],
  ["Volunteer, SpaceX Ghana Meetup", "Sep 2026", "Helped run a builders’ meetup with Yash Gaitonde, alongside chapter lead Yaw Antwi Owusu."],
];

const papers = [
  ["Urban planning, with AI", "China–Africa Urban Development Forum · Dec 2026", "Co-authored and presented “An Artificial Intelligence-Driven Urban Planning Decision Support Framework for Ghana” (SR1-02) at UCC. A six-step open-data path for Cape Coast: land cover, growth to 2035, suitability, and scenario scores a planner can actually use."],
  ["Smarter waste routes", "Routledge chapter · forthcoming Dec 2026", "“Optimizing Urban Waste Collection via Hybrid AI Models.” A Bi-LSTM with attention forecasts bin levels at 95.4% accuracy for Waste-to-Wallet. Next step is camera classification of organic and plastic waste."],
];

const awards = [
  "First runner-up · SpaceX Hackathon 2026",
  "Winner · Oyo Afrique Hackathon 2025",
  "Winner · National STEMPLAST 2023",
  "Presenter · China–Africa Urban Forum 2026",
  "Google AI Professional Certificate",
  "BSc Computer Science · UCC · 2027",
];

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

function glassCard(project) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "card glass reveal";
  button.innerHTML = `
    <div class="card-top"><span class="index">${project.n}</span><span class="meta">${project.meta}</span></div>
    <h3>${project.title}</h3>
    <p>${project.text}</p>
    <div class="plate">${marks[project.mark]}</div>
    <div class="chips">${project.chips.map((chip) => `<span class="chip glass">${chip}</span>`).join("")}</div>
  `;
  button.addEventListener("click", () => openSheet(button, "expand", projectSheet(project)));
  return button;
}

function projectSheet(project) {
  const link = project.href ? `<a class="pill glass" href="${project.href}" target="_blank" rel="noreferrer">${project.link}</a>` : "";
  return `
    <div class="row"><span class="meta">${project.meta}</span><button class="close glass" type="button" data-close>Close</button></div>
    <h3>${project.title}</h3>
    <p class="copy">${project.body}</p>
    <div class="chips">${project.chips.map((chip) => `<span class="chip glass">${chip}</span>`).join("")}</div>
    <div class="contact-grid" style="margin-top:18px">${link}</div>
  `;
}

function fillList(id, rows) {
  const root = document.getElementById(id);
  rows.forEach((row, index) => {
    const el = document.createElement("article");
    el.className = "item glass reveal";
    el.style.animationDelay = (index * 0.05) + "s";
    el.innerHTML = `<strong>${row[0]}</strong><em>${row[1]}</em><p>${row[2]}</p>`;
    root.appendChild(el);
  });
}

function fillAwards() {
  const root = document.getElementById("award-list");
  awards.forEach((award) => {
    const el = document.createElement("span");
    el.className = "chip glass";
    el.textContent = award;
    root.appendChild(el);
  });
}

function fillCerts() {
  const root = document.getElementById("cert-flow");
  for (let i = 1; i <= 9; i++) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "cert glass";
    const label = i === 1 ? "Google AI Professional" : "Google AI · 0" + i;
    button.innerHTML = `<img src="media/certs/page-${i}.jpg" alt="${label}">` + `<span>${label}</span>`;
    button.addEventListener("click", () => openSheet(button, "iris", `
      <div class="row"><span class="meta">${label}</span><button class="close glass" type="button" data-close>Close</button></div>
      <img src="media/certs/page-${i}.jpg" alt="${label}" style="width:100%;border-radius:18px;margin-top:14px;filter:grayscale(1)">
    `));
    root.appendChild(button);
  }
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

function fillContact() {
  const root = document.getElementById("contact-row");
  const links = [
    ["Email", "mailto:leunammeyetten@gmail.com"],
    ["LinkedIn", "https://www.linkedin.com/in/emmanuel-nettey"],
    ["Download CV", "media/cv.pdf"],
    ["Portfolio", "https://elikemx.com"],
  ];
  if (WHATSAPP) links.splice(2, 0, ["WhatsApp", "https://wa.me/" + WHATSAPP]);
  else links.splice(2, 0, ["WhatsApp", "mailto:leunammeyetten@gmail.com?subject=WhatsApp"]);
  links.forEach(([label, href], index) => {
    const a = document.createElement("a");
    a.className = "pill glass";
    a.href = href;
    a.textContent = label;
    if (href.startsWith("http")) {
      a.target = "_blank";
      a.rel = "noreferrer";
    }
    if (label === "Download CV") a.setAttribute("download", "");
    const mode = index % 2 === 0 ? "rise" : "expand";
    a.addEventListener("click", (event) => {
      if (label === "WhatsApp" && !WHATSAPP) return;
      if (label === "Email" || label === "Download CV" || label === "WhatsApp") return;
      event.preventDefault();
      openSheet(a, mode, `
        <div class="row"><span class="meta">${label}</span><button class="close glass" type="button" data-close>Close</button></div>
        <h3>${label}</h3>
        <p class="copy">This opens ${label} for Emmanuel Nettey.</p>
        <div class="contact-grid" style="margin-top:18px"><a class="pill glass" href="${href}" target="_blank" rel="noreferrer">Continue</a></div>
      `);
    });
    root.appendChild(a);
  });
}

const sheet = document.getElementById("sheet");

function openSheet(from, mode, html) {
  const rect = from.getBoundingClientRect();
  const ox = rect.left + rect.width / 2;
  const oy = rect.top + rect.height / 2;
  const portrait = document.getElementById("portrait");
  const behind = document.getElementById("behind");
  portrait.style.transformOrigin = ox + "px " + oy + "px";
  behind.style.transformOrigin = ox + "px " + oy + "px";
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

function placeShoulder() {
  const pin = document.getElementById("shoulder");
  const t = portraitProgress();
  const hero = window.scrollY < window.innerHeight * 0.42;
  pin.classList.toggle("show", hero);
  const nx = 0.56 + t * 0.05;
  const ny = 0.63 + Math.sin(t * Math.PI) * 0.02;
  const fit = frameFit(window.innerWidth, window.innerHeight);
  const x = fit.x + nx * fit.w;
  const y = fit.y + ny * fit.h;
  pin.style.left = x + "px";
  pin.style.top = y + "px";
}

document.getElementById("shoulder").addEventListener("click", () => {
  openSheet(document.getElementById("shoulder"), "expand", projectSheet(projects[0]));
});

function trackWords() {
  const y = window.scrollY;
  const name = y < window.innerHeight * 0.85;
  const work = y >= window.innerHeight * 0.7 && y < document.getElementById("path").offsetTop - 80;
  const researchTop = document.getElementById("research").offsetTop;
  const contactTop = document.getElementById("contact").offsetTop;
  const research = y >= researchTop - 200 && y < contactTop - 120;
  const contact = y >= contactTop - 200;
  document.querySelector('[data-word="name"]').classList.toggle("on", name);
  document.querySelector('[data-word="work"]').classList.toggle("on", work && !name);
  document.querySelector('[data-word="research"]').classList.toggle("on", research);
  document.querySelector('[data-word="contact"]').classList.toggle("on", contact);
  placeShoulder();
}

function dust() {
  const canvas = document.getElementById("dust");
  const ctx = canvas.getContext("2d");
  const dots = Array.from({ length: 180 }, (_, i) => ({
    a: Math.random() * Math.PI * 2,
    r: 40 + Math.random() * 120,
    s: 0.004 + Math.random() * 0.01,
    side: i < 90 ? -1 : 1,
    y: 0.35 + Math.random() * 0.3,
  }));
  function tick() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    dots.forEach((dot) => {
      dot.a += dot.s;
      const cx = w * (dot.side < 0 ? 0.38 : 0.62);
      const x = cx + Math.cos(dot.a) * dot.r * dot.side * 0.35 + dot.side * 30;
      const y = h * dot.y + Math.sin(dot.a * 1.4) * 28;
      ctx.fillStyle = "rgba(255,255,255," + (0.25 + Math.sin(dot.a) * 0.2) + ")";
      ctx.fillRect(x, y, 1.6, 1.6);
    });
    requestAnimationFrame(tick);
  }
  tick();
}

projects.forEach((project) => document.getElementById("work-stack").appendChild(glassCard(project)));
fillList("path-list", path);
fillList("research-list", papers);
fillAwards();
fillCerts();
fillContact();
dust();

document.getElementById("github-card").addEventListener("click", (event) => {
  openSheet(event.currentTarget, "rise", `
    <div class="row"><span class="meta">GitHub</span><button class="close glass" type="button" data-close>Close</button></div>
    <h3>EmmanuelElikem</h3>
    <p class="copy">The CV lists github.com/EmmanuelElikem/tik-tak-toe and github.com/Sector-Zero/oyo-hackathon-project. This frame is the profile plate. A screenshot of the live GitHub page drops in here when that page is public.</p>
    <div class="contact-grid" style="margin-top:18px">
      <a class="pill glass" href="https://github.com/EmmanuelElikem/tik-tak-toe" target="_blank" rel="noreferrer">Tic-tac-toe</a>
      <a class="pill glass" href="https://github.com/Sector-Zero/oyo-hackathon-project" target="_blank" rel="noreferrer">Oyo Afrique</a>
    </div>
  `);
});

mountGlass(document.body);
startPortrait();
trackWords();
window.addEventListener("scroll", trackWords, { passive: true });
window.addEventListener("resize", placeShoulder);
