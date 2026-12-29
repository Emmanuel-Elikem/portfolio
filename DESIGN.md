# Design theme

Portfolio for Emmanuel Nerkwei Nettey. Black page, liquid glass chrome, and a scroll-scrubbed portrait behind the type. Content images keep their colour. The page layout follows a single-column portfolio: sticky header, hero with a Mac-style window, selected work, experience, stack, then Tableball. Mobile is the primary screen.

## Layers

Paint in this order. Do not collapse them into one layer.

1. Solid black page.
2. Portrait canvas, fixed, full viewport. Each frame is drawn as shot, including its black background. Do not key, cut out, or recolour the frames.
3. Glass interface in front of the portrait: header, cards, certificates, sheets, the hero window, Tableball. Clicks pass through the canvas.

The portrait is the background for the whole scroll, not a hero video that ends. As the page moves, the frames move. Keep that scrub light: decode the jpeg and draw it. Do not run a cutout, a worker matte, or type behind the head.

## Portrait frames

- Source frames live in `frames/`, named `ezgif-frame-001.jpg` upward, 1920×1080, black background.
- Keep the count in `js/portrait.js` (`TOTAL`) easy to raise. Do not redesign the page when the count changes.
- Scrub with scroll. Ease the displayed frame toward the scroll target, and crossfade adjacent frames. Do not flash black while a frame is still decoding.
- Draw the original frames. Do not erase the black background or hide type behind the face.

## Liquid glass

Every control, card, certificate, and sheet is glass. Flat colour blocks are not an alternative.

- A thick clear rim. The bend lives in the bezel.
- Very little fill. The portrait should still read through the body of the glass.
- One line rim around the whole pane, including the left and right sides and the squircle corners, with a stronger highlight along the top and bottom from a light above. Nothing follows the pointer.
- Every glass surface has squircle corners, about 44px, ultra rounded without becoming a capsule. The rim follows that same squircle. Hover does not change the corner into a capsule.
- Text on glass must stay readable. Chips and labels stay flat. A control nested inside a glass sheet does not run a second backdrop filter.

The surface is the refraction model from `@liqui-design/glass` (the Liqui kernel), implemented in `js/glass.js`.

## Type

- Display and section titles: Syne, tight tracking.
- Interface: Geist.
- Labels, dates, and the hero window: Geist Mono.
- The background and the glass chrome stay black, white, and grey. Certificates, logos, screenshots, stack icons, photographs, and the Mac window animation keep their colour.

## Layout

- Sticky glass header: name, Work, Experience, Stack, Resume. On a phone the links sit behind a menu.
- Hero: name, Accra · University of Cape Coast, and the lede sit on the page, not inside a glass card, and they are centred. The Mac-style window sits below the name, centred, on every width. The window body is slightly transparent, with no grid, so the portrait still reads through it. The window plays a coloured pipeline animation related to Kasa AI on every width.
- A two-column work grid with a screenshot or line drawing in each card.
- Experience cards open a glass sheet with the Resume bullets. The SpaceX Ghana Meetup card can hold a LinkedIn post URL and a photo.
- Stack is grouped rows of tools from the Resume, plus Cursor, Claude Code, and Grok Build.
- Research and certificates stay on the page, restyled to the same cards.
- Tableball is a canvas game: a ball and four paddles break two lines of pixel letters, defaulting to `AS I BUILD` and `I CREATE`. The left and right paddles move up and down. The top and bottom paddles move left and right. Each paddle tracks the ball so the ball meets a bar at every edge. A hit letter stays as an ash mark so the phrase remains readable. The play field is slightly transparent so the portrait still reads through it. On a phone it stays behind Play.

## Motion

- First open shows Tableball playing in a glass field on the black page. The game starts from the small local scripts. The field stays until the opening portrait frame is painted. Then the field fades, the portrait zooms in from depth for about two seconds, and the header and page come in after the background has been on screen. The rest of the frames keep loading behind the page.
- Opening a project or experience card zooms the portrait toward that point and grows a glass sheet.
- Certificates open with an iris.
- Respect `prefers-reduced-motion`: keep the frames and the glass, drop the travel.

## Content rules

Use the Resume and the certificate PDF. Do not invent employers, awards, dates, or a phone number. Public copy lives in `data/site.json` and is edited at `/admin`.

- Email: leunammeyetten@gmail.com
- LinkedIn: linkedin.com/in/emmanuel-nettey
- Site: elikemx.com
- Resume download: `media/cv.pdf`
- Certificates: `media/certs/page-1.jpg` through `page-9.jpg`, shown in colour inside glass.
- Project screenshots live in `media/shots/` when a public page can be captured. Otherwise the card keeps the line drawing.
- WhatsApp is in the contact row. `profile.whatsapp` in `data/site.json` is empty because the Resume has no number.
