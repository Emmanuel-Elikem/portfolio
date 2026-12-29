# Continuing this portfolio

Read `DESIGN.md` before changing the look, the motion, or the layout. The theme is already decided: black page, liquid glass chrome, colour on content images, the portrait frames scrubbed by scroll, mobile first.

## What this is

A single scrolling site. The portrait frames play as you scroll. Glass panels carry the Resume. There is no second visual system. Public copy lives in `data/site.json`. `/admin` edits that file.

Open it from the project folder:

```bash
ADMIN_PASSWORD=... node server.js
```

Then visit http://127.0.0.1:3000/ and http://127.0.0.1:3000/admin

On Google AI Studio, pull `main`, add `ADMIN_PASSWORD` in Secrets, and publish. The server reads `PORT`, `ADMIN_PASSWORD`, and optional `SESSION_SECRET` from the environment.

## Files

- `index.html` — the sections. Do not add a second page unless a sheet cannot hold the content.
- `admin.html` — the password-protected editor.
- `css/site.css` — mobile styles first. Two-column work and experience start at `min-width: 768px`.
- `css/admin.css` — admin layout on top of the site styles.
- `js/portrait.js` — frame count and scroll scrub. Draw each jpeg as shot. Do not key out the black or cut the person out. `TOTAL` is the frame count. `whenPortraitReady` resolves after the frames are fetched and the first frame is painted.
- `js/boot.js` — starts Tableball and the portrait as soon as the local scripts arrive, before Firebase or site data.
- `js/glass.js` — Liqui refraction kernel: squircle bezel, R/B displacement, baked rim. No pointer light. Chips stay flat. Nested controls inside a sheet do not get a second backdrop filter.
- `js/main.js` — loads `data/site.json` through `/api/site`, then renders the page. Sheet transitions are `expand`, `rise`, and `iris`. The Tableball loader stays until the opening portrait frame is painted, then the portrait zooms in and the page follows.
- `js/admin.js` — the editors, image upload, work on/off, type size and alignment, and save.
- `js/hero.js` — the Mac-style hero window animation.
- `js/tableball.js` — the Tableball canvas game. Two lines from `site.json`. Side paddles move up and down. Top and bottom paddles move left and right. Hit pixels stay as ash marks.
- `server.js` — Express static files, `/api/site`, login, and uploads.
- `data/site.json` — profile, headings, type styles, work, experience, stack, research, certificates, Tableball lines.
- `frames/` — the jpg sequence.
- `media/cv.pdf` — the Resume download.
- `media/certs/` — certificate pages.
- `media/shots/` — project screenshots.
- `media/logos/` — experience logos.
- `media/uploads/` — images added from admin.

## When he asks for a change

- Keep the layers in `DESIGN.md`. The frames stay whole. Do not add a cutout or put the name behind the head.
- New buttons, cards, and images get the glass treatment. A certificate, a photo, a GitHub capture, all sit in a glass frame.
- Reuse expand, rise, and iris. Add a new motion only when those three cannot say it. Zoom the portrait with the control that opened the sheet.
- Check a phone width (about 390×844) and a desktop width. On the phone the hero window plays the same Kasa animation as desktop, sections stay full width, and the frames still scrub.
- Do not invent biography. If a fact is not in the Resume or the certificate PDF, ask or leave a clearly empty slot.
- Placeholder art is the line drawings in `js/main.js`. Swap in his real photographs when he provides them. Keep content images in colour inside glass.

## Still waiting

- The rest of the portrait frames. Raise `TOTAL` and leave the filenames in order.
- Real photographs from hackathons, the China–Africa forum, GDG, and the SpaceX Ghana meetup. The SpaceX experience card already has empty fields for a LinkedIn post URL and an image.
- Screenshots for Kasa AI, Oyo Afrique, DataPadi, Campus Shopping App, and IP Blueprint.
- A WhatsApp number, in international form, in `profile.whatsapp` in `data/site.json`.
- A screenshot of the real GitHub profile.
