# SIGNAL / STRUCTURE — Henok Frehun Tsige

A hand-built portfolio site: a deep-field, signal-lit layout with a sculpted 3D
portrait bust in the hero, blueprint plates for the project diagrams, tilt- and
spotlight-responsive cards, scroll reveals and full case studies. No build step,
no framework, no dependencies except Three.js, which is vendored locally in
`assets/vendor/`.

The visual idea: precision engineering on a dark field. Near-black surfaces, a
faint measurement grid, hairline borders, and one electric mint accent (with a
periwinkle depth accent and a rare coral marker). Diagrams stay on bright
specimen plates so they read like printed schematics against the dark page.

Each project also carries its own accent — mint for the RAG system, amber for
the OCR app, coral for the storefront, periwinkle for the ReAct agent — so the
four cards read as four different systems, and a case study opens in its
project's colour. The accents live in `assets/css/projects.css`.

## Structure

```
index.html                  Home: hero, about, skills, work, contact
work/
  multilingual-ocr.html     Case study 01 — Amharic & Awngi offline OCR
  agentic-rag.html          Case study 02 — Agentic RAG retrieval + agents
  bethel-perfume-mart.html  Case study 03 — live storefront and admin
  react-agent.html          Case study 04 — ReAct agent + evals
assets/
  css/tokens.css            Palette, type scale, spacing, motion tokens
  css/base.css              Reset, typography, focus, reduced motion
  css/layout.css            Header, nav, hero, sections, footer
  css/components.css        Buttons, project cards, skills, timeline, contact
  css/projects.css          Per-project accents, plate variants, project links
  css/motion.css            Entrance, hover and ambient motion
  css/work.css              Case study pages
  js/main.js                Nav, progress, reveals, parallax, form, copy-email
  js/hero-scene.js          Three.js 3D portrait bust
  js/tilt.js                Project card tilt + pointer spotlight
  img/portrait.webp         Cut-out portrait used by the hero (65 KB)
  vendor/three.module.min.js  Three.js r160 (local, no CDN)
```

## Run it locally

Any static server works — there is nothing to compile.

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

or `npx serve .`

Opening `index.html` directly from the file system mostly works, but the ES
modules in `assets/js/` need `http://`, so use a server.

## Edit your content

| What | Where |
| --- | --- |
| Name, hero statement, meta line | `index.html`, the `<section class="hero">` block |
| Bio, "how I work", timeline | `index.html`, `<section id="about">` |
| Skill clusters | `index.html`, `.skills-grid` — each cluster is one `<article class="skill">` |
| Projects | `index.html`, `.work-list` — one `<article class="project">` per project |
| Case study text | the matching file in `work/` |
| Email address | search for `Henokfrehun15@gmail.com` (header, contact, footer, `data-mailto` on the form) |
| Social links | `index.html` contact + footer, and the `sameAs` block in the JSON-LD |
| Phone number | search for `+251` (contact, footer, mobile menu, `tel:` links, JSON-LD) |
| Project links | `.project-link` rows in `.work-list`; each case study also has a `.case-links` row |
| Colours, fonts, spacing | `assets/css/tokens.css` |
| SEO tags | `<head>` of `index.html` (title, description, Open Graph, JSON-LD Person) |

Each project card links to its case study through the project title, and the
whole card is clickable because the title link is stretched over it
(`.project-title a::after` in `assets/css/components.css`). Add a project by
copying a card, changing the text, and pointing the link at a new file in `work/`.

The project "artwork" is inline SVG, not images — every diagram is editable text
inside the HTML. The only raster asset on the site is the hero portrait.

## The 3D portrait

`assets/js/hero-scene.js` builds the hero bust in code from
`assets/img/portrait.webp`. The cut-out's alpha channel is blurred into a smooth
depth field (with a light luminance term so features sink slightly), that field
displaces a dense mesh, and the result is lit by a warm key light plus mint and
periwinkle rims — so the head is a sculpted object, not a flat photo. A solid
dark core behind it gives the head real volume, and the photograph fades into
that core as it turns past profile, so the bust stays solid through a full
revolution instead of thinning to a card. A mint orbit ring, a dashed
periwinkle ring with nodes, drifting dust and a soft bloom sit around it. It is
loaded lazily after first paint.

- **Pointer / touch:** a sweep across the screen width turns the bust one full
  revolution, with easing, so it can be turned all the way round.
- **Idle:** a slow drift keeps it alive when nobody is interacting.
- **Scroll:** a small tilt as the hero moves up the page.
- **Off screen:** the render loop is stopped by an `IntersectionObserver` and on
  tab blur.
- **Phones (≤ 760px):** a lighter mesh (76 segments), fewer dust points, pixel
  ratio capped at 1.7.
- **Reduced motion:** one static frame, no loop, no pointer response.
- **No WebGL:** the scene never initialises and the CSS portrait in
  `.hero-portrait-fallback` stays visible.

### Replacing the portrait

Any square, transparent image works. Keep the head and shoulders centred, cut the
background out, export at 720×720 WebP and overwrite `assets/img/portrait.webp`;
the `<img>` in `index.html` and the texture in `hero-scene.js` both point at that
file. The depth field and relief amplitude are set in `depthField()` and
`reliefGeometry()`, and the orbit colours are plain hex values matching the
palette tokens.

## Accessibility

- Skip link, visible focus rings, 44px minimum target sizes.
- Case studies are real pages, so they work with JavaScript disabled.
- All diagrams have `role="img"` and an `aria-label`; decorative art is
  `aria-hidden`.
- `prefers-reduced-motion` disables the hero loop, card tilt, parallax and
  reveal animations.
- Body text uses light-on-dark pairs at 4.5:1 or better; the mint accent is
  reserved for links, labels and markers, and the coral marker is decorative.

## Deploy for free

**GitHub Pages** — push the repository, then in *Settings → Pages* choose the
branch and `/ (root)`. All paths are relative, so it works from a project
subpath such as `henokfrehun15.github.io/portfolio`.

**Netlify** — drag the folder onto app.netlify.com/drop, or connect the repo with
build command empty and publish directory `.`.

**Vercel** — import the repo, framework preset *Other*, no build command, output
directory `.`.

The contact form has no backend by design: it validates in the browser and opens
the visitor's email app with the message pre-filled. If you want submissions
delivered without an email client, point the form at a static form service
(Formspree, Netlify Forms) and replace the submit handler in
`assets/js/main.js`.
