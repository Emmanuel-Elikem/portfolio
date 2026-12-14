# Continuing this portfolio

Read `DESIGN.md` before changing the look, the motion, or the layout. The theme is already decided: black and white liquid glass, the portrait behind the type, mobile first.

## What this is

A single scrolling site. The portrait frames play as you scroll. Glass panels carry the CV. There is no second visual system.

Open it from the project folder:

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

Then visit http://127.0.0.1:8080/

## Files

- `index.html` — the sections. Do not add a second page unless a sheet cannot hold the content.
- `css/site.css` — mobile styles first. Desktop adjustments start at `min-width: 960px`.
- `js/portrait.js` — frame count, scroll scrub, black key. `TOTAL` is the frame count.
- `js/glass.js` — Liqui refraction kernel: squircle bezel, R/B displacement, baked rim. No pointer light. Chips stay flat. Nested controls inside a sheet do not get a second backdrop filter.
- `js/main.js` — CV content, sheet transitions (`expand`, `rise`, `iris`), the shoulder control, the dust field.
- `frames/` — symlink to the jpg sequence.
- `media/cv.pdf` — the CV download.
- `media/certs/` — certificate pages.

## When he asks for a change

- Keep the four layers in `DESIGN.md`. New text that should pass behind him goes in `#behind`. New controls go in `main`, in front of the canvas.
- New buttons, cards, and images get the glass treatment. A certificate, a photo, a GitHub capture, all sit in a glass frame.
- Reuse expand, rise, and iris. Add a new motion only when those three cannot say it. Zoom the portrait with the control that opened the sheet.
- Check a phone width (about 390×844) and a desktop width. On the phone the name still stacks through the face, the intro glass sits in the lower black, sections stay full width, and the frames still scrub.
- Do not invent biography. If a fact is not in the CV or the certificate PDF, ask or leave a clearly empty slot.
- Placeholder art is the line drawings in `js/main.js`. Swap in his real photographs when he provides them. Keep them greyscale inside glass.

## Still waiting

- The rest of the portrait frames. Raise `TOTAL` and leave the filenames in order.
- Real photographs from hackathons, the China–Africa forum, GDG, and the SpaceX Ghana meetup.
- A WhatsApp number, in international form, assigned to `WHATSAPP` in `js/main.js`.
- A screenshot of the real GitHub profile, placed in the GitHub glass frame. Until then, only the repository URLs from the CV are shown.
