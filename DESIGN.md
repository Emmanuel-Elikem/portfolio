# Design theme

Portfolio for Emmanuel Nerkwei Nettey. Black and white, liquid glass on every surface, with a scroll-scrubbed portrait behind the type. Visuals come before decoration. Mobile is the primary screen. Desktop keeps the same scene, with more room beside the portrait.

## Layers

Paint in this order. Do not collapse them into one layer.

1. Solid black page.
2. Giant silver type, fixed, behind the person. The letters stay readable on the black and disappear where the body covers them.
3. Portrait canvas, fixed, full viewport. The black of each frame is keyed out so the type shows through. The person is always in front of that type.
4. Glass interface in front of the portrait: navigation, cards, certificates, sheets. Clicks pass through the canvas.

The portrait is the background for the whole scroll, not a hero video that ends. As the page moves, the frames move. Section words (the name, then work, research, contact) crossfade behind him.

## Portrait frames

- Source frames live in `frames/`, named `ezgif-frame-001.jpg` upward, 1920×1080, black background.
- The first delivery is 240 frames and is not the full clip. More frames will be dropped into the same folder. Keep the count in `js/portrait.js` (`TOTAL`) easy to raise. Do not redesign the page when the count changes.
- Scrub with scroll. Ease the displayed frame toward the scroll target, and crossfade adjacent frames. Do not flash black while a frame is still decoding.
- The frames are not recoloured, and the cutout does not grow a thick fringe around the body. The edge sits on the real outline of the face, the shirt, and the hands.
- A word on the left stays visible until it meets that outline. From there, the rest of that word is hidden, including across any black on the skin. A separate word on the right can show once it is clear of the far side.
- Controls use one rounded rectangle. The fill, the rim, and the label share that same corner. There is no second shape behind the text, and the corners are not capsules.

## Liquid glass

Every control, card, certificate, and sheet is glass. Flat colour blocks are not an alternative.

What the references actually show:

- A thick clear rim. The bend lives in the bezel, the way Apple’s Liquid Glass does, not in a flat blur.
- Very little fill. The portrait should still read through the body of the glass.
- A fixed highlight along the top and bottom edges, baked from a light above. Nothing follows the pointer.
- Every glass surface has rounded corners, about 20px, including the nav, cards, intro, certificates, and sheets. Hover does not change the corner into a capsule.
- Text on glass must stay readable. Chips and labels stay flat. A control nested inside a glass sheet does not run a second backdrop filter.

The surface is the refraction model from `@liqui-design/glass` (the Liqui kernel): a squircle bezel, a displacement map with horizontal shift in red and vertical shift in blue, frost blur under that map, then a dark tint and a baked rim. Chromium applies it with `backdrop-filter`. Safari and Firefox keep the blur, the tint, and the rim. The site is not a React app, so the kernel is implemented in `js/glass.js` rather than mounted as `<LiquiGlass>`. Never let a broken filter turn a card into a muddy rectangle.

## Type

- Display and section titles: Instrument Serif, italic, tight tracking, silver gradient on the giant words (`#fff` to `#8a8a90`).
- Interface: Outfit, small, often uppercase with wide tracking for labels.
- The palette is black, white, and grey only. No accent colour.

The giant name is the signature. On a phone the two words stack and center so the face cuts through them. On a wide screen they sit on either side, “Emmanuel” left and “Nettey” right, and the body covers the inner edges.

## Motion

Scroll, click, and drag should feel physical. Do not use one transition for everything.

- Scroll settles glass in: a short rise, a little scale, blur clearing, radius tightening.
- Opening a project grows from the card (expand) and the portrait scales toward that point, as if the page zooms into the glass and into the shoulder or the card together.
- Certificates open with an iris.
- Contact and GitHub rise from below, the way a squircle grows taller before it settles.
- The certificate row drags sideways, scroll-snap, like a stack of cards sliding past.
- The shoulder control, labeled Work, sits on the collar in image space and moves with the full frame. It is only there while the intro is on screen. Activating it scrolls to the work and opens the first piece with the zoom.
- Respect `prefers-reduced-motion`: keep the frames and the glass, drop the travel.

Zoom is one of the transitions, not the only one.

## Mobile and desktop

Most people will use a phone. Build the phone layout first, then give the wide screen more air. Do not ship a desktop page that merely shrinks.

Phone:

- The portrait stays full screen, keyed, and scrubbed. The name still passes behind the face.
- On a phone, show the entire frame, including the hands. Fit it to the screen width so the sides are not cropped. Black above and below is correct. Do not zoom in until the face is cut off. Desktop keeps the full frame as well.
- Sections are full width with about 16px of side margin and a tall gap between them, so the portrait shows between stanzas.
- Navigation is a rounded glass bar under the status bar, horizontally scrollable, with targets at least 44px tall. Honour the safe areas.
- Sheets nearly fill the width. The zoom is gentler than on desktop so the sheet stays on screen.
- Swipe the certificates. Do not replace the drag with a static grid.

Desktop, from about 960px:

- The same layers. Content sits in a left column so the portrait remains visible on the right.
- The name returns to one line, split around the body, and only the true black backdrop lets it through. On a phone the giant name is hidden. The name sits in the glass intro instead, so it is never painted across the face.
- Navigation centers as a rounded bar.

## References that set this

Watched and used. Do not copy their brands, fake UI, or colour accents.

Videos:

- `3D Portfolio website` — name split around a portrait, silver display type, then a stack of large rounded project cards with an index and a live-project pill.
- `Rise - Motion UI Design` — a squircle grows taller, then a row of cards slides, the center card largest.
- `Дизайн приложений / buttons` — a liquid-glass capsule. The rim refracts, the body shows what is behind it, and the shape bends under the pointer (“Moves like liquid”).

Images:

- Glass tutorial steps 01–05 — italic serif headlines, dark grey field, a control built from a soft body, inner shadow, drop shadow, a 1% fill, then a glass lens (light, refraction, depth, dispersion, frost), then an icon inside the lens, then duplicated frames.
- The focus quiz — a tall glass card floating over a portrait.
- The job card — glass over a photograph, small pills, one clear action.
- “Create with no limitations” and the customer page — black field, dust and halftone, a light serif line. The particle field in Research is an original echo of that, not a copy.
- The handshake plate — technical line work on black. Use the feeling, do not paste the artwork.
- QualiCode — a dark portfolio with the portrait as the hero object and quiet sections under it.

## Content rules

Use the CV and the certificate PDF. Do not invent employers, awards, dates, or a phone number.

- Email: leunammeyetten@gmail.com
- LinkedIn: linkedin.com/in/emmanuel-nettey
- Site: elikemx.com
- CV download: `media/cv.pdf`
- Certificates: `media/certs/page-1.jpg` through `page-9.jpg`, shown in greyscale inside glass. Page 1 is the Google AI Professional Certificate.
- GitHub URLs are the ones written on the CV. The public API did not resolve `EmmanuelElikem`. The glass frame is a plate for a real screenshot later. Do not fake stars or a fake profile image.
- WhatsApp is in the contact row. `WHATSAPP` in `js/main.js` is empty because the CV has no number. Until it is set, that control writes an email instead of opening a made-up chat.
- Event photography is temporary. The project plates are original line drawings. Replace them with his photographs of the hackathons, the forum, and the meetups when those files arrive. Do not drop in random photos of other people.
